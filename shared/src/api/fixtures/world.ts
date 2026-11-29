/**
 * A busy yard: 12 containers, 4 networks and 6 volumes, the size the yard map must stay
 * readable at (design brief, section 6.4 and wireframe W18, which this follows object for
 * object). It holds one of every state the map draws: running with each health status, a
 * container that keeps restarting, one that was created and never started, one that exited
 * with 0, one with no memory limit, a port on every address, a bind mount, two anonymous
 * volumes, an image with no tag.
 *
 * Written by hand, not recorded: the sizes, addresses and memory figures are made up.
 */
import type { WorldContainer, WorldSnapshot } from "../world.js";
import {
  bindMount,
  container,
  DEFAULT_BRIDGE,
  FIXTURE_T0,
  hexId,
  image,
  MIB,
  snapshot,
  stamp,
  volumeMount,
} from "./build.js";

const at = (ms: number) => stamp(FIXTURE_T0, ms);
const MINUTE = 60_000;

const postgres = image({ tag: "postgres:18", sizeMb: 438, layers: 14, ageDays: 9, pulled: true });
const redis = image({ tag: "redis:8", sizeMb: 131, layers: 8, ageDays: 12, pulled: true });
const registry = image({ tag: "registry:3", sizeMb: 57, layers: 5, ageDays: 40, pulled: true });
const alpine = image({ tag: "alpine:3.24", sizeMb: 8.6, layers: 1, ageDays: 21, pulled: true });
const searchApi = image({ tag: "sp/search-api:2", sizeMb: 182, layers: 9, ageDays: 0 });
const fareService = image({ tag: "sp/fare-service:1", sizeMb: 291, layers: 7, ageDays: 2 });
const paymentMock = image({ tag: "sp/payment-mock:1", sizeMb: 11, layers: 2, ageDays: 3 });
const ticketWorker = image({ tag: "sp/ticket-worker:1", sizeMb: 148, layers: 11, ageDays: 1 });
const web = image({ tag: "sp/web:1", sizeMb: 52, layers: 8, ageDays: 1 });
/** Yesterday's build of search-api: the tag moved to today's build and left this one bare. */
const oldSearchApi = image({ seed: "sp/search-api:2 before", sizeMb: 1340, layers: 6, ageDays: 1 });

// What a level's setup made carries the game's two labels (P0-07 spec, the gateway).
const SETUP = {
  "com.dockandroll.managed": "true",
  "com.dockandroll.level": "ch6-02-container-gaya-bookings-nahi",
};

const ANONYMOUS_IN_USE = hexId("volume:anonymous:scratch");
const ANONYMOUS_LEFT_OVER = hexId("volume:anonymous:left-over");

const searchApiReplica = (name: string, lastOctet: number, more: Partial<WorldContainer>) =>
  container({
    name,
    image: "sp/search-api:2",
    imageId: searchApi.id,
    createdAt: at(-40 * MINUTE + lastOctet * 1000),
    command: ["node", "src/server.js"],
    health: "healthy",
    networks: [
      { name: "sp-backend", ipAddress: `172.20.0.${lastOctet}` },
      { name: "sp-frontend", ipAddress: `172.21.0.${lastOctet - 3}` },
    ],
    memoryLimit: 256 * MIB,
    user: "node",
    envCount: 6,
    ...more,
  });

