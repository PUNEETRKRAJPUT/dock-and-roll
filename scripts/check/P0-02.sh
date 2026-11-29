#!/usr/bin/env bash
# P0-02: the yard. Runs Docker.
#
# Brings up a throwaway yard (project dnrtest-p002, ports from 24100), proves every acceptance item
# of docs/specs/P0-02-the-yard.md against it, and removes it by exact name however the run ends.
# Never the game's own project "dnr", never a bare `docker compose`, never a prune.
#
# Hermetic: it asks no registry for anything. The one image it runs, alpine:3.24, is copied from
# this machine's own Docker into the yard (yard_seed); the yard's daemon is cut off from public
# registries while the check runs, and the check counts that it never tried. If alpine:3.24 is not
# on the host, pull it there once: docker pull alpine:3.24
#
# One line per item: "ok" or "FAIL". Exit 0 only when every line is ok.
# bash 3.2 (macOS) and bash 5 (Linux, WSL 2).

set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
cd "$ROOT" || exit 1

ID=p002
PROJECT="dnrtest-$ID"
SEED_IMAGE="alpine:3.24"
# The first part builds the yard image under a name of its own, so that ./stop --reset can be seen
# to remove what ./start built without taking away the image later tasks share.
PRIVATE_IMAGE="$PROJECT-yard:check"
# docker/yard/yard-entrypoint.sh
DNS_ADDR="169.254.53.53"

# The same values scripts/check/lib/yard.sh uses, so its yard_down cleans up what ./start made here.
export DNR_PROJECT="$PROJECT"
export DNR_API_PORT=24100
export DNR_GAME_PORT=24101
export DNR_PORT_BASE=24110
export DNR_YARD_MEMORY=1g
export DNR_YARD_CPUS=2
export DNR_YARD_IMAGE="$PRIVATE_IMAGE"
unset DNR_LOW DNR_WORKSPACE DNR_KEEP_YARD_IMAGE

DNR_ROOT="$ROOT"
# shellcheck source=../../docker/yard/env.sh
. "$ROOT/docker/yard/env.sh"
DNR_HOST_CTX="$(dnr_current_host_context)"
export DNR_HOST_CONTEXT="$DNR_HOST_CTX"
# The name every other project gets: what the library part below builds or finds.
SHARED_IMAGE="$(env -u DNR_YARD_IMAGE DNR_ROOT="$ROOT" DNR_PROJECT="$PROJECT" bash -c '. "$DNR_ROOT/docker/yard/env.sh"; printf "%s" "$DNR_YARD_IMAGE"')"

YARD_NO_TRAP=1
# shellcheck source=lib/yard.sh
. "$ROOT/scripts/check/lib/yard.sh"

passed=0
failed=0
ok() {
	passed=$((passed + 1))
	printf 'ok    %s\n' "$*"
}
bad() {
	failed=$((failed + 1))
	printf 'FAIL  %s\n' "$*"
}
show() { # show <file>: the end of a log, indented, after a FAIL
	[ -f "$1" ] && tail -n 25 "$1" | sed 's/^/        /'
}

TMP="$(mktemp -d "${TMPDIR:-/tmp}/dnr-p002.XXXXXX")" || exit 1
WS="$ROOT/workspace/$PROJECT.tmp"

host() { dnr_host_docker "$@"; }
yard() { dnr_yard_docker "$@"; }

cleanup() {
	local status=$?
	trap - EXIT INT TERM
	yard_down "$ID" >/dev/null 2>&1 || :
	host image rm "$PRIVATE_IMAGE" >/dev/null 2>&1 || :
	rm -rf "$WS" "$TMP"
	exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# wait_http <url> <text that must be in the answer>
wait_http() {
	local i=0 body
	while [ "$i" -lt 40 ]; do
		body="$(curl -sS -m 3 "$1" 2>/dev/null)" || body=""
		case "$body" in *"$2"*) return 0 ;; esac
		i=$((i + 1))
		sleep 0.5
	done
	return 1
}

# "1g" -> bytes, the way Docker reads it
to_bytes() {
	local v="$1" n
	n="${v%[bkmgBKMG]}"
	case "$v" in
		*[gG]) echo $((n * 1073741824)) ;;
		*[mM]) echo $((n * 1048576)) ;;
		*[kK]) echo $((n * 1024)) ;;
		*) echo "$n" ;;
	esac
}

redis_quest() { host ps --format '{{.ID}} {{.Names}}' | sort | grep ' redis-quest-' || :; }
configured_context() { env -u DOCKER_CONTEXT -u DOCKER_HOST docker context show 2>/dev/null; }

command -v docker >/dev/null 2>&1 || {
	echo "FAIL  the docker command is not installed"
	exit 1
}
command -v curl >/dev/null 2>&1 || {
	echo "FAIL  this check needs curl on the host"
	exit 1
}
host image inspect "$SEED_IMAGE" >/dev/null 2>&1 || {
	echo "FAIL  the image $SEED_IMAGE is not in this machine's own Docker, and a check never pulls."
	echo "      Pull it once on the host (docker --context $DNR_HOST_CTX pull $SEED_IMAGE) and run this again."
	exit 1
}

