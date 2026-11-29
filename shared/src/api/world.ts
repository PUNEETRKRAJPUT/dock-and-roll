/**
 * `GET /api/world?daemon=dev` and the `world` WebSocket message: one yard, as the gateway's
 * `world()` reads it. **The snapshot is the truth**; an event only says which animation to play.
 *
 * It is not Docker's own JSON. It is the small, flat picture the yard map draws, put together
 * from several Engine API calls. Each field uses Docker's word for the thing, in camelCase, and
 * its comment names the Engine API field (v1.57) it is read from, so that nobody has to guess
 * which of Docker's several names for a port or a mount is meant. Values that are Docker's own
 * word lists (a state, a health status, a mount type) are passed on as Docker spells them.
 */
import { z } from "zod";

import { count, stringMap, text, timeSchema, yardIdSchema } from "./common.js";
import {
  CONTAINER_STATES,
  HEALTH_STATES,
  MOUNT_TYPES,
  OBJECT_ORIGINS,
  PORT_PROTOCOLS,
  RESTART_POLICIES,
} from "./constants.js";

const origin = z.enum(OBJECT_ORIGINS);

/** A published port: one binding of one container port. */
export const worldPortSchema = z.strictObject({
  /** The port inside the container: the number in a `NetworkSettings.Ports` key (`80/tcp`). */
  containerPort: z.number().int().min(1).max(65535),
  /** The protocol in that key. */
  protocol: z.enum(PORT_PROTOCOLS),
  /** `PortBinding.HostIp`: where it listens. `0.0.0.0` is every address of the yard. */
  hostIp: z.string(),
  /** `PortBinding.HostPort`, as a number. */
  hostPort: z.number().int().min(1).max(65535),
});

/** One entry of the container's `Mounts` (a `MountPoint`). */
export const worldMountSchema = z.strictObject({
  /** `Type` */
  type: z.enum(MOUNT_TYPES),
  /** `Name`: the volume's name. Null for a bind mount and a tmpfs, which have none. */
  name: text.nullable(),
  /** `Source`: the host side. Empty for a tmpfs. */
  source: z.string(),
  /** `Destination`: the path inside the container. */
  destination: text,
  /** `RW`: true when the mount is writable. */
  rw: z.boolean(),
});

/** One entry of `NetworkSettings.Networks`: the key and its `EndpointSettings`. */
export const worldEndpointSchema = z.strictObject({
  /** The key: the network's name. */
  name: text,
  /** `IPAddress`: the container's IPv4 address there. Empty while it has none. */
  ipAddress: z.string(),
});

export const worldContainerSchema = z.strictObject({
  /** `Id`: 64 hexadecimal characters. */
  id: z.string().regex(/^[0-9a-f]{64}$/),
  /** `Name`, without the leading slash Docker keeps for historic reasons. */
  name: text,
  /** `Config.Image`: the image reference as it was given when the container was created. */
  image: text,
  /** `Image`: the id of that image, `sha256:...`. Matches an entry of `images` by its `id`. */
  imageId: text,
  /** `State.Status` */
  state: z.enum(CONTAINER_STATES),
  /** `State.Health.Status`; `none` when the container has no health check. */
  health: z.enum(HEALTH_STATES),
  /** `State.ExitCode`: the last exit code. Means nothing while `state` is `created`. */
  exitCode: z.number().int(),
  /** `State.OOMKilled`: a process in it was killed for memory since it was last started. */
  oomKilled: z.boolean(),
  /** `RestartCount` */
  restartCount: count,
  /** `HostConfig.RestartPolicy.Name` */
  restartPolicy: z.enum(RESTART_POLICIES),
  /** `Created` */
  createdAt: timeSchema,
  /** `State.StartedAt`; null if it was never started. */
  startedAt: timeSchema.nullable(),
  /** `State.FinishedAt`; null if it has never exited. */
  finishedAt: timeSchema.nullable(),
  /** `NetworkSettings.Ports`, only the entries that are bound to a host port. */
  ports: z.array(worldPortSchema),
  /** `Mounts` */
  mounts: z.array(worldMountSchema),
  /** `NetworkSettings.Networks`, in name order. */
  networks: z.array(worldEndpointSchema),
  /** `HostConfig.Memory`: the memory limit in bytes. 0 means no limit. */
  memoryLimit: count,
  /** `HostConfig.NanoCpus`: the CPU limit in billionths of a CPU. 0 means no limit. */
  nanoCpus: count,
  /**
   * Memory in use now, in bytes, worked out from the container's stats the way the API
   * reference says `docker stats` does: `memory_stats.usage` less the inactive file cache.
   * Null when it is not running or was not sampled; the engine samples at most every five
   * seconds.
   */
  memoryUsage: count.nullable(),
  /** `Config.User`. Empty means the image's default user. */
  user: z.string(),
  /** `Path` followed by `Args`: the command that runs as the main process. */
  command: z.array(z.string()),
  /** How many entries `Config.Env` has. The values never leave the engine. */
  envCount: count,
  /** `Config.Labels` */
  labels: stringMap,
  /** From the labels Compose sets on what it creates; null for a container Compose did not make. */
  compose: z.strictObject({ project: text, service: text }).nullable(),
  origin,
});

