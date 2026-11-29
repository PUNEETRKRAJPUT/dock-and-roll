# shellcheck shell=bash
# Host side of the yard: names, ports and the two ways to call Docker. Sourced by ./start, ./stop,
# ./dnr, scripts/preflight.sh and scripts/check/lib/yard.sh, so the five of them cannot drift apart.
# It is not copied into the yard image. bash 3.2 (macOS) and bash 5 (Linux, WSL 2).
#
# The caller sets DNR_ROOT to the repository root before sourcing.

: "${DNR_ROOT:?env.sh needs DNR_ROOT (the repository root)}"

dnr_die() {
	printf 'dnr: %s\n' "$*" >&2
	exit 1
}

# --- the interface (docs/specs/P0-02-the-yard.md) ------------------------------------------------
DNR_PROJECT="${DNR_PROJECT:-dnr}"
DNR_API_PORT="${DNR_API_PORT:-23760}"
DNR_PORT_BASE="${DNR_PORT_BASE:-8080}"
DNR_GAME_PORT="${DNR_GAME_PORT:-4100}"
DNR_YARD_CPUS="${DNR_YARD_CPUS:-2}"
if [ -z "${DNR_YARD_MEMORY:-}" ]; then
	if [ "${DNR_LOW:-0}" = "1" ]; then DNR_YARD_MEMORY=1250m; else DNR_YARD_MEMORY=2g; fi
fi

# A Compose project name and a Docker context name at once: lowercase letters, digits, - and _.
case "$DNR_PROJECT" in
	'' | [!a-z0-9]* | *[!a-z0-9_-]*)
		dnr_die "DNR_PROJECT must be lowercase letters, digits, '-' or '_', starting with a letter or digit (got '$DNR_PROJECT')" ;;
esac
[ "${#DNR_PROJECT}" -ge 2 ] || dnr_die "DNR_PROJECT needs at least two characters (got '$DNR_PROJECT')"

dnr_is_port() {
	case "$1" in '' | *[!0-9]*) return 1 ;; esac
	[ "$1" -ge 1 ] && [ "$1" -le 65535 ]
}
dnr_is_port "$DNR_API_PORT" || dnr_die "DNR_API_PORT is not a port number: '$DNR_API_PORT'"
dnr_is_port "$DNR_GAME_PORT" || dnr_die "DNR_GAME_PORT is not a port number: '$DNR_GAME_PORT'"
dnr_is_port "$DNR_PORT_BASE" || dnr_die "DNR_PORT_BASE is not a port number: '$DNR_PORT_BASE'"

# --- derived -------------------------------------------------------------------------------------
DNR_PORT_COUNT=20
DNR_PORT_END=$((DNR_PORT_BASE + DNR_PORT_COUNT - 1))
# Inside the yard the forwarder listens on 10000+p (docker/yard/yard-forward.sh).
DNR_FWD_BASE=$((DNR_PORT_BASE + 10000))
DNR_FWD_END=$((DNR_PORT_END + 10000))
[ "$DNR_FWD_END" -le 65535 ] || dnr_die "DNR_PORT_BASE is too high: $DNR_PORT_BASE + 19 + 10000 must fit in 65535"

DNR_YARD_NAME="$DNR_PROJECT-yard"
DNR_LAN_NAME="$DNR_PROJECT-lan"
DNR_VOLUME_DATA="$DNR_PROJECT-yard-data"
DNR_VOLUME_CERTS="$DNR_PROJECT-yard-certs"
DNR_CONTEXT="$DNR_PROJECT"
DNR_COMPOSE_FILE="$DNR_ROOT/docker/compose.game.yaml"

