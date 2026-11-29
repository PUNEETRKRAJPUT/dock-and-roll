# shellcheck shell=bash
# A throwaway yard for a check or a test (CLAUDE.md: "Tests never share").
# Source it; do not run it. bash 3.2 (macOS) and bash 5 (Linux, WSL 2).
#
#   . scripts/check/lib/yard.sh
#   yard_up p007                  # project dnrtest-p007, on ports from 24100
#   yard_seed alpine:3.24         # copy images from this machine's own Docker into the yard
#   yard_docker run --rm --memory 64m alpine:3.24 echo hello
#   yard_down p007                # also runs by itself when the script exits, however it exits
#
# A check never pulls from a registry. A throwaway yard starts with no images, and pulling them
# on every run used up Docker Hub's anonymous allowance for this address on 2026-11-29 (100 pulls
# in 6 hours; every check then failed with "429 Too Many Requests"). So images are seeded with
# yard_seed, and yard_up cuts the yard's daemon off from public registries (yard_no_registry):
# a pull in a test yard fails at once, inside the yard, instead of spending the allowance. Set
# YARD_REGISTRY=1 before yard_up for the rare test that must reach a registry, and say why there.
#
# yard_up exports:
#   YARD_PROJECT      dnrtest-<id>: the Compose project on the host and the Docker context
#   YARD_CONTEXT      the Docker context that reaches the yard (same name)
#   YARD_NAME         the yard's container on the host daemon, dnrtest-<id>-yard
#   YARD_DOCKER_HOST  tcp://127.0.0.1:<port>, TLS with client certificates
#   YARD_CERT_DIR     ca.pem, cert.pem, key.pem for that endpoint (for dockerode and curl)
#   YARD_API_PORT, YARD_GAME_PORT, YARD_PORT_BASE (first of the 20 published ports)
#   YARD_WORKSPACE    the folder mounted in the yard at the same path. Each test yard gets its own,
#                     under .dnr/projects/, so a test never writes into the learner's workspace/.
#
# Set before yard_up to change them: YARD_API_PORT, YARD_GAME_PORT, YARD_PORT_BASE, YARD_MEMORY
# (default 1g), YARD_CPUS (default 2), YARD_WORKSPACE (then it is yours to delete).
#
# Never the game's own project: the name is always dnrtest-<id>, and everything is removed by that
# exact name. No prune, no pattern. One yard at a time on a small machine: the ports are fixed.
#
# yard_up sets the EXIT trap (and INT, TERM) so the yard goes away however the script ends. A
# script that needs its own EXIT trap sets YARD_NO_TRAP=1 before yard_up and calls yard_cleanup
# from its own trap.

_YARD_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd -P)"
_YARD_IDS=""

_yard_fail() {
	printf 'yard.sh: %s\n' "$*" >&2
	return 1
}

# Prints the project name for an id, or fails.
_yard_project() {
	local id="${1:-}"
	case "$id" in
		'')
			_yard_fail "an id is needed, for example: yard_up p007"
			return 1
			;;
		dnr)
			_yard_fail "'dnr' is the game's own project and is never used by a test"
			return 1
			;;
		*[!a-z0-9-]* | -*)
			_yard_fail "the id must be lowercase letters, digits and '-' (got '$id')"
			return 1
			;;
	esac
	printf 'dnrtest-%s\n' "$id"
}

# The same variables for start, stop and dnr, so all three talk about the same yard.
_yard_env() {
	local project="$1"
	shift
	DNR_PROJECT="$project" \
		DNR_API_PORT="${YARD_API_PORT:-24100}" \
		DNR_GAME_PORT="${YARD_GAME_PORT:-24101}" \
		DNR_PORT_BASE="${YARD_PORT_BASE:-24110}" \
		DNR_YARD_MEMORY="${YARD_MEMORY:-1g}" \
		DNR_YARD_CPUS="${YARD_CPUS:-2}" \
		DNR_WORKSPACE="${YARD_WORKSPACE:-$_YARD_ROOT/.dnr/projects/$project/workspace}" \
		DNR_KEEP_YARD_IMAGE=1 \
		"$@"
}

# The context of the daemon the project's yard is on (what ./start recorded, else the current one).
_yard_host_context() {
	DNR_ROOT="$_YARD_ROOT" DNR_PROJECT="$1" bash -c '. "$DNR_ROOT/docker/yard/env.sh"; dnr_recorded_host_context'
}