echo "P0-02: the yard (throwaway project $PROJECT on Docker context '$DNR_HOST_CTX')"

rq_before="$(redis_quest)"
ctx_before="$(configured_context)"
contexts_before="$(docker context ls --format '{{.Name}}' 2>/dev/null | sort)"

# Whatever an earlier, interrupted run left behind, by exact name.
left="$(yard_leftovers "$ID" "$DNR_HOST_CTX")"
if [ -n "$left" ]; then
	echo "      removing what an earlier run left: $(printf '%s' "$left" | tr '\n' ',' | sed 's/,/, /g')"
fi
yard_down "$ID" >/dev/null 2>&1 || {
	echo "FAIL  could not remove the leftovers of $PROJECT; nothing was started"
	yard_leftovers "$ID" "$DNR_HOST_CTX" | sed 's/^/        /'
	exit 1
}
host image rm "$PRIVATE_IMAGE" >/dev/null 2>&1 || :
rm -rf "$WS"

# A web server made of what alpine has: nc runs this once per connection. It reads the request,
# then answers with /www/index.html, or with $BODY when there is no such file.
cat >"$TMP/serve.sh" <<'SERVE'
while IFS= read -r line; do
	line="${line%"$(printf '\r')"}"
	[ -z "$line" ] && break
done
if [ -f /www/index.html ]; then body="$(cat /www/index.html)"; else body="$BODY"; fi
printf 'HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: %s\r\nConnection: close\r\n\r\n%s' "${#body}" "$body"
SERVE
SERVE="$(cat "$TMP/serve.sh")"
# shellcheck disable=SC2016
RUN_SERVER='printf "%s\n" "$SERVE" > /serve.sh && exec nc -lk -p 80 -e /bin/sh /serve.sh'

# --- 1. start, twice ------------------------------------------------------------------------------
t0="$(date +%s)"
./start >"$TMP/start1.log" 2>&1
rc1=$?
t1="$(date +%s)"
if [ "$rc1" -ne 0 ]; then
	bad "1. ./start from a clean state (exit $rc1)"
	show "$TMP/start1.log"
	echo "P0-02: cannot go on without a yard"
	exit 1
fi
ready1="$(sed -n 's/.*(ready after \([0-9]*\)s).*/\1/p' "$TMP/start1.log" | head -n 1)"
id1="$(host container inspect --format '{{.Id}}' "$DNR_YARD_NAME" 2>/dev/null)"
# Before anything runs in it: what an idle yard costs.
idle="$(host stats --no-stream --format '{{.MemUsage}}' "$DNR_YARD_NAME" 2>/dev/null)"

t2="$(date +%s)"
./start >"$TMP/start2.log" 2>&1
rc2=$?
t3="$(date +%s)"
id2="$(host container inspect --format '{{.Id}}' "$DNR_YARD_NAME" 2>/dev/null)"
if [ "$rc2" -eq 0 ] && [ -n "$id1" ] && [ "$id1" = "$id2" ] && grep -q "Building $PRIVATE_IMAGE" "$TMP/start1.log" \
	&& grep -q "$PRIVATE_IMAGE is already built" "$TMP/start2.log"; then
	ok "1. ./start from clean: $((t1 - t0))s in all with the image build (from cache), inner daemon ready ${ready1:-?}s after compose up; again while running: $((t3 - t2))s, same yard container, no rebuild"
else
	bad "1. ./start again while running (exit $rc2, container $id1 -> $id2)"
	show "$TMP/start2.log"
fi

# --- H. no registry -------------------------------------------------------------------------------
# From here the library's helpers work on the yard ./start made.
export YARD_PROJECT="$PROJECT" YARD_CONTEXT="$PROJECT" YARD_NAME="$DNR_YARD_NAME"
guard_rc=1
probe_rc=""
pull_out=""
if yard_no_registry; then
	guard_rc=0
	# 192.0.2.1 is an address reserved for documentation: nobody is there. With the guard the
	# connection is refused at once (curl exit 7); without it this would time out (28).
	host exec "$DNR_YARD_NAME" curl -sS -m 4 -o /dev/null https://192.0.2.1/ >/dev/null 2>&1
	probe_rc=$?
	if [ "$probe_rc" -eq 7 ]; then
		# Only now, with the guard proven, the one deliberate pull: it must die inside the yard.
		pull_out="$(yard pull hello-world 2>&1 | tail -n 1)"
	fi
	yard_refused_reset