# The folder mounted into the yard at the same absolute path (PLAN section 2).
DNR_WORKSPACE="${DNR_WORKSPACE:-$DNR_ROOT/workspace}"
case "$DNR_WORKSPACE" in /*) ;; *) dnr_die "DNR_WORKSPACE must be an absolute path (got '$DNR_WORKSPACE')" ;; esac

# Where ./start keeps the client certificates and the name of the host's context.
# The game's own project owns .dnr/ itself, as the spec names it. Any other project (a test yard)
# gets a folder of its own under it, so resetting one project can never delete another's files.
if [ "$DNR_PROJECT" = "dnr" ]; then
	DNR_STATE_DIR="$DNR_ROOT/.dnr"
else
	DNR_STATE_DIR="$DNR_ROOT/.dnr/projects/$DNR_PROJECT"
fi
DNR_CERT_DIR="$DNR_STATE_DIR/certs"
# The yard image tags ./start built for this project, one per line: what ./stop --reset removes.
DNR_BUILT_IMAGES_FILE="$DNR_STATE_DIR/built-images"

# The image is named after what it is built from, so a `git pull` that changes the yard rebuilds it
# and an unchanged yard never does. cksum is POSIX: no sha256sum/shasum difference to trip on.
if [ -z "${DNR_YARD_IMAGE:-}" ]; then
	_dnr_dind="$(sed -n 's/^FROM docker:\([0-9][0-9.]*\)-dind.*/\1/p' "$DNR_ROOT/docker/yard.Dockerfile" | head -n 1)"
	_dnr_sum="$(cat "$DNR_ROOT/docker/yard.Dockerfile" \
		"$DNR_ROOT/docker/yard/yard-entrypoint.sh" \
		"$DNR_ROOT/docker/yard/yard-forward.sh" \
		"$DNR_ROOT/docker/yard/yard-dns.sh" | cksum | awk '{print $1}')"
	DNR_YARD_IMAGE="dnr-yard:${_dnr_dind:-unknown}-${_dnr_sum}"
	unset _dnr_dind _dnr_sum
fi

# Everything docker/compose.game.yaml interpolates.
export DNR_PROJECT DNR_API_PORT DNR_PORT_BASE DNR_PORT_END DNR_FWD_BASE DNR_FWD_END DNR_GAME_PORT
export DNR_YARD_MEMORY DNR_YARD_CPUS DNR_WORKSPACE DNR_YARD_IMAGE

# --- which daemon is "the host" ------------------------------------------------------------------
# Measured on Docker CLI 29.9.3: the DOCKER_HOST variable beats DOCKER_CONTEXT, and the --context
# flag beats both. So every call below names its context with the flag, and nothing here ever runs
# `docker context use`.

# The context the user's own daemon is on right now. If that is the yard's context (we were called
# from inside `./dnr shell`), the answer is what ./start wrote down.
dnr_current_host_context() {
	local cur
	if [ -n "${DNR_HOST_CONTEXT:-}" ]; then
		printf '%s\n' "$DNR_HOST_CONTEXT"
		return 0
	fi
	cur="$(docker context show 2>/dev/null)" || cur=""
	[ -n "$cur" ] || cur="default"
	if [ "$cur" = "$DNR_CONTEXT" ]; then
		if [ -s "$DNR_STATE_DIR/host-context" ]; then
			cur="$(head -n 1 "$DNR_STATE_DIR/host-context")"
		else
			cur="default"
		fi
	fi
	printf '%s\n' "$cur"
}

# The context the yard was started on: what ./start recorded, or failing that the current one.
dnr_recorded_host_context() {
	if [ -z "${DNR_HOST_CONTEXT:-}" ] && [ -s "$DNR_STATE_DIR/host-context" ]; then
		head -n 1 "$DNR_STATE_DIR/host-context"
	else
		dnr_current_host_context
	fi
}

# DNR_HOST_CTX must be set (one of the two functions above) before these are used.
dnr_host_docker() {
	# `./dnr shell` takes DOCKER_HOST out of the environment (it would beat DOCKER_CONTEXT) and
	# keeps it in DNR_SAVED_DOCKER_HOST. The "default" context means "whatever DOCKER_HOST says".
	if [ "$DNR_HOST_CTX" = "default" ] && [ -n "${DNR_SAVED_DOCKER_HOST:-}" ]; then
		DOCKER_HOST="$DNR_SAVED_DOCKER_HOST" docker --context default "$@"
	else
		docker --context "$DNR_HOST_CTX" "$@"
	fi
}

dnr_yard_docker() {
	docker --context "$DNR_CONTEXT" "$@"
}

# Always -p and -f: never a bare `docker compose` (CLAUDE.md).
dnr_compose() {
	dnr_host_docker compose -p "$DNR_PROJECT" -f "$DNR_COMPOSE_FILE" "$@"
}

# "running", "exited", ... or "absent".
dnr_yard_state() {
	local s
	# A failed inspect still prints an empty line, so the answer is taken from a variable.
	if s="$(dnr_host_docker container inspect --format '{{.State.Status}}' "$DNR_YARD_NAME" 2>/dev/null)" && [ -n "$s" ]; then
		printf '%s\n' "$s"
	else
		echo absent
	fi
}

dnr_context_exists() {
	docker context inspect "$DNR_CONTEXT" >/dev/null 2>&1
}
