#!/bin/sh
# The yard's port forwarder.
#
# The laptop reaches the yard only through ports Docker publishes to the yard's eth0. A learner
# container published as `-p 127.0.0.1:8081:80` listens on the yard's loopback, which eth0 traffic
# never reaches. So for each learner port p this listens on 0.0.0.0:(10000+p) and opens a real
# local connection to 127.0.0.1:p. Compose publishes laptop 127.0.0.1:p -> yard (10000+p), and
# both `-p 8080:80` and `-p 127.0.0.1:8081:80` answer on the laptop's localhost.
#
# It has to be a userland connection. For a port published on 127.0.0.1 the daemon in the yard adds
# a raw-table rule that drops packets to 127.0.0.1:p arriving on any interface but lo (seen with
# `iptables -t raw -S` in a 29.10.1 yard), so a DNAT rule would be thrown away.
set -eu

base="${DNR_PORT_BASE:-8080}"
count="${DNR_PORT_COUNT:-20}"
offset=10000

# The yard's memory cap is the learner's to hit. When the kernel picks a victim inside the yard it
# should be a learner container, not a forwarder: a dead listener is a port that silently stops
# answering. The loop below restarts one that dies anyway.
echo -500 > /proc/self/oom_score_adj 2>/dev/null || :

i=0
while [ "$i" -lt "$count" ]; do
	p=$((base + i))
	(
		# One socat per port; it forks a child per connection. max-children bounds what a
		# load test from the laptop can cost the yard; backlog queues the rest.
		# -d0: one line in the yard's log per refused connection, not two.
		while :; do
			socat -d0 \
				"TCP4-LISTEN:$((p + offset)),bind=0.0.0.0,reuseaddr,fork,backlog=511,max-children=128" \
				"TCP4:127.0.0.1:$p" || :
			sleep 1
		done
	) &
	i=$((i + 1))
done

echo "yard-forward: 0.0.0.0:$((base + offset))-$((base + offset + count - 1)) -> 127.0.0.1:$base-$((base + count - 1))"
wait