# What is left of a test yard, one line per thing; nothing when it is gone.
# yard_leftovers <id> [host context]
yard_leftovers() {
	local project host_ctx
	project="$(_yard_project "${1:-}")" || return 1
	host_ctx="${2:-}"
	[ -n "$host_ctx" ] || host_ctx="$(_yard_host_context "$project")"
	if docker --context "$host_ctx" container inspect "$project-yard" >/dev/null 2>&1; then echo "container $project-yard"; fi
	if docker --context "$host_ctx" network inspect "$project-lan" >/dev/null 2>&1; then echo "network $project-lan"; fi
	if docker --context "$host_ctx" volume inspect "$project-yard-data" >/dev/null 2>&1; then echo "volume $project-yard-data"; fi
	if docker --context "$host_ctx" volume inspect "$project-yard-certs" >/dev/null 2>&1; then echo "volume $project-yard-certs"; fi
	if docker context inspect "$project" >/dev/null 2>&1; then echo "context $project"; fi
	if [ -e "$_YARD_ROOT/.dnr/projects/$project" ]; then echo "folder .dnr/projects/$project"; fi
	return 0
}

yard_down() {
	local id="${1:-}" project host_ctx ws left kept i
	project="$(_yard_project "$id")" || return 1
	# Read before ./stop --reset deletes the record.
	host_ctx="$(_yard_host_context "$project")"

	# On plain Linux a container writes into the workspace as root. Hand the files back to the
	# user while the yard (root there too) is still up, or the rm below cannot remove them.
	ws="$_YARD_ROOT/.dnr/projects/$project/workspace"
	if [ -d "$ws" ]; then
		docker --context "$host_ctx" exec "$project-yard" chown -R "$(id -u):$(id -g)" "$ws" >/dev/null 2>&1 || :
	fi

	# The normal way first: ./stop --reset, which wants the project name typed.
	printf '%s\n' "$project" | _yard_env "$project" "$_YARD_ROOT/stop" --reset >/dev/null 2>&1 || :

	# Then, by exact name, whatever a broken or interrupted run left behind.
	docker --context "$host_ctx" rm -f -v "$project-yard" >/dev/null 2>&1 || :
	docker --context "$host_ctx" network rm "$project-lan" >/dev/null 2>&1 || :
	docker --context "$host_ctx" volume rm "$project-yard-data" >/dev/null 2>&1 || :
	docker --context "$host_ctx" volume rm "$project-yard-certs" >/dev/null 2>&1 || :
	docker context rm -f "$project" >/dev/null 2>&1 || :
	# The project's own folder, by its exact path: certificates, host-context, test workspace.
	if [ -d "$_YARD_ROOT/.dnr/projects/$project" ]; then
		rm -rf "$_YARD_ROOT/.dnr/projects/$project"
	fi
	rmdir "$_YARD_ROOT/.dnr/projects" 2>/dev/null || :
	rmdir "$_YARD_ROOT/.dnr" 2>/dev/null || :

	# Forget it, so the exit trap does not do the work twice.
	kept=""
	for i in $_YARD_IDS; do
		[ "$i" = "$id" ] || kept="$kept $i"
	done
	_YARD_IDS="$kept"

	left="$(yard_leftovers "$id" "$host_ctx")"
	if [ -n "$left" ]; then
		_yard_fail "could not remove everything of $project:" || :
		printf '%s\n' "$left" | sed 's/^/  /' >&2
		return 1
	fi
	return 0
}

yard_up() {
	local id="${1:-}" project log
	project="$(_yard_project "$id")" || return 1

	if [ "${YARD_NO_TRAP:-0}" != "1" ]; then
		trap yard_cleanup EXIT
		trap 'exit 130' INT
		trap 'exit 143' TERM
	fi

	# From clean: whatever an earlier, interrupted run of the same id left.
	yard_down "$id" || return 1
	# Registered before anything is created, so an interrupted start is cleaned up too.
	_YARD_IDS="$_YARD_IDS $id"

	YARD_WORKSPACE="${YARD_WORKSPACE:-$_YARD_ROOT/.dnr/projects/$project/workspace}"
	mkdir -p "$YARD_WORKSPACE" || return 1

	log="$(mktemp "${TMPDIR:-/tmp}/dnrtest-start.XXXXXX")" || return 1
	if ! _yard_env "$project" "$_YARD_ROOT/start" >"$log" 2>&1; then
		_yard_fail "./start failed for $project:" || :
		sed 's/^/  /' "$log" >&2
		rm -f "$log"
		return 1
	fi
	rm -f "$log"

	export YARD_ID="$id"
	export YARD_PROJECT="$project"
	export YARD_CONTEXT="$project"
	export YARD_NAME="$project-yard"
	export YARD_API_PORT="${YARD_API_PORT:-24100}"
	export YARD_GAME_PORT="${YARD_GAME_PORT:-24101}"
	export YARD_PORT_BASE="${YARD_PORT_BASE:-24110}"
	export YARD_DOCKER_HOST="tcp://127.0.0.1:$YARD_API_PORT"
	export YARD_CERT_DIR="$_YARD_ROOT/.dnr/projects/$project/certs"
	export YARD_WORKSPACE

	if [ "${YARD_REGISTRY:-0}" != "1" ]; then
		yard_no_registry || return 1
	fi

	printf 'yard up: project %s, context %s, API %s, ports %s-%s, workspace %s\n' \
		"$YARD_PROJECT" "$YARD_CONTEXT" "$YARD_DOCKER_HOST" "$YARD_PORT_BASE" "$((YARD_PORT_BASE + 19))" "$YARD_WORKSPACE"
}

