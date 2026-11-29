# Docker docs digest

The single source of truth for Docker facts in Dock and Roll. Every statement below was read from the
official page named beside it, **checked on 2026-11-28**, in five research passes over docs.docker.com,
hub.docker.com, github.com/docker and nodejs.org.

How to use it:

- Writing a level, a hint, a teach panel or a check? State a Docker fact only if it is in this file, or you
  have just read it on the official page (then add it here with its URL).
- **If it is not here or in the official docs, write "not verified" in your handoff.** Do not fill the gap
  from memory.
- Section 18 lists what the research could not confirm. Nothing in it is taught as fact until someone
  verifies it. A run against a real daemon counts as verification; record the command and output.
- Commands, YAML, Dockerfile and JSON blocks are verbatim from the pages. Do not tidy them.
- Versions move. Re-read the release notes before writing a chapter that names a version.

Notation: `D` = `https://docs.docker.com`, so `[D/engine/]` means `https://docs.docker.com/engine/`.
"Summary-only" means the researcher saw a model summary of that part of the page, not its text.

---

## 1. Versions and platforms

### Docker Engine
- Newest: **29.10.1**, released 2026-11-24. Current major: 29. API version 1.57 as of 29.10.0. [D/engine/release-notes/]
- Engine 29.0.0 (2025-11-10), changes a learner notices [D/engine/release-notes/]:
  - "containerd image store is now the default for **fresh installs**" (not with `userns-remap`).
  - "The daemon now requires API version `v1.44` or later (Docker v25.0+)." Then 29.3.0 (2026-03-05): "Lower minimum API version from v1.44 to v1.40 (Docker 19.03)."
  - nftables is experimental, enabled with the daemon option `firewall-backend` set to `nftables`; with it Docker does not enable IP forwarding on the host.
  - cgroup v1 is deprecated.
  - "Docker Content Trust was removed from the Docker CLI" (it can be built as a separate plugin).
  - `docker image ls` uses a new default view and hides untagged images without `--all` (section 5).
  - Legacy-link environment variables are no longer set automatically.
  - containerd v2.1.5 changes the container `ulimit -n` default from `1048576` to `1024`.
  - `--kernel-memory` is hidden, `bind-nonrecursive` is removed, `docker commit --pause` is deprecated in favour of `--no-pause`.
  - The `DOCKER-ISOLATION-STAGE-1` and `-2` iptables chains are removed. Loading pre-Docker 1.10 images is removed. Raspbian 32-bit packages are no longer provided.
- Later 29.x [D/engine/release-notes/]: 29.8.0 adds `--umask` on `docker run` and `docker create`. 29.10.0: loopback registries are no longer auto-treated as insecure when `insecure-registries` is explicitly configured; packages added for AlmaLinux, Oracle Linux and Rocky Linux; nftables engines may join a Swarm (experimental). Summary-only: 29.7.0 makes the `image` mount type non-experimental and adds a `default-stop-timeout` daemon option.
- Engine 28 [D/engine/release-notes/28/]: last release 28.5.2 (2025-11-05); 28.0.0 dated 2025-02-19 (summary-only). API v1.48.
  - Direct routed access to container ports not exposed with `-p`/`--publish` is now blocked.
  - Security fixes for remote hosts reaching published ports directly and for neighbours reaching loopback-mapped ports.
  - `dockerd` requires kernel `ipset` support.
  - `--time` on `docker stop` and `docker restart` is renamed `--timeout`.
  - `--api-cors-header`, external graph-driver plugins and `fluentd-async-connect` are removed.
  - Bridge and macvlan interfaces get random MAC addresses. Google DNS is no longer a fallback, except on the default bridge and in build containers. `docker network create --ipv4=false` is added.
  - 28.2.0: "CDI is now enabled by default"; Ubuntu 20.04 packages dropped. 28.3.0 adds AMD GPU support in `--gpus`.

