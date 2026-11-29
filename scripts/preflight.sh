#!/usr/bin/env bash
# Is this machine ready for the game? Run by ./start, or alone at any time. It only looks: it
# starts nothing, creates nothing and changes nothing.
#
# Exit 0: ready (warnings are printed but do not block). Exit 1: blocked, and it says by what.
# bash 3.2 (macOS) and bash 5 (Linux, WSL 2).

set -u

DNR_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
# shellcheck source=../docker/yard/env.sh
. "$DNR_ROOT/docker/yard/env.sh"

blocked=0
warned=0
ok() { printf '  ok     %s\n' "$*"; }
warn() {
	warned=$((warned + 1))
	printf '  warn   %s\n' "$*"
}
stop() {
	blocked=$((blocked + 1))
	printf '  STOP   %s\n' "$*"
}
more() { printf '         %s\n' "$*"; }

finish() {
	if [ "$blocked" -gt 0 ]; then
		printf 'preflight: blocked (%s to fix, %s warning(s))\n' "$blocked" "$warned"
		exit 1
	fi
	printf 'preflight: ready (%s warning(s))\n' "$warned"
	exit 0
}

# "29.10.1" -> major 29, minor 10. Anything that is not a number counts as 0.
ver_major() {
	local v="${1#v}"
	v="${v%%.*}"
	v="${v%%[!0-9]*}"
	printf '%s\n' "${v:-0}"
}
ver_minor() {
	local v="${1#v}"
	case "$v" in *.*) v="${v#*.}" ;; *) v=0 ;; esac
	v="${v%%.*}"
	v="${v%%[!0-9]*}"
	printf '%s\n' "${v:-0}"
}
# ver_at_least <version> <major> <minor>
ver_at_least() {
	local maj min
	maj="$(ver_major "$1")"
	min="$(ver_minor "$1")"
	[ "$maj" -gt "$2" ] || { [ "$maj" -eq "$2" ] && [ "$min" -ge "$3" ]; }
}

# --- where are we --------------------------------------------------------------------------------
os="$(uname -s 2>/dev/null || echo unknown)"
is_wsl=0
if [ "$os" = "Linux" ]; then
	if [ -n "${WSL_DISTRO_NAME:-}" ] || grep -qi 'microsoft' /proc/version 2>/dev/null; then
		is_wsl=1
	fi
fi

# The install pages are the ones in docs/docker-docs-digest.md (sections 1 and 2). The WSL page was
# read on 2026-11-29: "go to Settings > Resources > WSL Integration".
install_help() {
	if [ "$is_wsl" = "1" ]; then
		more "Windows: install Docker Desktop with the WSL 2 backend, then turn on this distribution"
		more "in Docker Desktop under Settings > Resources > WSL Integration:"
		more "https://docs.docker.com/desktop/setup/install/windows-install/"
		more "https://docs.docker.com/desktop/features/wsl/"
	elif [ "$os" = "Darwin" ]; then
		more "macOS: install Docker Desktop:"
		more "https://docs.docker.com/desktop/setup/install/mac-install/"
	else
		more "Linux: install Docker Engine (the page for Ubuntu; other distributions are listed beside it):"
		more "https://docs.docker.com/engine/install/ubuntu/"
		more "then let your user run docker without sudo:"
		more "https://docs.docker.com/engine/install/linux-postinstall/"
	fi
}

printf 'Dock and Roll preflight (project %s)\n' "$DNR_PROJECT"

# --- 1. the docker CLI ---------------------------------------------------------------------------
if ! command -v docker >/dev/null 2>&1; then
	stop "The docker command is not installed."
	install_help
	finish
fi

cli_version="$(docker --version 2>&1 | head -n 1)"
case "$cli_version" in
	*[Pp]odman*)
		stop "This 'docker' is Podman ($cli_version)."
		more "The game runs a Docker daemon inside a privileged container (--privileged)."
		more "Podman is not supported. Install Docker itself:"
		install_help
		finish
		;;
esac
ok "docker CLI: $cli_version"

