/**
 * How a level describes a container the engine starts: in `setup`, and as the `start` of a
 * drill. It is the part of `docker run` the game needs and no more. `memory` is required because
 * every container the game starts has a limit.
 */
import { z } from "zod";

import { createdName, knownName, memorySize, pinnedImage } from "./fields.js";
import { createdNameProblem, learnerPortProblem, parsePortMapping, pathProblem } from "./names.js";

const portMapping = z.string().superRefine((value, ctx) => {
  const mapping = parsePortMapping(value);
  if (!mapping) {
    ctx.addIssue({
      code: "custom",
      message: `"${value}" is not a port mapping; write 8080:80 or 127.0.0.1:8080:80`,
    });
    return;
  }
  const message = learnerPortProblem(mapping.host);
  if (message !== null) ctx.addIssue({ code: "custom", message: `host ${message}` });
});

const absolutePath = z.string().regex(/^\/\S*$/, "must be an absolute path inside the container");

interface MountLike {
  readonly type: "volume" | "bind" | "tmpfs";
  readonly source?: string | undefined;
}

function mountSourceProblem(mount: MountLike): string | null {
  if (mount.type === "tmpfs") {
    return mount.source === undefined ? null : "a tmpfs mount has no source";
  }
  if (mount.source === undefined) return `a ${mount.type} mount needs a source`;
  return mount.type === "volume"
    ? createdNameProblem(mount.source)
    : pathProblem(mount.source, "workspace");
}

const mount = z
  .strictObject({
    type: z.enum(["volume", "bind", "tmpfs"]),
    /** A volume name for `volume`, a path under workspace/ for `bind`, nothing for `tmpfs`. */
    source: z.string().optional(),
    target: absolutePath,
    readonly: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    const message = mountSourceProblem(value);
    if (message !== null) ctx.addIssue({ code: "custom", message, path: ["source"] });
  });

const labels = z.record(z.string(), z.string()).superRefine((value, ctx) => {
  for (const key of Object.keys(value)) {
    if (key.startsWith("com.dockandroll.")) {
      ctx.addIssue({
        code: "custom",
        message: "com.dockandroll.* labels are set by the engine, not by a level",
        path: [key],
      });
    }
  }
});

export const runSpecSchema = z.strictObject({
  name: createdName,
  image: pinnedImage,
  memory: memorySize,
  /** The command, already split into words: no shell unless the first word is one. */
  cmd: z.array(z.string()).min(1).optional(),
  env: z
    .record(
      z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "is not a variable name"),
      z.string({ error: "must be a string; put numbers and true/false in quotes" }),
    )
    .optional(),
  network: knownName.optional(),
  /** Host ports are written as the level knows them (8080 to 8099); the engine maps them. */
  ports: z.array(portMapping).min(1).optional(),
  mounts: z.array(mount).min(1).optional(),
  labels: labels.optional(),
});

export type RunSpec = z.output<typeof runSpecSchema>;