fi
seed_rc=1
yard_seed "$SEED_IMAGE" 2>"$TMP/seed.log" && seed_rc=0
seed_same=0
[ "$(host image inspect --format '{{.Id}}' "$SEED_IMAGE" 2>/dev/null)" = "$(yard image inspect --format '{{.Id}}' "$SEED_IMAGE" 2>/dev/null)" ] && seed_same=1
case "$pull_out" in *"connection refused"*) pull_refused=1 ;; *) pull_refused=0 ;; esac
if [ "$guard_rc" -eq 0 ] && [ "$probe_rc" = "7" ] && [ "$pull_refused" = "1" ] && [ "$seed_rc" -eq 0 ] && [ "$seed_same" = "1" ]; then
	ok "H. no registry: the yard's daemon cannot reach a public address (192.0.2.1:443 and a docker pull are refused inside the yard); $SEED_IMAGE was copied from the host with docker save | docker load, same image id"
else
	bad "H. no registry: guard exit $guard_rc, probe exit '$probe_rc' (7 wanted), pull said '$pull_out', seed exit $seed_rc, same id $seed_same"
	show "$TMP/seed.log"
fi

# --- 2. through the context -----------------------------------------------------------------------
host_ver="$(host version --format '{{.Server.Version}}' 2>/dev/null)"
host_daemon="$(host info --format '{{.ID}}' 2>/dev/null)"
host_name="$(host info --format '{{.Name}}' 2>/dev/null)"
yard_ver="$(yard version --format '{{.Server.Version}}' 2>/dev/null)"
yard_daemon="$(yard info --format '{{.ID}}' 2>/dev/null)"
yard_host="$(yard info --format '{{.Name}}' 2>/dev/null)"
hello="$(yard run --rm --memory 32m "$SEED_IMAGE" sh -c 'echo "hello from $(uname -s) $(uname -m)"' 2>"$TMP/hello.log")"
if [ -n "$yard_daemon" ] && [ "$yard_daemon" != "$host_daemon" ] && [ "$yard_host" = "yard" ] && [ "${hello#hello from }" != "$hello" ]; then
	ok "2. context $PROJECT reaches another daemon: Engine $yard_ver on host '$yard_host' (id ${yard_daemon%%-*}), not this machine's Engine $host_ver (id ${host_daemon%%-*}); a container ran there and said '$hello'"
else
	bad "2. context $PROJECT: yard daemon '$yard_daemon' on '$yard_host', host daemon '$host_daemon', container said '$hello'"
	show "$TMP/hello.log"
fi

# TLS is on and it verifies: the endpoint, the certificate names, and what is refused.
endpoint="$(docker context inspect "$PROJECT" --format '{{.Endpoints.docker.Host}} skip={{.Endpoints.docker.SkipTLSVerify}}' 2>/dev/null)"
with_cert="$(curl -sS -m 5 --cacert "$DNR_CERT_DIR/ca.pem" --cert "$DNR_CERT_DIR/cert.pem" --key "$DNR_CERT_DIR/key.pem" "https://127.0.0.1:$DNR_API_PORT/_ping" 2>/dev/null)"
with_name="$(curl -sS -m 5 --cacert "$DNR_CERT_DIR/ca.pem" --cert "$DNR_CERT_DIR/cert.pem" --key "$DNR_CERT_DIR/key.pem" "https://localhost:$DNR_API_PORT/_ping" 2>/dev/null)"
no_cert="$(curl -sS -m 5 --cacert "$DNR_CERT_DIR/ca.pem" "https://127.0.0.1:$DNR_API_PORT/_ping" 2>/dev/null)"
plain="$(curl -sS -m 5 "http://127.0.0.1:$DNR_API_PORT/_ping" 2>/dev/null)"
# The first ten characters: macOS adds an @ or + when a file has extended attributes.
modes="$(ls -l "$DNR_CERT_DIR" 2>/dev/null | awk 'NR>1 {print substr($1, 1, 10)}' | sort -u | tr '\n' ' ')"
sans="$(host exec "$DNR_YARD_NAME" openssl x509 -in /certs/server/cert.pem -noout -ext subjectAltName 2>/dev/null | tail -n 1 | sed 's/^ *//')"
if [ "$endpoint" = "tcp://127.0.0.1:$DNR_API_PORT skip=false" ] && [ "$with_cert" = "OK" ] && [ "$with_name" = "OK" ] \
	&& [ "$no_cert" != "OK" ] && [ "$plain" != "OK" ] && [ "$modes" = "-rw------- " ]; then
	ok "2b. TLS verifies for 127.0.0.1 and localhost with the yard's client certificate (files mode 600); refused without one; no plain HTTP"
	echo "        server certificate names: $sans"
else
	bad "2b. TLS: endpoint '$endpoint', with cert '$with_cert', by name '$with_name', without cert '$no_cert', plain '$plain', modes '$modes'"
fi