# --- 2. the daemon -------------------------------------------------------------------------------
DNR_HOST_CTX="$(dnr_recorded_host_context)"
server_version="$(dnr_host_docker version --format '{{.Server.Version}}' 2>/dev/null)" || server_version=""
if [ -z "$server_version" ]; then
	why="$(dnr_host_docker version --format '{{.Server.Version}}' 2>&1 | tail -n 1)"
	stop "Docker is installed but its daemon does not answer (context '$DNR_HOST_CTX')."
	more "$why"
	if [ "$os" = "Darwin" ] || [ "$is_wsl" = "1" ]; then
		more "Start Docker Desktop, wait for it to say it is running, then try again."
	else
		more "Start it: sudo systemctl start docker"
		more "If the message says 'permission denied', your user is not allowed to use Docker yet:"
		more "https://docs.docker.com/engine/install/linux-postinstall/"
	fi
	finish
fi

# Podman answering the Docker API behind the real docker CLI.
server_parts="$(dnr_host_docker version --format '{{range .Server.Components}}{{.Name}} {{end}}' 2>/dev/null)" || server_parts=""
case "$server_parts" in
	*[Pp]odman*)
		stop "The daemon behind 'docker' is Podman."
		more "The game runs a Docker daemon inside a privileged container (--privileged)."
		more "Podman is not supported. Point docker at Docker Engine or Docker Desktop."
		finish
		;;
esac

if ver_at_least "$server_version" 25 0; then
	ok "Docker daemon: $server_version (context '$DNR_HOST_CTX')"
else
	stop "Docker daemon $server_version is too old. The game needs 25.0 or newer."
	install_help
fi

security="$(dnr_host_docker info --format '{{.SecurityOptions}}' 2>/dev/null)" || security=""
case "$security" in
	*rootless*)
		stop "This Docker daemon runs in rootless mode."
		more "The game runs a Docker daemon inside a privileged container (--privileged)."
		more "Rootless Docker is not supported. Use a normal (rootful) Docker Engine or Docker Desktop."
		;;
	*)
		ok "Docker runs rootful (the yard needs --privileged)"
		;;
esac

# --- 3. Compose and Buildx -----------------------------------------------------------------------
compose_version="$(docker compose version --short 2>/dev/null)" || compose_version=""
if [ -z "$compose_version" ]; then
	stop "The 'docker compose' plugin is missing. The game needs Compose 2.24 or newer."
	if [ "$os" = "Linux" ] && [ "$is_wsl" = "0" ]; then
		more "It is the docker-compose-plugin package on the install page:"
		more "https://docs.docker.com/engine/install/ubuntu/"
	else
		more "It comes with Docker Desktop: update Docker Desktop."
	fi
elif ver_at_least "$compose_version" 2 24; then
	ok "Docker Compose: $compose_version"
else
	stop "Docker Compose $compose_version is too old. The game needs 2.24 or newer."
	more "Update Docker Desktop, or the docker-compose-plugin package on Linux."
fi

buildx_version="$(docker buildx version 2>/dev/null | head -n 1)" || buildx_version=""
if [ -n "$buildx_version" ]; then
	ok "Docker Buildx: $buildx_version"
else
	warn "The 'docker buildx' plugin is missing. The image chapters need it"
	more "(the docker-buildx-plugin package on Linux; it comes with Docker Desktop)."
fi

# --- 4. memory -----------------------------------------------------------------------------------
mem_bytes="$(dnr_host_docker info --format '{{.MemTotal}}' 2>/dev/null)" || mem_bytes=""
case "$mem_bytes" in
	'' | *[!0-9]*)
		warn "Could not read how much memory Docker has."
		;;
	*)
		mem_mb=$((mem_bytes / 1048576))
		# 3.5 GB
		if [ "$mem_mb" -lt 3584 ]; then
			warn "Docker has only $mem_mb MB of memory; the game is comfortable from 3.5 GB."
			if [ "${DNR_LOW:-0}" = "1" ]; then
				more "DNR_LOW=1 is set: the yard is capped at $DNR_YARD_MEMORY."
			else
				more "Start with DNR_LOW=1 ./start to cap the yard at 1250m,"
				more "or give Docker more memory (Docker Desktop: Settings > Resources)."
			fi
		else
			ok "Memory available to Docker: $mem_mb MB (the yard is capped at $DNR_YARD_MEMORY)"
		fi
		;;
