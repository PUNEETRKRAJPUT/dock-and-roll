#!/bin/sh
# Entrypoint of the yard image. It starts the port forwarder and the DNS forwarder, then hands
# over to the docker:dind entrypoint untouched, so the TLS certificates and the dockerd flags are
# exactly the ones upstream sets up (plus --dns, below).
set -eu

# A link-local address on the yard's loopback device: the same in every yard and after every
# restart, so a container's /etc/resolv.conf never goes stale. Containers reach it through their
# gateway, because the address is local to the yard.
dns_addr="${DNR_DNS_ADDR:-169.254.53.53}"

# Only when this container is going to run the daemon (no arguments, flags, or `dockerd ...`),
# which is the same test the upstream entrypoint uses. `docker run <yard image> sh` gets none of it.
if [ "$#" -eq 0 ] || [ "${1#-}" != "$1" ] || [ "$1" = 'dockerd' ]; then
	# Started before dockerd on purpose: the listeners take their ports while nothing else in the
	# yard can. They stay children of PID 1 (docker-init after the exec chain), which reaps them.
	yard-forward.sh &

	dns_ok=0
	if ip addr add "$dns_addr/32" dev lo 2>/dev/null || ip -o -4 addr show dev lo | grep -q " $dns_addr/"; then
		yard-dns.sh "$dns_addr" &
		i=0
		while [ "$i" -lt 50 ]; do
			if ss -Hlun | grep -q " $dns_addr:53 "; then
				dns_ok=1
				break
			fi
			i=$((i + 1))
			sleep 0.1
		done
	fi
	if [ "$dns_ok" = "1" ]; then
		# The daemon writes this address into the resolv.conf of containers on the default bridge
		# and of build steps, and its embedded resolver on user-defined networks forwards to it.
		if [ "${1:-}" = 'dockerd' ]; then
			shift
			set -- dockerd --dns "$dns_addr" "$@"
		else
			set -- --dns "$dns_addr" "$@"
		fi
		echo "yard-entrypoint: DNS for containers and builds: $dns_addr (dnsmasq, asking the yard's own resolver)"
	else
		# Better Docker's default (8.8.8.8) than an address nobody answers on.
		echo "yard-entrypoint: the DNS forwarder did not start; containers keep Docker's default DNS" >&2
	fi
fi

exec dockerd-entrypoint.sh "$@"