# --- 3. published ports ---------------------------------------------------------------------------
pa="$DNR_PORT_BASE"
pb=$((DNR_PORT_BASE + 1))
pc=$((DNR_PORT_BASE + 2))
{
	yard run -d --name sp-check-a --memory 32m -p "$pa:80" \
		-e BODY="sp-check-a answering" -e SERVE="$SERVE" "$SEED_IMAGE" sh -c "$RUN_SERVER"
	yard run -d --name sp-check-b --memory 32m -p "127.0.0.1:$pb:80" \
		-e BODY="sp-check-b answering" -e SERVE="$SERVE" "$SEED_IMAGE" sh -c "$RUN_SERVER"
} >"$TMP/servers.log" 2>&1
a_ok=0
b_ok=0
wait_http "http://127.0.0.1:$pa/" 'sp-check-a answering' && wait_http "http://localhost:$pa/" 'sp-check-a answering' && a_ok=1
wait_http "http://127.0.0.1:$pb/" 'sp-check-b answering' && wait_http "http://localhost:$pb/" 'sp-check-b answering' && b_ok=1
if [ "$a_ok" = "1" ] && [ "$b_ok" = "1" ]; then
	ok "3. a web server published as -p $pa:80 and another as -p 127.0.0.1:$pb:80 both answer curl on this machine (127.0.0.1 and localhost)"
else
	bad "3. published ports: -p $pa:80 answered=$a_ok, -p 127.0.0.1:$pb:80 answered=$b_ok"
	show "$TMP/servers.log"
fi

# Nothing but the API and the 20 ports is published, and only on loopback.
expected="$(
	{
		echo "2376/tcp -> 127.0.0.1:$DNR_API_PORT"
		i=0
		while [ "$i" -lt 20 ]; do
			echo "$((DNR_FWD_BASE + i))/tcp -> 127.0.0.1:$((DNR_PORT_BASE + i))"
			i=$((i + 1))
		done
	} | sort
)"
actual="$(host port "$DNR_YARD_NAME" 2>/dev/null | sort)"
if [ "$expected" = "$actual" ]; then
	ok "3b. the yard publishes exactly 21 ports, all on 127.0.0.1: $DNR_API_PORT (API) and $DNR_PORT_BASE-$DNR_PORT_END"
else
	bad "3b. the yard publishes something else than the API and the 20 ports:"
	printf '%s\n' "$actual" | sed 's/^/        /'
fi

# What the engine will do (P0-07): a container on the lan reaches the yard's API by the alias
# `yard`, with the client certificate from the certificates volume. The yard image has the docker
# CLI, so no other image is needed. Exact name, memory limit, removed when it exits.
lan_seen="$(host run --rm --name "$PROJECT-probe" --memory 64m --network "$DNR_LAN_NAME" \
	-v "$DNR_VOLUME_CERTS":/certs:ro --entrypoint docker \
	-e DOCKER_HOST=tcp://yard:2376 -e DOCKER_TLS_VERIFY=1 -e DOCKER_CERT_PATH=/certs/client \
	"$DNR_YARD_IMAGE" info --format '{{.Name}} {{.ID}}' 2>"$TMP/lan.log")"
if [ "$lan_seen" = "yard $yard_daemon" ]; then
	ok "N. on the network $DNR_LAN_NAME a container reaches the same daemon at tcp://yard:2376, TLS verified with the client certificate from the volume $DNR_VOLUME_CERTS"
else
	bad "N. from the network $DNR_LAN_NAME: got '$lan_seen', wanted 'yard $yard_daemon'"
	show "$TMP/lan.log"
fi

# --- 4. a bind mount under workspace/ -------------------------------------------------------------
mkdir -p "$WS/mount" "$WS/compose/site" "$WS/build" "$WS/dns"
echo "written on the host" >"$WS/mount/from-host.txt"
seen="$(yard run --rm --memory 32m -v "$WS/mount":/data "$SEED_IMAGE" \
	sh -c 'cat /data/from-host.txt && echo "written in the container" > /data/from-container.txt' 2>"$TMP/mount.log")"
back="$(cat "$WS/mount/from-container.txt" 2>/dev/null)"
if [ "$seen" = "written on the host" ] && [ "$back" = "written in the container" ]; then
	ok "4. bind mount of workspace/$PROJECT.tmp/mount: the container read the host's file, and the file it wrote is on the host"
else
	bad "4. bind mount: container saw '$seen', host got '$back'"
	show "$TMP/mount.log"
fi

# --- 5. compose with a relative bind path, and a build from a host folder --------------------------
# The relative folder carries both the page and the server script: nothing answers unless it mounts.
cat >"$WS/compose/compose.yaml" <<EOF
services:
  web:
    image: $SEED_IMAGE
    mem_limit: 32m
    command: ["nc", "-lk", "-p", "80", "-e", "/bin/sh", "/www/serve.sh"]
    ports:
      - "$pc:80"
    volumes:
      - ./site:/www:ro
EOF
cp "$TMP/serve.sh" "$WS/compose/site/serve.sh"
echo "served from a relative bind path" >"$WS/compose/site/index.html"
(cd "$WS/compose" && yard compose -p sp-check -f compose.yaml up -d) >"$TMP/compose.log" 2>&1
compose_ok=0
wait_http "http://127.0.0.1:$pc/" 'served from a relative bind path' && compose_ok=1
(cd "$WS/compose" && yard compose -p sp-check -f compose.yaml down) >>"$TMP/compose.log" 2>&1