export const worldImageSchema = z.strictObject({
  /** `Id`: `sha256:...` */
  id: text,
  /** `RepoTags`. Empty for an image with no tag left. */
  repoTags: z.array(text),
  /** `RepoDigests`: `name@sha256:...` for each repository the image was pulled from or pushed to. */
  repoDigests: z.array(text),
  /** `Size`, in bytes. */
  size: count,
  /** `RootFS.Layers`: the layer ids, base first. */
  layers: z.array(text),
  /** `Created`; null when the image does not say. */
  created: timeSchema.nullable(),
});

export const worldNetworkSchema = z.strictObject({
  /** `Id` */
  id: text,
  /** `Name` */
  name: text,
  /** `Driver` */
  driver: text,
  /** `Internal` */
  internal: z.boolean(),
  /** `Labels` */
  labels: stringMap,
  /** `Containers`: the containers attached to it right now, in name order. */
  containers: z.array(
    z.strictObject({
      /** The key of the entry: the container's id. */
      id: text,
      /** `Name` */
      name: text,
      /** `IPv4Address`, with its prefix length: `172.19.0.2/16`. */
      ipv4Address: z.string(),
    }),
  ),
  origin,
});

export const worldVolumeSchema = z.strictObject({
  /** `Name` */
  name: text,
  /** `Driver` */
  driver: text,
  /** `Labels` */
  labels: stringMap,
  /** Made by Docker for a mount that named no volume. Its name is a long random id. */
  anonymous: z.boolean(),
  /**
   * The containers that mount it, running or not, in name order. Docker's volume document
   * does not list them; the engine reads them from each container's `Mounts`.
   */
  usedBy: z.array(z.strictObject({ container: text, destination: text, rw: z.boolean() })),
  origin,
});

export const worldSnapshotSchema = z.strictObject({
  daemon: yardIdSchema,
  takenAt: timeSchema,
  /** The yard itself, for the head of the map. */
  yard: z.strictObject({
    /** `ServerVersion` of the yard's Docker Engine. */
    version: text,
    /** `NCPU` */
    cpus: count,
    /** The yard's memory cap in bytes: the hard ceiling for everything the learner runs. */
    memoryLimit: count,
    /** What the yard's containers use now, in bytes; null when it was not sampled. */
    memoryUsage: count.nullable(),
  }),
  /** Every container, running or not, in the order they were created. */
  containers: z.array(worldContainerSchema),
  /** In name order of their first tag; untagged images last. */
  images: z.array(worldImageSchema),
  /** In name order. Docker's `host` and `none` are left out: nothing can be drawn on them. */
  networks: z.array(worldNetworkSchema),
  /** In name order. */
  volumes: z.array(worldVolumeSchema),
});

export type WorldPort = z.output<typeof worldPortSchema>;
export type WorldMount = z.output<typeof worldMountSchema>;
export type WorldEndpoint = z.output<typeof worldEndpointSchema>;
export type WorldContainer = z.output<typeof worldContainerSchema>;
export type WorldImage = z.output<typeof worldImageSchema>;
export type WorldNetwork = z.output<typeof worldNetworkSchema>;
export type WorldVolume = z.output<typeof worldVolumeSchema>;
export type WorldSnapshot = z.output<typeof worldSnapshotSchema>;
