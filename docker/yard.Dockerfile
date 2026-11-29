# The yard: a Docker daemon in a container (PLAN section 2). Built by ./start, context docker/yard.
#
# The tag is pinned and so is the digest of its multi-platform index (linux/amd64 and linux/arm64
# are both in it; checked with `docker buildx imagetools inspect docker:29.10.1-dind`). To move to
# a newer Docker: change the tag, run that command, paste the new index digest here.
FROM docker:29.10.1-dind@sha256:fbbc96e0af32cdc190aff92ba97a1281a115351a723afe21af78879cc55126b0

# What later chapters need on "the machine", nothing more:
# bash and curl for the learner, socat for the port forwarder, dnsmasq for the DNS forwarder,
# iproute2 (ip, ss), util-linux (nsenter, lsns, unshare), procps (ps, top, free as on a normal
# Linux box).
RUN apk add --no-cache bash curl socat dnsmasq iproute2 util-linux procps

COPY yard-entrypoint.sh yard-forward.sh yard-dns.sh /usr/local/bin/
# Not COPY --chmod: a checkout on a Windows drive loses the executable bit, and the old builder
# does not know the flag.
RUN chmod 0755 /usr/local/bin/yard-entrypoint.sh /usr/local/bin/yard-forward.sh /usr/local/bin/yard-dns.sh

LABEL com.dockandroll.managed="true"

ENTRYPOINT ["yard-entrypoint.sh"]
CMD []