printf 'FROM %s\nCOPY hello.txt /hello.txt\n' "$SEED_IMAGE" >"$WS/build/Dockerfile"
echo "built from a host folder" >"$WS/build/hello.txt"
yard build --progress plain -t sp/check:1 "$WS/build" >"$TMP/build.log" 2>&1
built="$(yard run --rm --memory 32m sp/check:1 cat /hello.txt 2>>"$TMP/build.log")"
if [ "$compose_ok" = "1" ] && [ "$built" = "built from a host folder" ]; then
	ok "5. docker compose through the context served ./site (a relative bind path) on port $pc; docker build made sp/check:1 from a two-line Dockerfile in a host folder, FROM the local $SEED_IMAGE"
else
	bad "5. compose answered=$compose_ok, built image printed '$built'"
	show "$TMP/compose.log"
	show "$TMP/build.log"
fi

# --- D. DNS for containers and builds ---------------------------------------------------------------
# Containers on the default bridge and build steps ask the yard's forwarder, not 8.8.8.8. "yard" is
# a name only this machine's Docker knows, so an answer proves the whole path and needs no
# internet. Port 53 is rejected for forwarded traffic meanwhile: what a network that blocks outside
# DNS does to a container.
yard_ip="$(host container inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$DNR_YARD_NAME" 2>/dev/null)"
host exec "$DNR_YARD_NAME" sh -c 'iptables -I DOCKER-USER -p udp --dport 53 -j REJECT && iptables -I DOCKER-USER -p tcp --dport 53 -j REJECT' >/dev/null 2>&1
block_rc=$?
dns_run="$(yard run --rm --memory 32m "$SEED_IMAGE" sh -c 'grep nameserver /etc/resolv.conf; nslookup yard' 2>&1)"
# "answered" would be 8.8.8.8 itself saying it knows no "yard": then the rejection is not in force.
blocked_direct="$(yard run --rm --memory 32m "$SEED_IMAGE" sh -c 'out="$(timeout 6 nslookup yard 8.8.8.8 2>&1)"
	case "$out" in "" | *refused* | *"timed out"* | *"no servers"*) echo blocked ;; *) echo answered ;; esac' 2>/dev/null)"
printf 'FROM %s\nRUN grep nameserver /etc/resolv.conf && nslookup yard\n' "$SEED_IMAGE" >"$WS/dns/Dockerfile"
yard build --no-cache --progress plain "$WS/dns" >"$TMP/dns-build.log" 2>&1
dns_build_rc=$?
host exec "$DNR_YARD_NAME" sh -c 'iptables -D DOCKER-USER -p udp --dport 53 -j REJECT; iptables -D DOCKER-USER -p tcp --dport 53 -j REJECT' >/dev/null 2>&1
dns_ok=1
[ "$block_rc" -eq 0 ] && [ -n "$yard_ip" ] && [ "$blocked_direct" = "blocked" ] && [ "$dns_build_rc" -eq 0 ] || dns_ok=0
case "$dns_run" in *"nameserver $DNS_ADDR"*"Address: $yard_ip"*) ;; *) dns_ok=0 ;; esac
case "$dns_run" in *"8.8.8.8"* | *"8.8.4.4"*) dns_ok=0 ;; esac
grep -q "nameserver $DNS_ADDR" "$TMP/dns-build.log" && grep -q "Address: $yard_ip" "$TMP/dns-build.log" || dns_ok=0
grep -q -E '8\.8\.8\.8|8\.8\.4\.4' "$TMP/dns-build.log" && dns_ok=0
if [ "$dns_ok" = "1" ]; then
	ok "D. DNS: a default-bridge container and a build step both have 'nameserver $DNS_ADDR' (the yard's forwarder) and resolve 'yard' to $yard_ip through it, with port 53 to the outside rejected for containers (asking 8.8.8.8 directly: $blocked_direct)"
else
	bad "D. DNS: yard ip '$yard_ip', block exit $block_rc, direct 8.8.8.8 '$blocked_direct', build exit $dns_build_rc; the container said:"
	printf '%s\n' "$dns_run" | sed 's/^/        /'
	show "$TMP/dns-build.log"
fi

# --- 6. the cap -----------------------------------------------------------------------------------
want_mem="$(to_bytes "$DNR_YARD_MEMORY")"
got_mem="$(host container inspect --format '{{.HostConfig.Memory}}' "$DNR_YARD_NAME" 2>/dev/null)"
got_cgroup="$(host exec "$DNR_YARD_NAME" cat /sys/fs/cgroup/memory.max 2>/dev/null)"
got_cpus="$(host container inspect --format '{{.HostConfig.NanoCpus}}' "$DNR_YARD_NAME" 2>/dev/null)"
got_restart="$(host container inspect --format '{{.HostConfig.RestartPolicy.Name}}' "$DNR_YARD_NAME" 2>/dev/null)"
if [ "$got_mem" = "$want_mem" ] && [ "$got_cpus" = "$((DNR_YARD_CPUS * 1000000000))" ] && [ "$got_restart" = "no" ]; then
	ok "6. the yard's memory limit is DNR_YARD_MEMORY=$DNR_YARD_MEMORY ($got_mem bytes; memory.max inside says $got_cgroup), CPUs $DNR_YARD_CPUS, restart policy '$got_restart'; idle it used ${idle:-?}"