esac

# --- 5. disk -------------------------------------------------------------------------------------
# Docker's images live on the laptop's disk in the end, also when Docker runs in a VM whose disk
# file grows. On plain Linux that is Docker's data root when we can see it.
disk_path="$DNR_ROOT"
if [ "$os" = "Linux" ] && [ "$is_wsl" = "0" ]; then
	docker_root="$(dnr_host_docker info --format '{{.DockerRootDir}}' 2>/dev/null)" || docker_root=""
	if [ -n "$docker_root" ] && [ -d "$docker_root" ]; then
		disk_path="$docker_root"
	fi
elif [ "$os" = "Darwin" ]; then
	disk_path="$HOME"
fi
free_kb="$(df -Pk "$disk_path" 2>/dev/null | awk 'NR==2 {print $4}')" || free_kb=""
case "$free_kb" in
	'' | *[!0-9]*)
		warn "Could not read the free disk space at $disk_path."
		;;
	*)
		free_gb=$((free_kb / 1048576))
		if [ "$free_gb" -lt 8 ]; then
			warn "Only $free_gb GB of disk is free at $disk_path; the whole game wants about 8 GB."
			more "The first chapters need far less. Free some space before the later ones."
		else
			ok "Disk: $free_gb GB free at $disk_path"
		fi
		;;
esac

# --- 6. ports ------------------------------------------------------------------------------------
# A port is taken if something accepts a connection on 127.0.0.1. Ports this project's own
# containers already publish are ours: ./start is safe to run twice.
own_ports=" "
own_ids="$(dnr_host_docker ps -q --filter "label=com.docker.compose.project=$DNR_PROJECT" 2>/dev/null)" || own_ids=""
for id in $own_ids; do
	for hp in $(dnr_host_docker port "$id" 2>/dev/null | awk '{print $NF}' | sed 's/.*://'); do
		own_ports="$own_ports$hp "
	done
done

port_listening() {
	# bash opens the connection itself; no nc, lsof or ss needed. The subshell closes it.
	(exec 3<>"/dev/tcp/127.0.0.1/$1") >/dev/null 2>&1
}

taken=""
taken_count=0
ours_count=0
check_port() {
	# check_port <port> <what it is for>
	case "$own_ports" in
		*" $1 "*)
			ours_count=$((ours_count + 1))
			return 0
			;;
	esac
	if port_listening "$1"; then
		taken_count=$((taken_count + 1))
		taken="$taken $1"
		stop "Port $1 ($2) is already in use on this machine."
	fi
}

check_port "$DNR_API_PORT" "the yard's Docker API, DNR_API_PORT"
check_port "$DNR_GAME_PORT" "the game's web page, DNR_GAME_PORT"
p="$DNR_PORT_BASE"
while [ "$p" -le "$DNR_PORT_END" ]; do
	check_port "$p" "one of your 20 published ports, from DNR_PORT_BASE"
	p=$((p + 1))
done

if [ "$taken_count" -gt 0 ]; then
	more "Taken:$taken. Stop what is using them, or pick others, for example:"
	more "DNR_PORT_BASE=8180 ./start   (your 20 ports become 8180-8199)"
elif [ "$ours_count" -gt 0 ]; then
	ok "Ports: $DNR_API_PORT, $DNR_GAME_PORT and $DNR_PORT_BASE-$DNR_PORT_END are free or held by this project's own containers"
else
	ok "Ports free on 127.0.0.1: $DNR_API_PORT (yard API), $DNR_GAME_PORT (game), $DNR_PORT_BASE-$DNR_PORT_END (yours)"
fi

# --- 7. WSL --------------------------------------------------------------------------------------
if [ "$is_wsl" = "1" ]; then
	case "$DNR_ROOT" in
		/mnt/*)
			warn "This repository is on a Windows drive ($DNR_ROOT)."
			more "Mounts from /mnt/ are slow. Clone it inside the Linux home instead:"
			more "cd ~ && git clone <url>  and run ./start from there."
			;;
		*)
			ok "WSL 2, repository inside the Linux filesystem"
			;;
	esac
fi

finish