export const WORLD_BUSY: WorldSnapshot = snapshot("dev", at(0), {
  images: [
    postgres,
    redis,
    registry,
    alpine,
    searchApi,
    fareService,
    paymentMock,
    ticketWorker,
    web,
    oldSearchApi,
  ],
  networks: [
    { name: "sp-backend", labels: SETUP, origin: "setup" },
    { name: "sp-frontend" },
    { name: "sp-tools" },
    DEFAULT_BRIDGE,
  ],
  volumes: [
    { name: "sp-pgdata", labels: SETUP, origin: "setup" },
    { name: "sp-redisdata", labels: SETUP, origin: "setup" },
    { name: "sp-registry-data" },
    { name: "sp-tickets" },
    { name: ANONYMOUS_IN_USE, anonymous: true },
    { name: ANONYMOUS_LEFT_OVER, anonymous: true },
  ],
  containers: [
    container({
      name: "sp-postgres",
      image: "postgres:18",
      imageId: postgres.id,
      createdAt: at(-95 * MINUTE),
      command: ["docker-entrypoint.sh", "postgres"],
      health: "healthy",
      restartPolicy: "unless-stopped",
      mounts: [volumeMount("sp-pgdata", "/var/lib/postgresql")],
      networks: [{ name: "sp-backend", ipAddress: "172.20.0.2" }],
      memoryLimit: 256 * MIB,
      memoryUsage: 118 * MIB,
      envCount: 5,
      labels: SETUP,
      origin: "setup",
    }),
    container({
      name: "sp-redis",
      image: "redis:8",
      imageId: redis.id,
      createdAt: at(-95 * MINUTE + 4000),
      command: ["docker-entrypoint.sh", "redis-server"],
      health: "healthy",
      restartPolicy: "unless-stopped",
      mounts: [volumeMount("sp-redisdata", "/data")],
      networks: [{ name: "sp-backend", ipAddress: "172.20.0.3" }],
      memoryLimit: 128 * MIB,
      memoryUsage: 14 * MIB,
      envCount: 3,
      labels: SETUP,
      origin: "setup",
    }),
    container({
      name: "sp-fare-service",
      image: "sp/fare-service:1",
      imageId: fareService.id,
      createdAt: at(-62 * MINUTE),
      command: ["java", "-cp", "/app", "FareService"],
      health: "healthy",
      networks: [{ name: "sp-backend", ipAddress: "172.20.0.4" }],
      memoryLimit: 384 * MIB,
      nanoCpus: 500_000_000,
      memoryUsage: 301 * MIB,
      user: "1000",
      envCount: 4,
    }),
    container({
      name: "sp-payment-mock",
      image: "sp/payment-mock:1",
      imageId: paymentMock.id,
      createdAt: at(-61 * MINUTE),
      command: ["/payment-mock"],
      networks: [{ name: "sp-backend", ipAddress: "172.20.0.5" }],
      memoryLimit: 32 * MIB,
      memoryUsage: 6 * MIB,
      user: "65532",
      envCount: 2,
    }),
    searchApiReplica("sp-search-api", 6, { memoryUsage: 160 * MIB }),
    searchApiReplica("sp-search-api-2", 7, { memoryUsage: 148 * MIB }),
    searchApiReplica("sp-search-api-3", 8, {
      createdAt: at(-38_000),
      health: "starting",
      memoryUsage: 61 * MIB,
    }),
    container({
      name: "sp-ticket-worker",
      image: "sp/ticket-worker:1",
      imageId: ticketWorker.id,
      createdAt: at(-12 * MINUTE),
      command: ["python", "worker.py"],
      state: "restarting",
      exitCode: 1,
      restartCount: 4,
      restartPolicy: "on-failure",
      startedAt: at(-21_400),
      finishedAt: at(-9_800),
      mounts: [volumeMount("sp-tickets", "/tickets")],
      networks: [{ name: "sp-backend", ipAddress: "" }],
      memoryLimit: 128 * MIB,
      envCount: 4,
    }),
    container({
      name: "sp-web",
      image: "sp/web:1",
      imageId: web.id,
      createdAt: at(-33 * MINUTE),
      command: ["nginx", "-g", "daemon off;"],
      health: "healthy",
      ports: [{ containerPort: 80, protocol: "tcp", hostIp: "127.0.0.1", hostPort: 8080 }],
      mounts: [
        bindMount(
          "/home/asha/dock-and-roll/workspace/web/nginx.conf",
          "/etc/nginx/conf.d/default.conf",
          false,
        ),
      ],
      networks: [{ name: "sp-frontend", ipAddress: "172.21.0.2" }],
      memoryLimit: 64 * MIB,
      memoryUsage: 9 * MIB,
      envCount: 3,
    }),
    container({
      name: "sp-registry",
      image: "registry:3",
      imageId: registry.id,
      createdAt: at(-27 * MINUTE),
      command: ["registry", "serve", "/etc/distribution/config.yml"],
      // Every address, and no memory limit: the two things the map must warn about.
      ports: [{ containerPort: 5000, protocol: "tcp", hostIp: "0.0.0.0", hostPort: 8090 }],
      mounts: [volumeMount("sp-registry-data", "/var/lib/registry")],
      networks: [{ name: "sp-tools", ipAddress: "172.22.0.2" }],
      memoryUsage: 22 * MIB,
      envCount: 2,
    }),
    container({
      name: "sp-debug",
      image: "alpine:3.24",
      imageId: alpine.id,
      createdAt: at(-6 * MINUTE),
      command: ["sh"],
      state: "created",
      startedAt: null,
      mounts: [volumeMount(ANONYMOUS_IN_USE, "/scratch")],
      networks: [{ name: "sp-tools", ipAddress: "" }],
    }),
    container({
      name: "sp-migrate",
      image: "sp/search-api:2",
      imageId: searchApi.id,
      createdAt: at(-41 * MINUTE),
      command: ["node", "scripts/migrate.js"],
      state: "exited",
      startedAt: at(-41 * MINUTE + 600),
      finishedAt: at(-41 * MINUTE + 3900),
      // Started with no --network, so it is on the default bridge.
      networks: [{ name: "bridge", ipAddress: "" }],
      user: "node",
      envCount: 6,
    }),
  ],
});