else
	bad "6. memory limit $got_mem (wanted $want_mem), NanoCpus $got_cpus, restart policy '$got_restart' (wanted no)"
fi

# --- 7. dnr ---------------------------------------------------------------------------------------
./dnr status >"$TMP/status.log" 2>&1
st_rc=$?
ssh_out="$(./dnr ssh -- docker ps --format '{{.Names}}' </dev/null 2>"$TMP/ssh.log" | sort | tr '\n' ' ')"
shell_out="$(./dnr shell -c 'docker context show' 2>"$TMP/shell.log")"
if [ "$st_rc" -eq 0 ] && grep -q "up" "$TMP/status.log" && grep -q "$yard_ver inside the yard" "$TMP/status.log" \
	&& grep -q "2 of 20 in use: $pa (sp-check-a), $pb (sp-check-b)" "$TMP/status.log" \
	&& [ "$ssh_out" = "sp-check-a sp-check-b " ] && [ "$shell_out" = "$PROJECT" ]; then
	ok "7. dnr status (below); dnr ssh -- docker ps lists sp-check-a and sp-check-b; dnr shell -c 'docker context show' prints $PROJECT"
	sed 's/^/        /' "$TMP/status.log"
else
	bad "7. dnr: status exit $st_rc, ssh printed '$ssh_out', shell printed '$shell_out'"
	show "$TMP/status.log"
	show "$TMP/ssh.log"
	show "$TMP/shell.log"
fi

# The interactive shell: the user's own rc file is read, the prompt carries the marker, docker is
# the yard, and a DOCKER_HOST in the environment cannot pull it back to the host daemon (the
# docker CLI lets DOCKER_HOST beat DOCKER_CONTEXT, so the shell has to take it away).
# DOCKER_HOST is set to the host daemon's real address: the case of a user who exports it.
# A made-up home keeps this independent of whoever runs the check.
real_config="${DOCKER_CONFIG:-$HOME/.docker}"
host_endpoint="${DOCKER_HOST:-$(docker context inspect "$DNR_HOST_CTX" --format '{{.Endpoints.docker.Host}}' 2>/dev/null)}"
fake="$TMP/home"
mkdir -p "$fake"
echo "PS1='known> '" >"$fake/.bashrc"
echo "PROMPT='known> '" >"$fake/.zshrc"
bash_bin="$(command -v bash)"
# shellcheck disable=SC2016
bash_out="$(printf '%s\n' 'echo "PROMPT=[$PS1] DAEMON=[$(docker info --format "{{.Name}}")]"' 'exit' \
	| HOME="$fake" DOCKER_CONFIG="$real_config" SHELL="$bash_bin" DOCKER_HOST="$host_endpoint" ./dnr shell 2>/dev/null)"
marker_ok=1
case "$bash_out" in *"PROMPT=[($PROJECT) known> ] DAEMON=[yard]"*) ;; *) marker_ok=0 ;; esac
shells="bash"
zsh_out=""
if command -v zsh >/dev/null 2>&1; then
	shells="bash and zsh"
	# shellcheck disable=SC2016
	zsh_out="$(printf '%s\n' 'print -r -- "PROMPT=[$PROMPT] DAEMON=[$(docker info --format "{{.Name}}")] ZDOTDIR=[${ZDOTDIR-unset}]"' 'exit' \
		| HOME="$fake" DOCKER_CONFIG="$real_config" SHELL="$(command -v zsh)" DOCKER_HOST="$host_endpoint" ./dnr shell 2>/dev/null)"
	case "$zsh_out" in *"PROMPT=[($PROJECT) known> ] DAEMON=[yard] ZDOTDIR=[unset]"*) ;; *) marker_ok=0 ;; esac
fi
# Shown, not judged: what the same two variables do without the shell's help. On Docker CLI 29 the
# host daemon answers, which is why the shell takes DOCKER_HOST away. (The one docker call in this
# file without --context, on purpose; it only reads.)
outside="$(DOCKER_HOST="$host_endpoint" DOCKER_CONTEXT="$PROJECT" docker info --format '{{.Name}}' 2>/dev/null)"
if [ "$marker_ok" = "1" ] && [ "$(configured_context)" = "$ctx_before" ]; then
	ok "7b. dnr shell ($shells): reads the user's rc file, prompt starts with ($PROJECT), docker is the yard even with DOCKER_HOST exported; the host's context is still '$ctx_before'"
	echo "        with DOCKER_HOST=$host_endpoint and DOCKER_CONTEXT=$PROJECT but no dnr shell, docker reaches '$outside' (this machine's daemon is '$host_name')"