# Copy images from this machine's own Docker into the yard of the last yard_up: `docker save` on
# the host piped into `docker load` on the yard. No registry is asked. An image the host does not
# have is an error that says what to do, never a pull.
# yard_seed <image>...
yard_seed() {
	local host_ctx img st
	[ -n "${YARD_CONTEXT:-}" ] && [ -n "${YARD_PROJECT:-}" ] || {
		_yard_fail "yard_seed before yard_up"
		return 1
	}
	[ "$#" -gt 0 ] || {
		_yard_fail "yard_seed needs at least one image, for example: yard_seed alpine:3.24"
		return 1
	}
	host_ctx="$(_yard_host_context "$YARD_PROJECT")"
	for img in "$@"; do
		if ! docker --context "$host_ctx" image inspect "$img" >/dev/null 2>&1; then
			_yard_fail "the image '$img' is not in this machine's own Docker, and a check never pulls. Pull it once on the host (docker --context $host_ctx pull $img) and run the check again." || :
			return 1
		fi
	done
	docker --context "$host_ctx" save "$@" | docker --context "$YARD_CONTEXT" load >/dev/null
	st="${PIPESTATUS[0]}${PIPESTATUS[1]}"
	if [ "$st" != "00" ]; then
		_yard_fail "could not copy $* into the yard (docker save | docker load)" || :
		return 1
	fi
	for img in "$@"; do
		docker --context "$YARD_CONTEXT" image inspect "$img" >/dev/null 2>&1 || {
			_yard_fail "'$img' was loaded but the yard does not list it" || :
			return 1
		}
	done
	return 0
}

# Cut the daemon of the last yard_up off from public registries: TCP from the yard's own processes
# to any public address is refused inside the yard. Containers are not affected (their traffic is
# forwarded, not sent by the yard itself), and private addresses stay reachable, so a registry
# that runs in a container still works. The rule lives in the yard's network namespace: after
# ./stop and ./start of the same project call it again.
yard_no_registry() {
	local host_ctx
	[ -n "${YARD_NAME:-}" ] && [ -n "${YARD_PROJECT:-}" ] || {
		_yard_fail "yard_no_registry before yard_up"
		return 1
	}
	host_ctx="$(_yard_host_context "$YARD_PROJECT")"
	docker --context "$host_ctx" exec "$YARD_NAME" sh -c '
		iptables -S DNR-NO-REGISTRY >/dev/null 2>&1 && exit 0
		iptables -N DNR-NO-REGISTRY &&
		for net in 127.0.0.0/8 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 169.254.0.0/16; do
			iptables -A DNR-NO-REGISTRY -d "$net" -j RETURN || exit 1
		done &&
		iptables -A DNR-NO-REGISTRY -p tcp -j REJECT --reject-with tcp-reset &&
		iptables -I OUTPUT -j DNR-NO-REGISTRY
	' >/dev/null 2>&1 || {
		_yard_fail "could not cut $YARD_NAME off from public registries" || :
		return 1
	}
	return 0
}

# How many TCP packets to public addresses yard_no_registry has refused so far: 0 means the
# yard's daemon never tried to reach a registry. yard_refused_reset starts the count again.
yard_refused() {
	docker --context "$(_yard_host_context "$YARD_PROJECT")" exec "$YARD_NAME" \
		iptables -L DNR-NO-REGISTRY -v -n -x 2>/dev/null | awk '$3 == "REJECT" { n += $1; seen = 1 } END { if (seen) print n; else print "unknown" }'
}
yard_refused_reset() {
	docker --context "$(_yard_host_context "$YARD_PROJECT")" exec "$YARD_NAME" iptables -Z DNR-NO-REGISTRY >/dev/null 2>&1
}

# docker against the yard of the last yard_up. The flag, not the variable: a DOCKER_HOST in the
# caller's environment would beat DOCKER_CONTEXT.
yard_docker() {
	[ -n "${YARD_CONTEXT:-}" ] || {
		_yard_fail "yard_docker before yard_up"
		return 1
	}
	docker --context "$YARD_CONTEXT" "$@"
}

# ./dnr against the yard of the last yard_up, for example: yard_dnr ssh -- ss -ltn
yard_dnr() {
	[ -n "${YARD_PROJECT:-}" ] || {
		_yard_fail "yard_dnr before yard_up"
		return 1
	}
	_yard_env "$YARD_PROJECT" "$_YARD_ROOT/dnr" "$@"
}

# Remove every yard this shell brought up. Runs on exit; safe to call again.
yard_cleanup() {
	local status=$? i
	for i in $_YARD_IDS; do
		yard_down "$i" || :
	done
	return "$status"
}