### Docker Compose
- Newest: **v5.8.1**, tagged Latest, released 27 Nov 2026. v5.8.0 was 17 Nov, v5.7.0 was 02 Nov. Current major: 5. [https://github.com/docker/compose/releases]
- "the supported Docker Compose CLI versions are Compose v2 and Compose v5" [D/compose/intro/history/]
- v1: first released 2014, Python, `docker-compose`. v2: announced 2020, Go, `docker compose`, ignores the top-level `version` element. [D/compose/intro/history/]
- "Compose v5, released in 2025, is functionally identical to Compose v2."; its distinction is an official Go SDK. To avoid confusion with the legacy file formats labelled v2 and v3, "the versioning was advanced directly to v5". [D/compose/intro/history/]
- "Compose v1 is no longer maintained, and users should migrate to Compose v2." [D/retired/]
- A hyphenated binary still exists as "Standalone (Legacy)", "only supported for backward compatibility purposes"; the example installs v5.6.0 and is run as `docker-compose up`. [D/compose/install/, D/compose/install/standalone/]
- "The Python version of Compose is available under the `v1` branch." [https://github.com/docker/compose]
- A global flag `--compatibility` exists: "Run compose in backward compatibility mode". [D/reference/cli/docker/compose/]

### Docker Desktop
- Newest: **4.100.1**, released 2026-11-23. 4.100.0 bundles Compose v5.7.1; the last Engine bump listed is v29.9.3, in 4.99.0. [D/desktop/release-notes/]
- Known issue for 4.100.0 and 4.100.1: on update, installs that never set the containerd image store switch to it, and existing containers and images are hidden, not deleted. [D/desktop/release-notes/]
- 4.94.0 changed the default logging driver for new Linux containers to `local`. [D/desktop/release-notes/]
- On macOS and Windows, Desktop runs Linux containers inside a small Linux VM. [D/learn/content/what-is-a-container/]
- Linux: "Docker Desktop for Linux runs a Virtual Machine (VM)." It uses its own `desktop-linux` context, so existing Engine images and containers are not visible in Desktop. [D/desktop/setup/install/linux/]
- Linux requirements [D/desktop/setup/install/linux/]: 64-bit kernel and CPU virtualization support; KVM; QEMU 5.2 or later, or Docker VMM (Beta) from 4.98; systemd; GNOME, KDE or MATE; "At least 4 GB of RAM."; `pass` initialised for sign-in.
- Ubuntu [D/desktop/setup/install/linux/ubuntu/]: x86-64 with Ubuntu 26.04 LTS or 24.04 LTS; GNOME needs the AppIndicator and KStatusNotifierItem extensions; non-GNOME desktops need `sudo apt install gnome-terminal`. Set up Docker's apt repository (section 2), download the DEB linked on the page, then:
  ```console
  $ sudo apt-get update
  $ sudo apt install ./docker-desktop-amd64.deb
  ```
  It installs to `/opt/docker-desktop`; start it with `systemctl --user start docker-desktop`.
- Windows, WSL 2 backend on x86_64 [D/desktop/setup/install/windows-install/]:
  - WSL 2.1.5 or later; check with `wsl --version`, install or update with `wsl --install` / `wsl --update`.
  - Windows 10 64-bit Enterprise, Pro or Education 22H2 (build 19045); Windows 11 64-bit Enterprise, Pro or Education 23H2 (build 22631) or higher.
  - WSL 2 feature turned on, LanmanServer service set to Automatic, 64-bit CPU with SLAT, "8GB system RAM", BIOS/UEFI virtualization enabled.
  - Per-user install (no admin rights) is now the recommended default. Backends: WSL 2, Hyper-V (all-users install only), Docker VMM (Beta).
- Mac [D/desktop/setup/install/mac-install/]: the current and two previous major macOS releases; "At least 4 GB of RAM."; on Apple silicon Rosetta 2 is recommended but "no longer strictly required" (`softwareupdate --install-rosetta`). After 4.88.0 the default install asks for no password, puts CLI tools in `$HOME/.docker/bin`, and does not create the default Docker socket.
- Licence [D/subscription/desktop-license/]: free for "Small businesses (fewer than 250 employees AND less than $10 million in annual revenue)", personal use, education, non-commercial open source projects. Paid subscription required for professional use in larger organizations, government entities, commercial use beyond the free tier limits. Docker Pro, Team and Business include Desktop. The install pages word the threshold as more than 250 employees OR more than $10 million USD in annual revenue. [D/desktop/setup/install/windows-install/]

### Measured on Puneet's Mac (2026-11-28, not from the docs)
- Docker Desktop: client 29.9.3, server 29.9.3, Compose v5.7.1, storage driver `overlayfs`, 8 CPUs, 7.7 GiB assigned to Docker, host RAM 16 GB.
- These ran successfully there: `docker ps --format`, `docker version --format`, `docker compose version`, `docker info --format`, `docker system df`, `docker buildx imagetools inspect <image>`.
- Registry tag check with `docker buildx imagetools inspect`, all resolved: `node:24-alpine`, `node:24-slim`, `postgres:18`, `nginx:stable-alpine`, `nginx:alpine`, `alpine:3.24`, `ubuntu:24.04`, `redis`.

---

## 2. Install and post-install

Ubuntu [D/engine/install/ubuntu/]. Supported (64-bit): Ubuntu Stonking 26.10, Resolute 26.04 (LTS), Noble 24.04 (LTS), Jammy 22.04 (LTS).

Uninstall conflicting packages:
```console
$ sudo apt remove $(dpkg --get-selections docker.io docker-compose docker-compose-v2 docker-doc docker-buildx podman-docker containerd runc | cut -f1)
```
Repository setup:
```bash
# Add Docker's official GPG key:
sudo apt update
sudo apt install ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

# Add the repository to Apt sources:
sudo tee /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

sudo apt update
```
Install, then verify:
```console
$ sudo apt install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
$ sudo docker run hello-world
```
- A note adds `sudo systemctl status docker`, and `sudo systemctl start docker` if it is not running.
- `apt-transport-https` and `software-properties-common` appear nowhere on the page (read in full).
- Firewall prerequisite: Docker is "only compatible with `iptables-nft` and `iptables-legacy`"; rules created with `nft` are not supported.

Post-install [D/engine/install/linux-postinstall/]:
```console
$ sudo groupadd docker
$ sudo usermod -aG docker $USER
$ newgrp docker
$ docker run hello-world
```
- Step 3 is to log out and back in; `newgrp docker` is the given alternative for activating the group change.
- Warning: "The `docker` group grants root-level privileges to the user." It points to the "Docker Daemon Attack Surface" page.
- Alternative section "Access the `docker` group on demand": keep the user out of the group, set a group password with `sudo gpasswd docker`, then `newgrp docker`.
- Boot: "On Debian and Ubuntu, the Docker service starts on boot by default." For other distros:
```console
$ sudo systemctl enable docker.service
$ sudo systemctl enable containerd.service
```

---

## 3. Architecture

There is no single architecture page today (section 18). These are the statements that exist:

- "Docker Engine acts as a client-server application" with the daemon `dockerd`, APIs, and the CLI client `docker`. "The daemon creates and manages Docker objects, such as images, containers, networks, and volumes." [D/engine/]
- "`dockerd` is the persistent process that manages containers." "By default, the Docker daemon automatically starts `containerd`." [D/reference/cli/dockerd/]
- "Docker Engine uses containerd for managing the container lifecycle" (creating, starting, stopping). "By default, containerd uses runc as its container runtime." [D/engine/daemon/alternative-runtimes/]
- containerd is "used under the hood by Docker Engine for creating, starting, and stopping containers." [D/desktop/features/containerd/]
- Registry: "a service that stores images so anyone with access can pull them"; Docker Hub (`docker.io`) is the default. [D/learn/content/what-is-a-container/]
- The daemon requires root unless you opt in to Rootless mode. Its API uses a Unix socket guarded by Unix permission checks. [D/engine/security/]

---

## 4. Containers: run, stop, kill, exit codes, restart, limits, logging

### run [D/reference/cli/docker/container/run/]
- `--rm` removes the container and its anonymous volumes on exit; it is "similar to running `docker rm -v my-container`". With `-d`, removal happens when the container or the daemon exits, whichever comes first. `--restart` with `--rm` is an error.
- `--init` runs an init as PID 1 that forwards signals and reaps zombies; the default is `docker-init`, backed by tini.
- `--pull` takes `missing` (default), `never` or `always`.
- The container filesystem persists after exit by default, and `docker start` restarts a stopped container with its changes intact.
- An administrator can create a Unix group called `docker` to avoid `sudo`. [D/engine/containers/run/]

### stop and kill
- stop: "The main process inside the container will receive `SIGTERM`, and after a grace period, `SIGKILL`." [D/reference/cli/docker/container/stop/]
- `-s`, `--signal`: "Signal to send to the container". Default comes from the image's `STOPSIGNAL` or `--stop-signal`; "If no signal is configured for the container, `SIGTERM` is used as default." [same]
- `-t`, `--timeout`: "Seconds to wait before killing the container"; `-1` waits indefinitely. Default is `--stop-timeout` if set, otherwise "10 seconds for Linux containers, and 30 seconds for Windows containers". [same]
- kill: "The main process inside the container is sent `SIGKILL` signal (default)", or the one given with `--signal`. [D/reference/cli/docker/container/kill/]

### Exit codes [D/engine/containers/run/, "Exit status"]
- `125`: the error is with the Docker daemon itself. `126`: the contained command cannot be invoked. `127`: the contained command cannot be found.
- "Any exit code other than `125`, `126`, and `127` represent the exit code of the provided container command."
- Codes above 128, 137 and OOMKilled are NOT documented on the pages read (section 18).

### Restart policies [D/engine/containers/start-containers-automatically/]
- `no`: the default. `on-failure[:max-retries]`: restarts on a non-zero exit; not restarted when the daemon restarts. `always`: restarts whenever the container stops. `unless-stopped`: like `always`, but a stopped container stays stopped even after a daemon restart.
```console
$ docker run -d --name redis --restart unless-stopped redis
$ docker update --restart unless-stopped redis
```
- A policy takes effect only after the container has been up at least 10 seconds. A manually stopped container ignores its policy until the daemon restarts or it is manually restarted. Policies apply to containers, not Swarm services.
- Restart delay doubles from 100 ms up to 1 minute. [D/reference/cli/docker/container/run/]
- Docker recommends restart policies. systemd or supervisor are possible, but "Don't combine Docker restart policies with host-level process managers". Process managers inside containers are not recommended.

### Resource constraints [D/engine/containers/resource_constraints/]
- By default a container has no limits.
- `--memory` is a hard limit, and by default on an OOM error "the kernel kills processes in a container". If `--memory-swap` is unset, the container may also use swap equal to `--memory`.
- Memory flags: `-m`/`--memory` (minimum `6m`), `--memory-swap`, `--memory-swappiness`, `--memory-reservation` (soft limit), `--oom-kill-disable`.
- CPU flags: `--cpus`, `--cpu-period`, `--cpu-quota`, `--cpuset-cpus`, `--cpu-shares` (default 1024, soft).
```console
$ docker run -it --cpus=".5" ubuntu /bin/bash
```
- OOM warning: on host memory exhaustion the kernel kills processes, possibly Docker itself. Do not set `--oom-score-adj` to an extreme negative value; only use `--oom-kill-disable` together with `-m`.

### Logging [D/engine/logging/configure/]
- Default driver is `json-file`, and "By default, no log-rotation is performed."
- Recommended driver is `local`, which rotates by default and uses a more efficient format.
```json
{
  "log-driver": "local"
}
```
```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3",
    "labels": "production_status",
    "env": "os,customer"
  }
}
```
- `log-opts` values must be strings, and changes affect only newly created containers.

### docker debug [D/reference/cli/docker/debug/]
- Gives a shell into any container or image, even one with no shell, as an alternative to `docker exec`. Brings its own toolbox (`vim`, `nano`, `htop`, `curl`), has an `install` builtin for Nix packages, never modifies the image. Plan or Desktop requirement: section 18.

---

## 5. Images, tags, registries, Docker Hub

- `docker image ls` (Engine 29.0.0): "`docker image ls` now uses the new view (like `--tree` but collapsed) by default."; it "no longer shows untagged images by default if no `--all` flag is provided"; `VirtualSize` removed from JSON and format output. 29.0.1 and 29.0.4: names are no longer truncated, `NO_COLOR` honoured. [D/engine/release-notes/]
- The `docker image ls` reference page does not mention the change; its examples still show the classic `REPOSITORY TAG IMAGE ID CREATED SIZE` table and list `--tree` as "API 1.47+ experimental (CLI)". [D/reference/cli/docker/image/ls/]
- containerd image store [D/engine/storage/containerd/, D/desktop/features/containerd/]:
  - containerd uses snapshotters instead of classic storage drivers such as overlay2.
  - "The containerd image store is the default storage backend for Docker Engine 29.0 and later on fresh installations." Upgraded daemons stay on overlay2 until enabled via `"features": {"containerd-snapshotter": true}` in `/etc/docker/daemon.json` plus `sudo systemctl restart docker`. Not available with `userns-remap`.
  - "Docker Desktop uses containerd as its image store by default." Toggle: Settings > General > "Use containerd for pulling and storing images".
  - Effects: multi-platform images can be built and stored locally; images with attestations work; Wasm containers and alternative snapshotters supported; more disk is used (compressed and uncompressed layers are kept); switching stores hides the other store's images and containers (they stay on disk). Check with `docker info -f '{{ .DriverStatus }}'`. "For most users, switching to the containerd image store is transparent."
- Tags and digests [D/build/building/best-practices/]: "Image tags are mutable, meaning a publisher can update a tag to point to a new image." "To fully secure your supply chain integrity, you can pin the image version to a specific digest." Downside: manual digest upkeep, and "you're opting out of automated security fixes". Remedies: Dependabot with `package-ecosystem: "docker"`, Scout's "No outdated base images" policy, `docker scout recommendations`.
```dockerfile
# syntax=docker/dockerfile:1
FROM alpine:3.21@sha256:a8560b36e8b8210634f77d9f7f9efd7ffa463e380b75e2e74aff4511df3ef88c
```
- Pruning [D/reference/cli/docker/system/prune/]. Default:
```
WARNING! This will remove:
        - all stopped containers
        - all networks not used by at least one container
        - all dangling images
        - unused build cache
```
  `-a` is "Remove all unused images not just dangling ones"; `--volumes` is "Prune anonymous volumes". With `-a --volumes`:
```
WARNING! This will remove:
        - all stopped containers
        - all networks not used by at least one container
        - all anonymous volumes not used by at least one container
        - all images without at least one container associated to them
        - all build cache
```
  "Build cache is always eligible for pruning with this command", including `RUN --mount=type=cache` mounts. Volumes are not removed by default and `--volumes` covers anonymous volumes only.
- Docker Hub pull limits per 6 hours [D/docker-hub/usage/]: unauthenticated 100 per IPv4 address or IPv6 /64 subnet; Personal (authenticated) 200; Pro, Team, Business unlimited, subject to fair use.
- Personal access tokens [D/security/access-tokens/personal-access-tokens/, D/security/access-tokens/]: Docker Home (app.docker.com) > avatar > Account settings > Personal access tokens > Generate new token. Options: a description, an optional expiry (default None), permissions (default "Repo Public Read-only"). The token is shown once. A PAT is required for CLI sign-in when 2FA or SSO is enforced.
```console
$ docker login --username <YOUR_USERNAME>
Password: [paste your PAT here]
```
```console
$ cat ~/my_password.txt | docker login --username foo --password-stdin
```
- For Docker Hub, `docker login` "uses a device code flow by default, unless the `--username` flag is specified". It prints a one-time code and the URL `https://login.docker.com/activate`. [D/reference/cli/docker/login/]
- Hub Automated Builds are to be removed April 1, 2027. [D/retired/]

---

## 6. Dockerfile reference facts

All from [D/reference/dockerfile/] unless marked.

- Instructions (18): ADD, ARG, CMD, COPY, ENTRYPOINT, ENV, EXPOSE, FROM, HEALTHCHECK, LABEL, MAINTAINER (deprecated), ONBUILD, RUN, SHELL, STOPSIGNAL, USER, VOLUME, WORKDIR.
- Parser directives: `syntax`, `escape`, `check` (since Dockerfile 1.8.0).
- `# syntax=docker/dockerfile:1` declares the frontend version. Without it BuildKit uses its bundled frontend. With it BuildKit fetches the newest stable Dockerfile syntax before building, with no Engine or BuildKit upgrade needed. The highest version the page cites is 1.27 (`RUN --device`).
- EXPOSE "informs Docker that the container listens on the specified network ports at runtime". It "doesn't actually publish the port"; it is "a type of documentation between the person who builds the image and the person who runs the container". TCP is the default. Publish with `docker run -p`, or `-P` for all exposed ports.
- Exec form: a JSON array with double quotes and no shell, so `$VAR` is not expanded. Shell form: a plain string run by the default shell (`["/bin/sh", "-c"]` on Linux, `["cmd", "/S", "/C"]` on Windows; change with `SHELL`).
- Signals: exec-form ENTRYPOINT is "the preferred form". Shell-form ENTRYPOINT ignores CMD and `docker run` arguments and runs under `/bin/sh -c`, "which does not pass signals". The app is not PID 1 and gets no SIGTERM from `docker stop`; the page's example ends in SIGKILL after about 10 s. Shown workaround: `ENTRYPOINT exec top -b`.
- When CMD supplies default arguments to ENTRYPOINT, both should be exec form. Only the last CMD, ENTRYPOINT or HEALTHCHECK takes effect.
- A `#` anywhere but the start of a line is treated as an argument, not a comment. Comments go on their own lines.
- HEALTHCHECK: `HEALTHCHECK [OPTIONS] CMD command` or `HEALTHCHECK NONE`. Exit 0 healthy, 1 unhealthy, 2 reserved. Defaults: `--interval` 30s, `--timeout` 30s, `--start-period` 0s, `--start-interval` 5s (needs Engine 25.0+), `--retries` 3.
```dockerfile
HEALTHCHECK --interval=5m --timeout=3s \
  CMD curl -f http://localhost/ || exit 1
```
- COPY flags (minimum Dockerfile version): `--from`, `--chmod` (1.2; symbolic modes since 1.14), `--chown`, `--link` (1.4), `--parents` (1.20), `--exclude` (1.19).
- ADD flags: `--keep-git-dir` (1.1), `--checksum` (1.6), `--chmod` (1.2), `--chown`, `--link` (1.4), `--unpack` (1.17), `--exclude` (1.19).
- RUN flags: `--mount` (1.2), `--network` (1.3), `--security` (1.20), `--device` (1.27; BuildKit 0.20.0+). Mount types: `bind` (default, read-only), `cache`, `tmpfs`, `secret` (`env=` since 1.10.0), `ssh`.
- `--link` is recommended whenever you don't depend on symlink-following in the destination. With `--link`, `--chown` must use numeric IDs.
- Labs-only (`docker/dockerfile:1-labs`): `FROM --reset`, `LABEL --unset`, `ENV --unset`, `VOLUME --unset`.
- Here-documents work with RUN and COPY.
```dockerfile
COPY --link /foo /bar
COPY --parents ./x/a.txt ./y/a.txt /parents/
COPY --exclude=*.txt --exclude=*.md hom* /mydir/
COPY --chmod=755 app.sh /app/
ADD --checksum=sha256:24454f830cdb571e2c4ad15481119c43b3cafd48dd869a9b2945d1036d1dc68d https://mirrors.edge.kernel.org/pub/linux/kernel/Historic/linux-0.01.tar.gz /
ADD --unpack=true https://example.com/archive.tar.gz /download
```
```dockerfile
RUN <<EOF
apt-get update
apt-get install -y curl
EOF
```
```dockerfile
COPY <<EOF greeting.txt
hello world
EOF
```
- Deprecated syntax [D/engine/deprecated/]: `MAINTAINER` since v1.13 (use `LABEL`); `ENV name value` since v20.10 (use `ENV name=value`).

---

## 7. Build

### BuildKit, checks, init
- "BuildKit is the default builder for Docker Desktop and Docker Engine users." "If you're building Windows containers, the legacy builder is used instead." BuildKit's Windows-container support is experimental (since 0.13). [D/build/buildkit/]
- Legacy builder for Linux images, and the legacy builder fallback: deprecated since v23.0, removal not set. [D/engine/deprecated/]
- Build checks [D/build/checks/, D/reference/build-checks/]: introduced in Dockerfile 1.8; needs Buildx 0.15.0 or later. `docker build --check .`: "this command only runs the checks and reports any issues it finds", without building; violations give a non-zero exit. A normal `docker build` also runs checks and prints warnings (exit 0 unless `# check=error=true`). Rules include `JSONArgsRecommended`, `StageNameCasing`, `FromAsCasing`, `SecretsUsedInArgOrEnv`, `WorkdirRelativePath`.
- `docker init` generates `.dockerignore`, `Dockerfile`, `compose.yaml` and `README.Docker.md`. Templates: ASP.NET Core, Go, Java, Node, PHP with Apache, Python, Rust, Other. The page says only "Docker Desktop provides the `docker init` CLI command". [D/reference/cli/docker/init/]

### Best practices [D/build/building/best-practices/]
Headings in page order: Use multi-stage builds (Create reusable stages); Choose the right base image (trusted source: Docker Official Images, Verified Publisher, Docker-Sponsored Open Source; minimal; a slimmer image for production than for build); Rebuild your images often (`--pull` refreshes the base, `--no-cache` re-runs the steps); Exclude with .dockerignore; Create ephemeral containers (stateless, replaceable); Don't install unnecessary packages; Decouple applications (one concern per container); Sort multi-line arguments; Leverage build cache; Pin base image versions; Build and test your images in CI. Per-instruction advice: FROM (current official images; Alpine recommended), LABEL, RUN (apt-get; pipes with `set -o pipefail &&`), CMD (exec form), EXPOSE (the traditional port), ENV, ADD or COPY (COPY for stage-to-stage; a bind mount for temporary files; ADD for remote artifacts with checksum), ENTRYPOINT (main command, CMD as default flags; `exec` in wrapper scripts), VOLUME, USER (non-root; consider an explicit UID/GID; avoid `sudo`, use gosu), WORKDIR (absolute paths), ONBUILD.
```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends \
    package-bar \
    package-baz \
    package-foo=1.3.* \
    && rm -rf /var/lib/apt/lists/*
```
(Assembled from the page's examples: update and install in one RUN, a version pin, list cleanup.)
```dockerfile
RUN groupadd -r postgres && useradd --no-log-init -r -g postgres postgres
```
```console
$ docker build --pull --no-cache -t my-image:my-tag .
```

### Cache
- Invalidation [D/build/cache/invalidation/]: the base image is checked first; then each instruction must match a cached layer exactly. For ADD, COPY and `RUN --mount=type=bind`, a checksum of file metadata decides; `mtime` is ignored. For other instructions only the command string is compared. Once a layer is invalidated, everything after it is rebuilt. RUN is never refreshed automatically: use `--no-cache`, `--no-cache-filter <stage>` or `docker builder prune`. Secret values are not part of the cache; build args are.
- Ordering [D/build/cache/optimize/]: rarely-changing and expensive steps first, frequently-changing steps last. Copy dependency manifests, install, then copy source. The page's example (its trailing comments are illustrative only; see the `#` rule in section 6):
```dockerfile
# syntax=docker/dockerfile:1
FROM node
WORKDIR /app
COPY package.json yarn.lock .    # Copy package management files
RUN npm install                  # Install dependencies
COPY . .                         # Copy over project files
RUN npm build                    # Run build
```
- Cache mount [D/build/cache/optimize/]:
```dockerfile
FROM node:latest
WORKDIR /app
RUN --mount=type=cache,target=/root/.npm npm install
```
- Cache mounts stay in the builder's local storage. They are not exported by `--cache-to` or restored by `--cache-from`. [D/reference/dockerfile/]
- External backends [D/build/cache/backends/]: `inline`, `registry`, `local`, `gha` (beta), `s3` (experimental), `azblob` (experimental). The default `docker` driver supports only `inline`, `local`, `registry` and `gha`, and only with the containerd image store. `mode=min` is the default; `mode=max` also caches intermediate layers.
```console
$ docker buildx build --push -t <registry>/<image> \
  --cache-to type=registry,ref=<registry>/<cache-image>,mode=max \
  --cache-from type=registry,ref=<registry>/<cache-image> .
```

### Multi-stage [D/build/building/multi-stage/]
```dockerfile
# syntax=docker/dockerfile:1
FROM golang:1.26 AS build
WORKDIR /src
COPY <<EOF /src/main.go
package main

import "fmt"

func main() {
  fmt.Println("hello, world")
}
EOF
RUN go build -o /bin/hello ./main.go

FROM scratch
COPY --from=build /bin/hello /bin/hello
CMD ["/bin/hello"]
```
```console
$ docker build --target build -t hello .
```
```dockerfile
COPY --from=nginx:latest /etc/nginx/nginx.conf /nginx.conf
```
- Unnamed stages are numbered from 0 (`COPY --from=0`). BuildKit builds only the stages the target depends on; the legacy builder builds every stage before it.

### Secrets [D/build/building/secrets/]
```console
$ docker build --secret id=aws,src=$HOME/.aws/credentials .
$ docker build --secret id=API_TOKEN .
$ docker buildx build --ssh default .
```
```dockerfile
RUN --mount=type=secret,id=aws \
    AWS_SHARED_CREDENTIALS_FILE=/run/secrets/aws \
    aws s3 cp ...
```
- Default mount path is `/run/secrets/<id>`. `target=` changes the path; `env=` exposes the secret as a variable.
- Build args and environment variables are "inappropriate for passing secrets to your build, because they persist in the final image". Build args also show up in `docker history` and in `max`-mode provenance. [D/reference/dockerfile/]

### Context and .dockerignore [D/build/concepts/context/]
- "The build context is the set of files that your build can access." It can be a local directory, a remote Git repo, tarball or plain-text file URL, or stdin.
- `.dockerignore` lives at the context root. A `<Dockerfile-name>.dockerignore` next to the Dockerfile takes precedence. Syntax: newline-separated patterns using Go `filepath.Match`; `**` matches any number of directories; `#` in column 1 is a comment; `!` negates; the last matching line wins; leading and trailing slashes are ignored.
```text
*.md
!README.md
```
- Remote contexts: Git is shallow-cloned, with submodules; `.git` is dropped unless `BUILDKIT_CONTEXT_KEEP_GIT_DIR=1`; URL queries are recommended over fragments; private repos use `--ssh` or `--secret id=GIT_AUTH_TOKEN`; extra contexts with `--build-context name=source`.
```console
$ docker build https://github.com/user/myrepo.git#container:docker
$ docker buildx build 'https://github.com/user/myrepo.git?branch=container&subdir=docker'
```

### Multi-platform [D/build/building/multi-platform/]
- Strategies: (1) QEMU emulation, (2) a builder with multiple native nodes, (3) cross-compilation with multi-stage builds.
- Prerequisite: the containerd image store (default in Docker Desktop and Engine 29.0+). Otherwise enable it or use a `docker-container` driver builder.
```console
$ docker buildx build --platform linux/amd64,linux/arm64 .
```

### Attestations [D/build/metadata/attestations/]
- SBOM: a list of the software artifacts an image contains or that were used to build it. Provenance: how the image was built. "Provenance attestations with the `mode=min` level are added to images by default." The `docker` driver needs the containerd image store for attestations.
```bash
docker buildx build --sbom=true .
docker buildx build --provenance=mode=max .
docker buildx build --provenance=false .
```

### Bake [D/build/bake/]
Bake is a Buildx feature: build configuration declared in a file (HCL, JSON, or a Compose file) instead of long CLI invocations; several targets build concurrently from `docker buildx bake`.
```hcl
group "default" {
  targets = ["frontend", "backend"]
}

target "frontend" {
  context = "./frontend"
  dockerfile = "frontend.Dockerfile"
  args = {
    NODE_VERSION = "22"
  }
  tags = ["myapp/frontend:latest"]
}

target "backend" {
  context = "./backend"
  dockerfile = "backend.Dockerfile"
  args = {
    GO_VERSION = "1.26"
  }
  tags = ["myapp/backend:latest"]
}
```

---

## 8. Storage

- Mount types today: volume mounts, bind mounts, tmpfs mounts, image mounts (read-only, need the containerd image store), named pipes. [D/engine/storage/]
- "Data written to the container layer doesn't persist when the container is destroyed." [D/engine/storage/] Stop and restart keep it (section 4, run).
- `--mount` versus `-v`: "In general, `--mount` is preferred." `--mount` is required for volume driver options, `volume-subpath`, and Swarm services. [D/engine/storage/volumes/] "Even though there is no plan to deprecate `--volume`, usage of `--mount` is recommended." [D/reference/cli/docker/container/run/]
- Volumes [D/engine/storage/volumes/]:
  - Anonymous volumes get a random unique name and are not reused across containers. Like named volumes they persist after container removal, unless the container was created with `--rm`.
  - An empty volume mounted over existing container files gets those files copied in (disable with `volume-nocopy`); a non-empty volume obscures them.
  - Volumes are never removed automatically. `--rm` removes only the anonymous volumes; in the example below `/foo` is removed and `awesome` kept. `docker volume prune` removes "all unused volumes".
  ```console
  $ docker run --rm -v /foo -v awesome:/bar busybox top
  ```
- Bind mounts [D/engine/storage/bind-mounts/]:
  - They have write access to host files by default (use `readonly`/`ro`). They are created on the daemon host, not the client. Containers using them are strongly tied to the host's directory layout.
  - Docker Desktop: the daemon runs in a Linux VM, and Desktop transparently shares native host paths. "Mount propagation doesn't work with Docker Desktop."
  - `-v` auto-creates a missing host path, always as a directory. `--mount` errors unless `bind-create-src` is set. SELinux `z`/`Z` labels are only available with `-v`.
  - Mounting over a non-empty directory obscures the existing contents (unlike an empty volume); the page's example mounts `/tmp` over `/usr` and the container fails to start.
- tmpfs [D/engine/storage/tmpfs/]:
  ```console
  $ docker run --mount type=tmpfs,dst=<mount-path>
  $ docker run --tmpfs <mount-path>
  $ docker run --tmpfs /data:noexec,size=1024,mode=1777
  $ docker run --mount type=tmpfs,dst=/app,tmpfs-size=21474836480,tmpfs-mode=1770
  ```
  - `tmpfs-size` is in bytes and defaults to a maximum of 50% of host RAM; `tmpfs-mode` defaults to `1777`.
  - Limits: Linux only; cannot be shared between containers; removed when the container stops; usage counts against the container's `--memory` limit and a large `size=` does not raise that limit; data may be written to swap; permissions may reset after a restart; `--tmpfs` cannot be used with Swarm services.

---

## 9. Networking and firewalls

- Built-in Linux drivers [D/engine/network/, D/engine/network/drivers/]: `bridge` (the default), `host` (removes network isolation between container and host), `none` (completely isolates the container from the host and other containers), `overlay` (connects multiple Docker daemons; Swarm), `ipvlan` (external VLANs, full control of IPv4/IPv6 addressing), `macvlan` (containers appear as devices on the host's network with their own MAC address). Third-party network plugins are supported.
- "Differences between user-defined bridges and the default bridge", the page's headings [D/engine/network/drivers/bridge/]:
  1. "User-defined bridges provide automatic DNS resolution between containers"
  2. "User-defined bridges provide better isolation"
  3. "Containers can be attached and detached from user-defined networks on the fly"
  4. "Each user-defined network creates a configurable bridge"
  5. "Linked containers on the default bridge network share environment variables"
- On the default bridge, containers reach each other by IP but not by name, unless the legacy `--link` is used. The page's example gives `ping: bad address 'alpine2'`. The default bridge is "a legacy detail of Docker" and not recommended for production. [same]
- host [D/engine/network/drivers/host/]: the container shares the host's network namespace and gets no IP of its own. `-p`/`-P` are ignored with `WARNING: Published ports are discarded when using host network mode`. Supported on Docker Engine on Linux, and on Docker Desktop 4.34 and later as an opt-in (sign in, then Settings > Resources > Network > "Enable host networking"). Desktop limits: layer 4 (TCP/UDP) only, containers cannot bind to host IP addresses, does not work with Enhanced Container Isolation, Linux containers only.
- none: "Within the container, only the loopback device is created." No IPv6 loopback address is configured. [D/engine/network/drivers/none/]
- Port publishing [D/engine/network/port-publishing/]:
  - Forms: `-p 8080:80`, `-p 192.168.1.100:8080:80`, `-p 8080:80/udp`, `-p 8080:80/tcp -p 8080:80/udp`.
  - With no host address, a published port binds to all host addresses (`0.0.0.0` and `[::]`).
  - "Publishing container ports is insecure by default." Published ports are reachable from the outside world; include a localhost address to restrict them.
  ```console
  $ docker run -p 127.0.0.1:8080:80 -p '[::1]:8080:80' nginx
  ```
  - In releases before 28.0.0, hosts on the same L2 segment could reach ports published to localhost.
  - Change the default bind address on a user-defined bridge; for the default bridge set `"ip": "127.0.0.1"` in `daemon.json`:
  ```console
  $ docker network create mybridge \
    -o "com.docker.network.bridge.host_binding_ipv4=127.0.0.1"
  ```
- ufw: Docker and ufw are described as incompatible. Published-port traffic is diverted in the `nat` table before the `INPUT`/`OUTPUT` chains ufw uses, so ufw rules are effectively ignored. [D/engine/network/packet-filtering-firewalls/]
- nftables: default backend is iptables; nftables is selected with the `firewall-backend` daemon option. "Support for nftables introduced in Docker 29.0.0 is experimental". That page says it cannot be enabled in Swarm mode, has no `DOCKER-USER` chain, and Docker does not enable IP forwarding itself under it. [D/engine/network/packet-filtering-firewalls/, D/engine/network/firewall-nftables/] (The 29.10.0 release note says nftables engines may join a Swarm, experimental; the two pages disagree, so test before teaching.)
- `--link` on the default bridge is deprecated; Docker 29.6 added a warning; still supported on non-default networks. Legacy-links variables can be restored with `DOCKER_KEEP_DEPRECATED_LEGACY_LINKS_ENV_VARS=1`. [D/engine/deprecated/]

---

## 10. Compose

### File
- "Version top-level element (obsolete)". "It is only informative and you'll receive a warning message that it is obsolete if used." "Compose always uses the most recent schema to validate the Compose file, regardless of the `version` field." Kept in the Compose Specification for backward compatibility. [D/reference/compose-file/version-and-name/]
- "The default path for a Compose file is `compose.yaml` (preferred) or `compose.yml`". `docker-compose.yaml` and `docker-compose.yml` are supported for backward compatibility. "If both files exist, Compose prefers the canonical `compose.yaml`." [D/compose/intro/compose-application-model/]
- Without `-f`, Compose searches the working directory and its parents for `compose.yaml` or `docker-compose.yaml`. [D/reference/cli/docker/compose/] It also reads an optional `compose.override.yaml` at the same level and merges it. [D/compose/how-tos/multiple-compose-files/merge/]
- The services reference is split: `depends_on` and `healthcheck` are in `workload-spec/`; `mem_limit`, `cpus`, `environment`, `env_file`, `secrets` are in `container-spec/`.

### depends_on and healthcheck [D/reference/compose-file/workload-spec/, D/compose/how-tos/startup-order/]
- Short syntax starts dependencies first but does not wait for "healthy".
```yml
    depends_on:
      - db
      - redis
```
- Long syntax: `condition` is `service_started` (same as short syntax), `service_healthy` (dependency must be healthy per its `healthcheck`) or `service_completed_successfully` (dependency must run to successful completion). `restart: true`: Compose restarts this service after it updates the dependency (explicit Compose operations only, not runtime restarts; since 2.17.0). `required: false`: Compose only warns if the dependency isn't started or available (default `true`; since 2.20.0). A service can't depend on a job.
- "On startup, Compose does not wait until a container is "ready", only until it's running."
```yaml
services:
  web:
    build: .
    depends_on:
      db:
        condition: service_healthy
        restart: true
      redis:
        condition: service_started
  redis:
    image: redis
  db:
    image: postgres:18
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 10s
      retries: 5
      start_period: 30s
      timeout: 10s
```
```yml
healthcheck:
  test: ["CMD", "curl", "-f", "http://localhost"]
  interval: 1m30s
  timeout: 10s
  retries: 3
  start_period: 40s
  start_interval: 5s
```
- `interval`, `timeout`, `start_period`, `start_interval` are durations ("Introduced in Docker Compose version 2.20.2" follows that sentence). `test` is a string (equivalent to `CMD-SHELL`) or a list whose first item is `NONE`, `CMD` or `CMD-SHELL`. `disable: true` or `NONE` turns off the image's healthcheck. Defaults are the same as the Dockerfile `HEALTHCHECK` instruction.

### Compose Watch [D/compose/how-tos/file-watch/]
- Each `develop.watch` rule needs `path` and `action`. Optional: `target`, `ignore` (relative to `path`), `initial_sync`.
- Actions: `sync` copies host changes into the container (hot reload); `rebuild` builds a new image with BuildKit and replaces the container, same as `docker compose up --build <svc>`; `sync+restart` syncs, then restarts the container (config files such as `nginx.conf`).
- Start with `docker compose up --watch`, or `docker compose watch` to keep app logs separate from build and sync events. `docker compose watch --prune=false` keeps the dangling images left by rebuilds.
- Watch only works for services with `build`, not `image`-only ones. The image needs `stat`, `mkdir` and `rmdir`, and the container `USER` must be able to write to the target. Glob patterns are not supported; `.dockerignore` rules apply.
- "Watch mode does not replace this functionality but exists as a companion specifically suited to developing in containers." "`sync` rules can be used in place of bind mounts for many development use cases." Watch allows finer control, such as ignoring `node_modules/`.
```yaml
services:
  web:
    build: .
    command: npm start
    develop:
      watch:
        - action: sync
          path: ./web
          target: /src/web
          initial_sync: true
          ignore:
            - node_modules/
        - action: rebuild
          path: package.json
```

### Environment variables
- `environment`: map (`DEBUG: "true"`) or list (`- DEBUG=true`). A bare key (`- DEBUG`) passes the value through from the shell with no warning if unset. [D/compose/how-tos/environment-variables/set-environment-variables/]
- `env_file`: `env_file: "webapp.env"`, a list, or mappings with `path`, `required` (default `true`, since 2.24.0) and `format: raw` (since 2.30.0). Paths are relative to `compose.yaml`; later files override earlier ones. [same]
- `docker compose run -e`: [same]
  ```console
  $ docker compose run -e DEBUG=1 web python console.py
  ```
- `.env` in the project directory supplies `${VAR}` values for the Compose file ("made available for interpolation"). On its own it does not put a variable in the container; that needs `environment` or `env_file`. [D/compose/how-tos/environment-variables/variable-interpolation/, D/compose/how-tos/environment-variables/envvars-precedence/]
- `--env-file` replaces the default `.env`; path relative to the current working directory; repeatable, later files win. [D/compose/how-tos/environment-variables/variable-interpolation/]
  ```console
  $ docker compose --env-file ./config/.env.dev up
  ```
- Interpolation precedence: shell, then `--env-file`, then `.env` in the project directory. Project directory is `--project-directory`, else the directory of the first `-f` file, else `PWD`. [same]
- Container precedence, highest to lowest [D/compose/how-tos/environment-variables/envvars-precedence/]: (1) `docker compose run -e`; (2) `environment` or `env_file` with the value interpolated from the shell or an env file; (3) `environment` alone; (4) `env_file`; (5) image `ENV`.
- "Be cautious about including sensitive data in environment variables." [D/compose/how-tos/environment-variables/best-practices/] "Don't use environment variables to pass sensitive information, such as passwords, in to your containers." [D/compose/how-tos/environment-variables/set-environment-variables/]

### Secrets [D/compose/how-tos/use-secrets/]
- "Secrets are mounted as a file in `/run/secrets/<secret_name>` inside the container." Two steps: define under top-level `secrets` (`file:` or `environment:`), then grant per service with `secrets:`. Linux containers only.
- Official images such as postgres and mysql read `_FILE` variables, e.g. `MYSQL_PASSWORD_FILE: /run/secrets/db_password`. Build secrets use `build.secrets` plus `environment: NPM_TOKEN` at top level.
```yaml
services:
  myapp:
    image: myapp:latest
    secrets:
      - my_secret
secrets:
  my_secret:
    file: ./my_secret.txt
```
- Long syntax `source`, `target`, `uid`, `gid`, `mode`; `uid`/`gid`/`mode` ignored for `file` sources. Summary-only. [D/reference/compose-file/container-spec/]

### Profiles, include, multiple files, extends
- Profiles: services without `profiles` always start; profiled ones start only when the profile is active or the service is targeted explicitly. Syntax `profiles: [debug]`. `--profile "*"` enables all. [D/compose/how-tos/profiles/]
  ```console
  $ docker compose --profile debug up
  $ COMPOSE_PROFILES=frontend,debug docker compose up
  ```
- `include`: each included file loads as its own model with its own project directory, so relative paths resolve correctly; recursive; supports `oci://` and Git sources; conflicting resources are an error. [D/compose/how-tos/multiple-compose-files/include/]
  ```yaml
  include:
    - my-compose-include.yaml  #with serviceB declared
  ```
- Multiple `-f`: files merge in order. Single values are replaced; `ports`, `expose`, `dns` and similar are concatenated; `environment`, `labels`, `volumes`, `devices` merge by key or mount path. All paths are relative to the first file. [D/compose/how-tos/multiple-compose-files/merge/]
  ```console
  $ docker compose -f compose.yaml -f compose.prod.yaml up -d
  ```
- `extends`: reuses a service definition from the same or another file; `service` required, `file` optional. Referenced volumes, networks and similar are not auto-imported. Not supported with `docker stack deploy`. [D/reference/compose-file/services/]
  ```yaml
  extends:
    file: common.yml
    service: webapp
  ```

### Networking [D/compose/how-tos/networking/]
- Compose creates `<project-name>_default` (e.g. `myapp_default`) with the `bridge` driver. Project name defaults to the directory name.
- Services reach each other by service name through internal DNS, e.g. `postgres://db:5432`. Reference names, not IPs. `links` are not required.
- "Networked service-to-service communication uses the `CONTAINER_PORT`." "The host port is only used when accessing the service from outside the network."

### Production [D/compose/how-tos/production/]
- Remove bind mounts of application code; bind different host ports; set environment variables differently (less verbose logging); add a restart policy such as `restart: always`; add extra services such as a log aggregator. Put these in an override file, e.g. `compose.production.yaml`.
  ```console
  $ docker compose -f compose.yaml -f compose.production.yaml up -d
  ```
- Redeploy one service:
  ```console
  $ docker compose build web
  $ docker compose up --no-deps -d web
  ```
- Run on a single server, with a remote host via `DOCKER_HOST`, `DOCKER_TLS_VERIFY` and `DOCKER_CERT_PATH`, or on a Swarm cluster to scale (but see section 14 on `docker stack deploy` and the file format).

### Commands [D/reference/cli/docker/compose/]
Subcommands: `alpha dry-run`, `alpha scale`, `alpha watch`, `attach` (attach to a service's running container), `bridge` (convert compose files into another model), `build`, `commit`, `config` (parse, resolve and render the file in canonical format), `convert`, `cp`, `create`, `down` (stop and remove containers, networks), `events`, `exec`, `export`, `images`, `kill`, `logs`, `ls` (list running compose projects), `pause`, `port`, `ps`, `publish`, `pull`, `push`, `restart`, `rm` (remove stopped service containers), `run` (one-off command on a service), `scale`, `start`, `stats`, `stop`, `top`, `unpause`, `up` (create and start containers), `version`, `volumes`, `wait` (block until containers stop), `watch`.

- `up` flags [D/reference/cli/docker/compose/up/]: `--build`; `-d`/`--detach`; `--wait` (wait for services to be running or healthy; `--wait-timeout` caps it); `-w`/`--watch`; `--remove-orphans`; `--force-recreate`, `--no-recreate`, `--no-deps`, `--no-build`; `--pull` (`always|missing|never`, default `policy`); `--scale`; `-V`/`--renew-anon-volumes`; `--abort-on-container-exit`, `--abort-on-container-failure`, `--exit-code-from`; `--attach`, `--no-attach`, `--menu`, `-y`/`--yes`.
- `down` flags [D/reference/cli/docker/compose/down/]: `-v`/`--volumes` removes named volumes declared in the file's `volumes` section and anonymous volumes attached to containers; `--remove-orphans`; `--rmi local|all`; `-t`/`--timeout`. By default it removes containers, the file's networks and the default network. External networks and volumes are never removed.

### Resource limits
- Both forms are documented; neither is marked deprecated or preferred. `mem_limit` "must be consistent with the `limits.memory` attribute in the Deploy Specification". `cpus` is a fractional number (`0.000` = no limit) and "must be consistent with the `cpus` attribute in the Deploy Specification". [D/reference/compose-file/container-spec/]
- `deploy` is "an optional aspect of the Compose Specification". Under `deploy.resources`, `limits` is a cap the platform enforces and `reservations` a guaranteed minimum. [D/reference/compose-file/services/, D/reference/compose-file/deploy/]
```yml
    deploy:
      resources:
        limits:
          cpus: '0.50'
          memory: 50M
          pids: 1
        reservations:
          cpus: '0.25'
          memory: 20M
```

### Compose Bridge [D/compose/bridge/]
Converts a Compose configuration into platform-specific formats; by default Kubernetes manifests and a Kustomize overlay, ready for Docker Desktop with Kubernetes enabled. A transformation is a Docker image that receives the resolved model at `/in/compose.yaml` and writes output under `/out`. The built-in Kubernetes transformation uses Go templates that platform teams can replace or extend. CLI entry point: `docker compose bridge`.

---

## 11. Official images used by the game

### node [https://hub.docker.com/_/node, https://nodejs.org/en/about/previous-releases]
| Major | Codename | Status | First released | Last updated |
|---|---|---|---|---|
| v27 | none | Alpha | Oct 29, 2026 | Nov 25, 2026 |
| v26 | Lithium | LTS | May 05, 2026 | Nov 10, 2026 |
| v24 | Krypton | LTS | May 06, 2025 | Nov 10, 2026 |
| v22 | Jod | LTS | Apr 24, 2024 | Nov 11, 2026 |
| v20 | Iron | EOL | Apr 17, 2023 | Mar 24, 2026 |
| v18 | Hydrogen | EOL | Apr 18, 2022 | Mar 27, 2025 |

- v25 and v23 are EOL. Footer: "Latest LTS v26.13.1", "Latest Alpha v27.0.0-alpha.0.2.0". From Node.js 27 the cycle is annual; every major becomes LTS after six months of Alpha and six of Current. "Production applications should only use Active LTS or Maintenance LTS releases."
- Hub: `latest` is the same image as `26`, `26-trixie`, `lts`, `current`, `trixie` (Debian trixie). The bare `24` and `22` tags are bookworm. Supported majors: 27 (alpha), 26, 24, 22.
- `node:<version>` is based on `buildpack-deps`: "If you are unsure about what your needs are, you probably want to use this one." Name the Debian suite explicitly if you install extra packages.
- `node:<version>-slim`: only the minimal packages needed to run node. Advised only when space is constrained and node is the only image deployed; otherwise "we highly recommend using the default image of this repository".
- `node:<version>-alpine`: Alpine 3.23 or 3.24 (`-alpine` is 3.24). Smallest. Uses musl libc rather than glibc, which can break software, and usually lacks `git` and `bash`.
- Docker's own current Node example, from the Learn guide published Oct 21, 2026 [D/learn/content/shrink-your-image-with-multi-stage-builds/]:
```dockerfile
FROM node:22 AS client-build
WORKDIR /usr/local/app
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client ./
RUN npm run build

FROM node:22 AS backend-build
WORKDIR /usr/local/app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-slim AS final
WORKDIR /usr/local/app
ENV NODE_ENV=production
COPY --from=backend-build /usr/local/app/node_modules ./node_modules
COPY backend/package.json ./
COPY backend/src ./src
COPY --from=client-build /usr/local/app/dist ./src/static
EXPOSE 3000
CMD ["node", "src/index.js"]
```

### postgres [https://hub.docker.com/_/postgres]
- `latest` is **19** (tags `19.0`, `19`, `latest`, `19-trixie`). Other supported lines: 18.7, 17.12, 16.16, 15.20.
- "The only variable required is `POSTGRES_PASSWORD`, the rest are optional." Not required if `POSTGRES_HOST_AUTH_METHOD=trust`, which the page advises against.
- Optional: `POSTGRES_USER` (default `postgres`), `POSTGRES_DB` (defaults to the user name), `POSTGRES_INITDB_ARGS`, `POSTGRES_INITDB_WALDIR`, `PGDATA`. `_FILE` variants exist for the password, user, db and initdb args.
- 18 and later: `PGDATA` "was changed to be version specific in PostgreSQL 18 and above". "For 18 it is `/var/lib/postgresql/18/docker`." For 19.x it is `/var/lib/postgresql/19/docker`. "The defined `VOLUME` was changed in 18 and above to `/var/lib/postgresql`." "Mounts and volumes should be targeted at the updated location." Reason given: to allow `pg_upgrade --link` across majors.
- 17 and below: mount at `/var/lib/postgresql/data`. Mounts at `/var/lib/postgresql` "WILL NOT PERSIST database data when the container is re-created". Opt in to the new layout with `--env PGDATA=/var/lib/postgresql/17/docker --volume some-postgres:/var/lib/postgresql`.
- `/docker-entrypoint-initdb.d`: after `initdb`, the entrypoint runs `*.sql` and `*.sql.gz` files, runs executable `*.sh` scripts and sources non-executable ones, in sorted name order (locale `en_US.utf8`), only when the data directory is empty. A failed script is not resumed on restart. `*.sql` files run as `POSTGRES_USER`. The temporary server listens only on the Unix socket, so `psql` calls should omit the host.

---

## 12. Security

- The four areas [D/engine/security/]: intrinsic kernel security (namespaces and cgroups); the attack surface of the Docker daemon; loopholes in the container configuration profile; kernel "hardening" features.
- Daemon attack surface [same]: only trusted users should control the daemon, because a container can mount the host's `/` and alter it without restriction. Exposing the API over HTTP without TLS is not permitted; the daemon fails at startup. (Unauthenticated TCP deprecated since v26.0; from 27.0 the daemon fails to start with `--tls=false` on remote TCP. [D/engine/deprecated/])
- Capabilities: Docker drops all except those needed (an allowlist); best practice is to remove everything not required. [D/engine/security/] Defaults kept: AUDIT_WRITE, CHOWN, DAC_OVERRIDE, FOWNER, FSETID, KILL, MKNOD, NET_BIND_SERVICE, NET_RAW, SETFCAP, SETGID, SETPCAP, SETUID, SYS_CHROOT. [D/engine/containers/run/]
- Rootless mode [D/engine/security/rootless/]: runs both the daemon and containers as a non-root user inside a user namespace, to mitigate daemon and runtime vulnerabilities. Differs from `userns-remap`, where the daemon itself still runs as root. Needs `newuidmap`/`newgidmap` and at least 65,536 subordinate UIDs/GIDs in `/etc/subuid` and `/etc/subgid`. Install with `dockerd-rootless-setuptool.sh install`.
- Docker Content Trust: "Docker Content Trust (DCT) is being retired." The Notary v1 service at `notary.docker.io` shuts down on December 8, 2026. [D/engine/security/trust/, D/retired/] Removed from the CLI in 29.0.0. [D/engine/release-notes/] The security overview page still describes DCT with no retirement note.
- Docker Scout [D/scout/, D/scout/quickstart/, D/reference/cli/docker/scout/]: builds an SBOM from an image and matches it against a vulnerability database; used via Docker Hub, the CLI and the Scout Dashboard. "Docker Scout analyzes all local images by default."
  - `docker scout quickview [IMAGE|DIRECTORY|ARCHIVE]` (alias `qv`): "Quick overview of an image".
  - `docker scout cves [OPTIONS] [IMAGE|DIRECTORY|ARCHIVE]`: "Display CVEs identified in a software artifact"; `-e, --exit-code` returns 2 if vulnerabilities are found.
  - `docker scout recommendations [IMAGE|DIRECTORY|ARCHIVE]`: base-image refresh and update recommendations. Options: `--only-refresh`, `--only-update`, `--org`, `-o`, `--platform`, `--ref`, `--tag`. Example: `docker scout recommendations golang:1.19.4`.
  - `docker scout compare` (experimental), `docker scout sbom` ("Generate or display SBOM of an image"), `docker scout policy` (local Rego policies, experimental).
  - With no image given, `cves` and `quickview` use the most recently built image. Remote repositories: `docker scout enroll <ORG_NAME>`, then `docker scout repo enable --org <ORG_NAME> <ORG_NAME>/scout-demo`.
  - The CLI subcommand table lists `docker scout` and has no `docker scan` entry. [D/reference/cli/docker/] The `docker sbom` plugin is discontinued in favour of `docker scout sbom`; several Scout features (health scores, notifications, Slack/Sysdig/SonarQube integrations and others) were retired July to September 2026. [D/retired/]
- Docker Hardened Images [D/dhi/, D/dhi/how-to/hardened-packages/]: minimal, production-ready images, Helm charts and system packages maintained by Docker; tiers Community, Select, Enterprise. "DHI's core features are free to use, share, and build on under Apache 2.0." Paid tiers add FIPS/STIG variants, a 7-day CVE SLA, customization, extended lifecycle support. Traits listed: near-zero CVEs; distroless variants; non-root by default; SLSA Build Level 3 provenance, signed SBOMs, VEX and signatures; Alpine and Debian bases; dev and runtime variants. An example elsewhere uses `dhi.io/golang:1.26-alpine3.23`.
- Secrets: section 7 (build) and section 10 (Compose). Published ports and ufw: section 9. The `docker` group warning: section 2.

---

## 13. CI with GitHub Actions

The page's primary "Get started" workflow is a reusable workflow [D/build/ci/github-actions/]:
```yaml
name: ci

on:
  push:
    branches:
      - main
  pull_request:

jobs:
  build:
    uses: docker/github-builder/.github/workflows/build.yml@v1
    permissions:
      contents: read
      id-token: write
    with:
      output: image
      push: ${{ github.event_name != 'pull_request' }}
      set-meta-labels: true
      set-meta-annotations: true
      meta-images: ${{ vars.DOCKERHUB_USERNAME }}/my-image
    secrets:
      registry-auths: |
        - registry: docker.io
          username: ${{ vars.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}
```
The individual-actions alternative on the same page:
```yaml
name: Build and push Docker image

on:
  push:
    branches:
      - main
  pull_request:

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Extract Docker image metadata
        id: meta
        uses: docker/metadata-action@v6
        with:
          images: ${{ vars.DOCKERHUB_USERNAME }}/my-image

      - name: Sign in to Docker Hub
        if: github.event_name != 'pull_request'
        uses: docker/login-action@v4
        with:
          username: ${{ vars.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v4

      - name: Build and push Docker image
        uses: docker/build-push-action@v7
        with:
          push: ${{ github.event_name != 'pull_request' }}
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          annotations: ${{ steps.meta.outputs.annotations }}
```
- This workflow has no checkout step, because the build action uses Git context by default. [same]
- The README shows `actions/checkout@v6` (path-context example, with `context: .`) and `docker/setup-qemu-action@v4`, alongside `login-action@v4`, `setup-buildx-action@v4`, `build-push-action@v7`. [https://github.com/docker/build-push-action]
- Cache lines [D/build/ci/github-actions/cache/]:
```yaml
          cache-from: type=gha
          cache-to: type=gha,mode=max
```
```yaml
          cache-from: type=registry,ref=user/app:buildcache
          cache-to: type=registry,ref=user/app:buildcache,mode=max
```

---

## 14. Swarm

- "Swarm mode is an advanced feature for managing a cluster of Docker daemons." Use it if Swarm is your production runtime; otherwise use Docker Compose. Built into Docker Engine; that page carries no deprecation notice. Only Docker Classic Swarm is "no longer actively developed". [D/engine/swarm/]
- "While Swarm mode remains functional, development has slowed in favor of Kubernetes-based solutions." [D/retired/]
- Concepts [D/engine/swarm/key-concepts/]: Node, an instance of Docker Engine participating in the swarm. Manager, accepts service definitions, dispatches tasks, handles orchestration and cluster management; managers elect a single leader. Worker, receives and executes tasks; managers also act as workers by default. Service, the definition of the tasks to execute, replicated or global. Task, a container plus the commands to run in it; the atomic scheduling unit, which cannot move nodes once assigned. "Ingress load balancing": a published port (30000-32767 if unspecified) is reachable on any node, which routes to a running task.
- Ports [D/engine/swarm/swarm-tutorial/]: `2377` TCP (managers), `7946` TCP/UDP (node discovery), `4789` UDP (overlay traffic); IP protocol 50 for encrypted overlays. The tutorial assumes three Linux hosts and a fixed manager IP; a single node is enough for init, create and scale.
- Commands [D/engine/swarm/swarm-tutorial/ sub-pages]:
  - `docker swarm init --advertise-addr <MANAGER-IP>`
  - `docker service create --replicas 1 --name helloworld alpine ping docker.com`
  - `docker service scale helloworld=5`
  - `docker service create --replicas 3 --name redis --update-delay 10s redis:7.4.0`, then `docker service update --image redis:7.4.1 redis`
- Stacks [D/engine/swarm/stack-deploy/]: `docker stack deploy --compose-file compose.yaml stackdemo`; check with `docker stack services stackdemo`; remove with `docker stack rm stackdemo`. Stack deploy uses the legacy Compose file version 3 format; the Compose Specification "isn't compatible with the `docker stack deploy` command". It needs a registry for multi-node swarms, ignores `build`, and must be run from a manager node.
- Restart policies apply to containers, not Swarm services; `--mount` is required for Swarm services; `--tmpfs` cannot be used with them (sections 4 and 8).

---

## 15. Kubernetes in Docker Desktop, and contexts

- Kubernetes [D/desktop/features/kubernetes/]: Dashboard > **Kubernetes** view > **Create cluster** > choose **Kubeadm** or **kind** > **Create**.
  - kubeadm: single-node, version fixed by Desktop, about 1 minute to provision, not protected by ECI, works with both image stores.
  - kind: multi-node, selectable version, about 30 seconds, ECI-supported, works only with the containerd image store.
  - Only resource guidance: "make sure Docker Desktop is running with enough allocated resources" (Settings > Resources). Clusters are not upgraded automatically; use **Reset cluster**.
- Contexts [D/engine/manage-resources/contexts/]: "Each context contains all information required to manage resources on the daemon." It combines name and description, endpoint configuration, and TLS info.
  - List: `docker context ls` (the asterisk marks the active one).
  - Create: `docker context create docker-test --docker host=tcp://docker:2375`
  - Switch: `docker context use docker-test`
  - Override: the `DOCKER_CONTEXT` variable, or `docker --context production container ls`.

---

## 16. Newer Docker products (names as the docs use them)

- Model Runner: "makes it easy to manage, run, and deploy AI models using Docker". [D/ai/model-runner/]
- Docker MCP Catalog and Toolkit: centralised management of containerised MCP servers. [D/ai/mcp-catalog-and-toolkit/]
- Docker Offload: "a fully managed service that lets you offload building and running containers to the cloud". [D/offload/]
- Docker Build Cloud: "a service that lets you build your container images faster, both locally and in CI". [D/build-cloud/]
- Docker Hardened Images: "minimal, secure, and production-ready container images, Helm charts, and system packages maintained by Docker". [D/dhi/]
- Testcontainers: "a set of open source libraries" for running test dependencies as real services in containers. [D/testcontainers/]
- Docker Sandboxes: "run AI coding agents in isolated environments on your machine or on Docker-managed cloud infrastructure", via the `sbx` CLI. [D/ai/sandboxes/]
- Gordon: "an AI-powered assistant that takes action on your Docker workflows"; `docker ai`. [D/ai/gordon/]
- Docker Agent (formerly cagent): "an open-source framework for building teams of specialized AI agents". [D/ai/docker-agent/]
- On the home nav, description not fetched: Sandboxes API and SDK, Docker Agentic Platform, AI governance, Docker Skills.
- Docker Learn [D/learn/content/]: one flat list of 33 guides, replacing the old language guides. The eight beginner Docker ones: How image layers and the build cache work; Keep data with volumes and bind mounts; Run a multi-container app with Compose; Run your first container; Share your image on Docker Hub; Shrink your image with multi-stage builds; What is a container?; Write your first Dockerfile. Supply-chain guides: Build a trusted container delivery pipeline (A); Build your application on a trusted foundation (I); Document vulnerabilities that don't affect your application (I); Enforce your organization's container standards (A); Find and fix vulnerabilities before you ship (I); Only run trusted images in production (A); Prove where your container image came from (A). The rest are Docker Sandboxes, Hardened Images with Backstage or OpenShift, and Zscaler guides.

---

## 17. Deprecated, removed and retired

| Feature | Status | Since | Removal | Source |
|---|---|---|---|---|
| Compose v1 (`docker-compose`, Python) | No longer maintained | - | - | D/retired/ |
| Top-level `version:` in Compose files | Obsolete, warns | - | - | D/reference/compose-file/version-and-name/ |
| Legacy builder for Linux images, and its fallback | Deprecated | v23.0 | not set | D/engine/deprecated/ |
| Image manifest v2 schema 1 | Removed | v19.03 | v28.2 (disabled by default v26.0) | D/engine/deprecated/ |
| cgroup v1 | Deprecated | v29.0 | not set; supported until May 2029 | D/engine/deprecated/ |
| `--link` on the default bridge | Deprecated | v1.10 | table shows "-", section says v30.0 | D/engine/deprecated/ |
| Legacy links environment variables | Deprecated | v28.4 | v30.0 (disabled by default v29.0) | D/engine/deprecated/ |
| `MAINTAINER` | Deprecated | v1.13 | - | D/engine/deprecated/ |
| `ENV name value` | Deprecated | v20.10 | - | D/engine/deprecated/ |
| `--time` on stop and restart | Deprecated, use `--timeout` | v28.0 | - | D/engine/deprecated/ |
| `docker commit --pause` | Deprecated | v29.0 | v30.0 | D/engine/deprecated/ |
| `--kernel-memory` | Removed (CLI v29.0 drops the option) | - | - | D/engine/deprecated/ |
| `aufs`, legacy `overlay` | Removed | - | v24.0 | D/engine/deprecated/ |
| `devicemapper` | Removed | - | v25.0 | D/engine/deprecated/ |
| `~/.dockercfg`, classic Swarm, `DOCKER_CLI_EXPERIMENTAL`, LCOW | Removed | - | v23.0 | D/engine/deprecated/ |
| Unauthenticated TCP to the daemon | Deprecated; daemon refuses `--tls=false` on remote TCP from 27.0 | v26.0 | - | D/engine/deprecated/ |
| API versions below 1.24; `Container`, `ContainerConfig` in image inspect | Removed | - | v26 | D/engine/deprecated/ |
| Pulls from non-compliant registries; `is-automated` | Removed | - | v28.2 | D/engine/deprecated/ |
| Docker Content Trust | Being retired; out of the CLI in 29.0; Notary v1 shuts down 2026-12-08 | - | - | D/engine/security/trust/, D/retired/ |
| `docker sbom` plugin | Discontinued for `docker scout sbom` | - | - | D/retired/ |
| `docker sandbox` plugin | Removed | - | Desktop 4.80.0 | D/retired/ |
| Dev Environments | Removed | - | Desktop 4.42 and later | D/retired/ |
| Docker for GitHub Copilot extension | Retired | - | - | D/retired/ |
| Hub Automated Builds | To be removed | - | 2027-04-01 | D/retired/ |
| Ubuntu 20.04 packages; Raspbian 32-bit packages | Dropped | - | 28.2.0; 29.0.0 | D/engine/release-notes/ |

---

## 18. NOT VERIFIED

- **Docker Hub pull limit window (measured 2026-11-28, 22:14 UTC).** Section 5 gives the docs page's
  figure, 100 pulls per 6 hours for an unauthenticated address. Docker Hub's own response header for
  this address read `ratelimit-limit: 100;w=3600`, which is 100 per hour, and a full allowance was
  back within the hour after our runs were refused with 429. The two do not agree; state neither
  window as fact in a level without re-reading https://docs.docker.com/docker-hub/usage/pulls/.

Nothing below may be stated as fact in the game until someone verifies it. Each line says what was looked
for and where it was missing.

Container behaviour
- **Exit code 137, "128 + signal number", exit 143.** Not on D/engine/containers/run/ (read in full), D/engine/containers/resource_constraints/ or D/reference/cli/docker/inspect/. The Engine API reference was not checked.
- **`OOMKilled` and other `docker inspect` State fields.** The inspect page documents no `State` fields.
- **What happens to the container when it exceeds `--memory`** (that it exits, and with which code). The page says only that "the kernel kills processes in a container".
- **`docker debug`**: whether it needs Docker Desktop or a paid plan. Not stated on its reference page as served.
- **`docker rm -v`** is not described on the volumes page; only the run reference's "similar to running `docker rm -v my-container`".
- **`docker system prune` and named volumes**: the page has no explicit "never removes named volumes" sentence; it says `--volumes` prunes anonymous volumes.
- Not in any fact sheet at all, so also unverified: PID 1 signal behaviour beyond the Dockerfile reference text in section 6; the `node` user in the official node image; `host.docker.internal`; `docker stats`, `docker events`, `docker cp`, `docker history` output details; `--read-only`; `--security-opt`; how namespaces and cgroups work beyond the one line in section 12.

Docs pages that are gone or silent
- **Docker overview / architecture page**: D/get-started/docker-overview/ and D/engine/containers/ return 404; D/get-started/ serves the Docker Learn landing page. No single architecture page was found.
- **Node.js containerize guide**: D/guides/nodejs/containerize/ is a 404; no "containerize Node.js" guide in the Learn catalogue.
- **`docker scan` removal statement**: not found on D/engine/deprecated/, D/retired/, D/scout/ or the Scout CLI pages. What is verified: the CLI reference has no `docker scan` entry.
- **Compose v1**: no end-of-life date and no "removed from Desktop" wording found. Nothing is said about a version "4". D/compose/releases/migrate/ serves the overview text.
- **"`docker compose` is the only supported command"**: no explicit sentence found.
- **Best practices and `latest`**: the page makes no statement about the `latest` tag.
- **`docker image ls` reference** does not mention the new default view; only the 29.0.0 release note does.
- **"Routing mesh"** as a term is not on the Swarm pages read; they say "ingress load balancing".
- **The `docker` group** is not discussed on the security overview; the warning is on the post-install page.

Versions and plans
- **Since which version BuildKit is the default**: not on D/build/buildkit/.
- **Newest Dockerfile frontend version**: no "current release" named; 1.27 is only the highest version cited.
- **Docker Scout free tier / free for personal use**: not found; plan pages defer to docker.com/pricing (not fetched).
- **Docker Hardened Images**: reference format is not on the landing page (`dhi.io/...` comes from one example); no explicit comparison with Docker Official Images.
- **`docker init` without Docker Desktop**: not stated.
- **Node.js**: Active versus Maintenance LTS split and end-of-life dates are not on the page read.
- **Kubernetes in Docker Desktop**: no resource figures.
- **Compose resource limits**: no statement of whether `mem_limit`/`cpus` or `deploy.resources` is "current".
- **Compose healthcheck**: per-field meanings of `start_period` and `start_interval` not on the Compose page (defaults are in section 6).

Read limits and disagreements between pages
- Engine release notes 29.7.2 down to 29.3.2 were summary-only; so was the middle of the 28 page, including the 28.0.0 date. The 28 page URL was derived from a link pattern, not linked.
- Desktop release notes were read only from 4.100.1 back to 4.93.0. Compose releases only from v5.8.1 back to v5.7.0.
- `container-spec/` was cut after `runtime`; the Compose `secrets` long syntax is summary-only.
- The postgres Hub description is trimmed at 25,000 characters; the full README was not fetched.
- Compose Watch: the page says "two possible actions" but documents three (`sync`, `rebuild`, `sync+restart`); the Develop Specification (D/reference/compose-file/develop/) was not fetched, so any other action is unverified.
- `docker compose up -e`: one how-to page shows `docker compose --env-file .env.dev up -e DATABASE_URL=...`, but the `up` reference lists no `-e` option.
- nftables and Swarm: D/engine/network/firewall-nftables/ says nftables cannot be enabled in Swarm mode; the 29.10.0 release note says nftables engines may join a Swarm (experimental).
- Docker Content Trust: the security overview still describes it with no retirement note; the trust page and D/retired/ say it is being retired.
- Linked but not fetched: D/docker-hub/usage/pulls/, D/engine/network/firewall-iptables/.
