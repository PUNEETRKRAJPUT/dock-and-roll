#!/bin/sh
# The yard's DNS forwarder: dnsmasq on one fixed address of the yard, answering containers and
# build steps by asking the resolver the yard itself uses.
#
# Why it exists. The yard sits on a user-defined network, so its own /etc/resolv.conf names
# Docker's embedded resolver at 127.0.0.11. A container cannot reach another namespace's loopback,
# so the daemon in the yard gives containers on its default bridge, and build steps, Google's
# 8.8.8.8 and 8.8.4.4 instead (seen in their /etc/resolv.conf). A college or office network that
# blocks outside DNS then breaks `RUN npm ci` while `docker pull` still works. With this, they ask
# the yard, the yard asks the laptop's Docker, and that asks whatever DNS the laptop uses.
#
# usage: yard-dns.sh <address>      (yard-entrypoint.sh starts it and passes --dns <address> to dockerd)
set -eu

addr="${1:?usage: yard-dns.sh <address>}"

# Like the port forwarder: not the process to lose when the learner fills the yard's memory.
echo -500 > /proc/self/oom_score_adj 2>/dev/null || :

while :; do
	# --conf-file=/dev/null: nothing from the package's own configuration.
	# Upstream servers come from /etc/resolv.conf, which is dnsmasq's default.
	# --bind-interfaces: listen on this address only, not on every address of the yard.
	# --no-hosts: do not answer from the yard's /etc/hosts.
	# --cache-size=0: names of containers on the laptop's network can change address; always ask.
	dnsmasq --keep-in-foreground --conf-file=/dev/null \
		--listen-address="$addr" --bind-interfaces \
		--no-hosts --cache-size=0 --log-facility=- || :
	sleep 1
done
