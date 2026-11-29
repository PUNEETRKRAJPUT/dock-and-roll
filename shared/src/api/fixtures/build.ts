/**
 * What the yard fixtures are written with: ids and times that look like Docker's and never
 * change from one run to the next, and a `snapshot()` that works out the parts of a world that
 * follow from the rest (who is on a network, who mounts a volume), the way the engine will.
 *
 * Nothing here was recorded from a real daemon. The shapes follow the Engine API reference;
 * the values are written by hand to be believable.
 */
import type { YardId } from "../constants.js";
import type {
  WorldContainer,
  WorldImage,
  WorldMount,
  WorldNetwork,
  WorldSnapshot,
  WorldVolume,
} from "../world.js";

export const MIB = 1024 * 1024;
export const GIB = 1024 * MIB;

/** When the recorded fixtures "happened": 29 November 2026, 09:42 in India. */
export const FIXTURE_T0 = Date.UTC(2026, 10, 29, 4, 12, 0);

/** Hexadecimal characters made from a seed: the same seed always gives the same id. */
export function hexId(seed: string, length = 64): string {
  let out = "";
  for (let round = 0; out.length < length; round += 1) {
    let hash = 0x811c9dc5 ^ round;
    for (const char of `${round}:${seed}`) {
      hash ^= char.codePointAt(0) ?? 0;
      hash = Math.imul(hash, 0x01000193);
    }
    hash ^= hash >>> 13;
    hash = Math.imul(hash, 0x5bd1e995);
    hash ^= hash >>> 15;
    out += (hash >>> 0).toString(16).padStart(8, "0");
  }
  return out.slice(0, length);
}

export const containerId = (name: string) => hexId(`container:${name}`);
export const networkId = (name: string) => hexId(`network:${name}`);
export const imageId = (seed: string) => `sha256:${hexId(`image:${seed}`)}`;

/**
 * A time `ms` milliseconds after `base`, with nine digits of a second as Docker writes them.
 * `ms` may have a fraction: a script replayed faster than real time still gives every event
 * a time of its own, in order.
 */
export function stamp(base: number, ms: number): string {
  const whole = Math.floor(ms);
  const nanos = Math.floor((ms - whole) * 1_000_000);
  const iso = new Date(base + whole).toISOString();
  return `${iso.slice(0, 23)}${String(nanos).padStart(6, "0")}Z`;
}

/** A container with everything a quiet, running, unlimited container has. */
export function container(
  seed: Pick<WorldContainer, "name" | "image" | "imageId" | "createdAt" | "command"> &
    Partial<WorldContainer>,
): WorldContainer {
  return {
    id: containerId(seed.name),
    state: "running",
    health: "none",
    exitCode: 0,
    oomKilled: false,
    restartCount: 0,
    restartPolicy: "no",
    startedAt: seed.createdAt,
    finishedAt: null,
    ports: [],
    mounts: [],
    networks: [],
    memoryLimit: 0,
    nanoCpus: 0,
    memoryUsage: null,
    user: "",
    envCount: 1,
    labels: {},
    compose: null,
    origin: "learner",
    ...seed,
  };
}

/** A volume mounted into a container. Docker keeps a volume's files under its own folder. */
export function volumeMount(name: string, destination: string, rw = true): WorldMount {
  return {
    type: "volume",
    name,
    source: `/var/lib/docker/volumes/${name}/_data`,
    destination,
    rw,
  };
}

export function bindMount(source: string, destination: string, rw = true): WorldMount {
  return { type: "bind", name: null, source, destination, rw };
}

export interface ImageSeed {
  /** `postgres:18`; leave out for an image with no tag. */
  readonly tag?: string;
  /** What makes its ids. Default: the tag. */
  readonly seed?: string;
  readonly sizeMb: number;
  readonly layers: number;
  /** Days before `FIXTURE_T0` that it was built. */
  readonly ageDays: number;
  /** True for an image that came from a registry, which therefore has a repo digest. */
  readonly pulled?: boolean;
}