else
	bad "7b. dnr shell: bash said '$bash_out', zsh said '$zsh_out', configured context '$(configured_context)'"
fi

# --- H2. the daemon never tried a registry -----------------------------------------------------------
attempts="$(yard_refused)"
yard_images="$(yard image ls --format '{{.Repository}}:{{.Tag}}' 2>/dev/null | sort | tr '\n' ' ')"
if [ "$attempts" = "0" ] && [ "$yard_images" = "$SEED_IMAGE sp/check:1 " ]; then
	ok "H2. since the image was seeded the yard's daemon tried to reach a public address 0 times (runs, a Compose project, two builds); images in the yard: $yard_images"
else
	bad "H2. the yard's daemon tried to reach a public address $attempts times; images in the yard: $yard_images"
fi

# --- 8. stop, and stop --reset ----------------------------------------------------------------------
./stop >"$TMP/stop.log" 2>&1
stop_rc=$?
kept="$(yard_leftovers "$ID" "$DNR_HOST_CTX" | tr '\n' ',')"
kept_image=0
host image inspect "$PRIVATE_IMAGE" >/dev/null 2>&1 && kept_image=1
./start >"$TMP/start3.log" 2>&1
start3_rc=$?
yard_no_registry
persisted="$(yard image inspect --format '{{index .RepoTags 0}}' sp/check:1 2>/dev/null)"
if [ "$stop_rc" -eq 0 ] && [ "$start3_rc" -eq 0 ] && [ "$persisted" = "sp/check:1" ] && [ "$kept_image" = "1" ] \
	&& [ "$kept" = "volume $PROJECT-yard-data,volume $PROJECT-yard-certs,context $PROJECT,folder .dnr/projects/$PROJECT," ]; then
	ok "8a. ./stop removed the container and the network and kept both volumes, the context and the yard image; ./start brought the yard back with the image sp/check:1 still in it"
else
	bad "8a. stop exit $stop_rc left '$kept' (yard image kept: $kept_image); start exit $start3_rc; image '$persisted'"
	show "$TMP/stop.log"
	show "$TMP/start3.log"
fi

printf 'not-the-name\n' | ./stop --reset >"$TMP/reset-wrong.log" 2>&1
wrong_rc=$?
still="$(dnr_yard_state)"
if [ "$wrong_rc" -ne 0 ] && [ "$still" = "running" ]; then
	ok "8b. ./stop --reset with the wrong name typed deletes nothing and the yard keeps running"
else
	bad "8b. ./stop --reset with the wrong name: exit $wrong_rc, yard is '$still'"
	show "$TMP/reset-wrong.log"
fi

recorded=""
[ -f "$DNR_BUILT_IMAGES_FILE" ] && recorded="$(tr '\n' ' ' <"$DNR_BUILT_IMAGES_FILE")"
printf '%s\n' "$PROJECT" | ./stop --reset >"$TMP/reset.log" 2>&1
reset_rc=$?
left="$(yard_leftovers "$ID" "$DNR_HOST_CTX")"
image_left=0
host image inspect "$PRIVATE_IMAGE" >/dev/null 2>&1 && image_left=1
if [ "$reset_rc" -eq 0 ] && [ -z "$left" ] && [ ! -e "$ROOT/.dnr/projects/$PROJECT" ] && [ "$recorded" = "$PRIVATE_IMAGE " ] && [ "$image_left" = "0" ]; then
	ok "8. ./stop --reset left no container, network, volume, context or .dnr/ entry of $PROJECT, and removed the yard image ./start had built and written down ($PRIVATE_IMAGE)"
else
	bad "8. ./stop --reset (exit $reset_rc) left: $(printf '%s' "$left" | tr '\n' ','); recorded images '$recorded'; $PRIVATE_IMAGE still there: $image_left"
	show "$TMP/reset.log"
fi
rm -rf "$WS"