export function image(spec: ImageSeed): WorldImage {
  const seed = spec.seed ?? spec.tag ?? "untagged";
  const repository = spec.tag?.split(":")[0];
  return {
    id: imageId(seed),
    repoTags: spec.tag === undefined ? [] : [spec.tag],
    repoDigests:
      spec.pulled === true && repository !== undefined
        ? [`${repository}@sha256:${hexId(`digest:${seed}`)}`]
        : [],
    size: Math.round(spec.sizeMb * MIB),
    layers: Array.from(
      { length: spec.layers },
      (_, index) => `sha256:${hexId(`layer:${seed}:${index}`)}`,
    ),
    created: stamp(FIXTURE_T0, -spec.ageDays * 86_400_000),
  };
}

export type NetworkSeed = Pick<WorldNetwork, "name"> &
  Partial<Pick<WorldNetwork, "driver" | "internal" | "labels" | "origin">> & {
    /** The prefix length of its subnet, for the members' addresses. Default 16. */
    readonly prefix?: number;
  };

export type VolumeSeed = Pick<WorldVolume, "name"> &
  Partial<Pick<WorldVolume, "driver" | "labels" | "anonymous" | "origin">>;

export interface WorldParts {
  readonly containers: readonly WorldContainer[];
  readonly images: readonly WorldImage[];
  readonly networks: readonly NetworkSeed[];
  readonly volumes: readonly VolumeSeed[];
}

/** The network every Docker daemon has from the start. */
export const DEFAULT_BRIDGE: NetworkSeed = { name: "bridge", origin: "docker" };

const byName = <T extends { readonly name: string }>(a: T, b: T) => a.name.localeCompare(b.name);
const firstTag = (item: WorldImage) => item.repoTags[0] ?? "￿";

/**
 * A whole snapshot from its parts. A network's members are the containers that are up and
 * attached to it; a volume's users are the containers that mount it, up or not; the yard's
 * memory in use is the sum of what was sampled.
 */
export function snapshot(daemon: YardId, takenAt: string, parts: WorldParts): WorldSnapshot {
  const up = parts.containers.filter((item) => item.state === "running" || item.state === "paused");
  const sampled = parts.containers.flatMap((item) =>
    item.memoryUsage === null ? [] : [item.memoryUsage],
  );
  return {
    daemon,
    takenAt,
    yard: {
      version: "29.10.1",
      cpus: 2,
      memoryLimit: 2 * GIB,
      memoryUsage: sampled.reduce((sum, bytes) => sum + bytes, 0),
    },
    containers: [...parts.containers]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((item) => ({ ...item, networks: [...item.networks].sort(byName) })),
    images: [...parts.images].sort((a, b) => firstTag(a).localeCompare(firstTag(b))),
    networks: [...parts.networks].sort(byName).map((seed) => ({
      id: networkId(seed.name),
      name: seed.name,
      driver: seed.driver ?? "bridge",
      internal: seed.internal ?? false,
      labels: seed.labels ?? {},
      containers: up
        .flatMap((item) => {
          const endpoint = item.networks.find((network) => network.name === seed.name);
          return endpoint === undefined
            ? []
            : [
                {
                  id: item.id,
                  name: item.name,
                  ipv4Address: `${endpoint.ipAddress}/${seed.prefix ?? 16}`,
                },
              ];
        })
        .sort(byName),
      origin: seed.origin ?? "learner",
    })),
    volumes: [...parts.volumes].sort(byName).map((seed) => ({
      name: seed.name,
      driver: seed.driver ?? "local",
      labels: seed.labels ?? {},
      anonymous: seed.anonymous ?? false,
      usedBy: parts.containers
        .flatMap((item) =>
          item.mounts
            .filter((mount) => mount.type === "volume" && mount.name === seed.name)
            .map((mount) => ({
              container: item.name,
              destination: mount.destination,
              rw: mount.rw,
            })),
        )
        .sort((a, b) => a.container.localeCompare(b.container)),
      origin: seed.origin ?? "learner",
    })),
  };
}