# --- the library every later check uses -------------------------------------------------------------
# From here the yard image has the name every project shares; a test yard never removes it.
unset DNR_YARD_IMAGE
refused=1
(yard_up "" >/dev/null 2>&1) && refused=0
(yard_up dnr >/dev/null 2>&1) && refused=0
(yard_up 'a b' >/dev/null 2>&1) && refused=0
lib_ok=0
seed_missing=0
if yard_up "$ID" >"$TMP/lib.log" 2>&1; then
	# An image the host does not have: a sentence, not a pull.
	if ! yard_seed "$PROJECT-no-such-image:1" >/dev/null 2>"$TMP/seed-missing.log" && grep -q 'a check never pulls' "$TMP/seed-missing.log"; then
		seed_missing=1
	fi
	yard_seed "$SEED_IMAGE" >>"$TMP/lib.log" 2>&1
	lib_name="$(yard_docker info --format '{{.Name}}' 2>>"$TMP/lib.log")"
	lib_ping="$(curl -sS -m 5 --cacert "$YARD_CERT_DIR/ca.pem" --cert "$YARD_CERT_DIR/cert.pem" --key "$YARD_CERT_DIR/key.pem" \
		"https://${YARD_DOCKER_HOST#tcp://}/_ping" 2>>"$TMP/lib.log")"
	echo "in the test workspace" >"$YARD_WORKSPACE/note.txt"
	lib_seen="$(yard_docker run --rm --memory 32m -v "$YARD_WORKSPACE":/data "$SEED_IMAGE" cat /data/note.txt 2>>"$TMP/lib.log")"
	lib_status="$(yard_dnr status 2>>"$TMP/lib.log" | head -n 1)"
	lib_attempts="$(yard_refused)"
	case "$YARD_WORKSPACE" in "$ROOT/.dnr/projects/$PROJECT/"*) lib_ws=1 ;; *) lib_ws=0 ;; esac
	if [ "$lib_name" = "yard" ] && [ "$lib_ping" = "OK" ] && [ "$lib_seen" = "in the test workspace" ] && [ "$lib_ws" = "1" ] && [ "$lib_attempts" = "0" ]; then
		case "$lib_status" in *"$PROJECT-yard: up"*) lib_ok=1 ;; esac
	fi
fi
yard_down "$ID" >>"$TMP/lib.log" 2>&1
down_rc=$?
left="$(yard_leftovers "$ID" "$DNR_HOST_CTX")"
shared_there=0
host image inspect "$SHARED_IMAGE" >/dev/null 2>&1 && shared_there=1
if [ "$refused" = "1" ] && [ "$lib_ok" = "1" ] && [ "$seed_missing" = "1" ] && [ "$down_rc" -eq 0 ] && [ -z "$left" ] && [ "$shared_there" = "1" ]; then
	ok "L. scripts/check/lib/yard.sh: yard_up refuses '', 'dnr' and a bad id; yard_up $ID gives a working context, certificates, its own workspace under .dnr/projects/ and a daemon cut off from registries (0 attempts); yard_seed copies $SEED_IMAGE and refuses an image the host lacks with a sentence; yard_down leaves nothing and keeps the shared image $SHARED_IMAGE"
else
	bad "L. scripts/check/lib/yard.sh: refused=$refused, worked=$lib_ok, missing seed refused=$seed_missing, yard_down exit $down_rc, left '$(printf '%s' "$left" | tr '\n' ',')', shared image there=$shared_there"
	show "$TMP/lib.log"
	show "$TMP/seed-missing.log"
fi

# --- 9. the neighbours ----------------------------------------------------------------------------
rq_after="$(redis_quest)"
contexts_after="$(docker context ls --format '{{.Name}}' 2>/dev/null | sort)"
if [ "$rq_before" = "$rq_after" ] && [ "$contexts_before" = "$contexts_after" ] && [ "$(configured_context)" = "$ctx_before" ]; then
	if [ -n "$rq_before" ]; then
		n="$(printf '%s\n' "$rq_before" | wc -l | tr -d ' ')"
		ok "9. the $n running redis-quest-* containers have the same ids and names as before; the Docker contexts are the same and the current one is still '$ctx_before'"
	else
		ok "9. no redis-quest-* container was running before or after; the Docker contexts are the same and the current one is still '$ctx_before'"
	fi
else
	bad "9. something outside the test project changed"
	echo "        redis-quest before:"
	printf '%s\n' "$rq_before" | sed 's/^/          /'
	echo "        redis-quest after:"
	printf '%s\n' "$rq_after" | sed 's/^/          /'
	echo "        contexts before: $(printf '%s' "$contexts_before" | tr '\n' ' ')"
	echo "        contexts after:  $(printf '%s' "$contexts_after" | tr '\n' ' ')"
fi

# --- preflight alone ------------------------------------------------------------------------------
echo
echo "scripts/preflight.sh alone, with the test project's ports:"
bash "$ROOT/scripts/preflight.sh" | sed 's/^/    /'
pre_rc=${PIPESTATUS[0]}
if [ "$pre_rc" -eq 0 ]; then
	ok "P. preflight.sh exits 0 on this machine with the test ports"
else
	bad "P. preflight.sh exited $pre_rc with the test ports"
fi
echo
echo "scripts/preflight.sh alone, with the game's defaults (shown, not judged: a port may be busy here):"
(
	unset DNR_PROJECT DNR_API_PORT DNR_GAME_PORT DNR_PORT_BASE DNR_YARD_MEMORY DNR_YARD_CPUS
	bash "$ROOT/scripts/preflight.sh" | sed 's/^/    /'
	echo "    (exit ${PIPESTATUS[0]})"
)

echo
if [ "$failed" -eq 0 ]; then
	echo "P0-02: all $passed checks passed"
	exit 0
fi
echo "P0-02: $failed of $((passed + failed)) checks FAILED"
exit 1
