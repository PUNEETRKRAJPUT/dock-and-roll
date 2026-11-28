import { describe, expect, test } from "vitest";

import {
  parseDataPath,
  parseImageRef,
  parseLevelId,
  parseMemory,
  parsePortMapping,
  parseTarget,
  stationOf,
} from "../../src/index.js";
import {
  chapterOfFolder,
  levelFileStem,
  pathProblem,
  pinnedImageProblem,
} from "../../src/level/names.js";

describe("names", () => {
  test("level ids, level files and chapter folders", () => {
    expect(parseLevelId("ch1-05-logs-mein-sab-likha-hai")).toEqual({
      chapter: "ch1",
      number: "05",
      slug: "logs-mein-sab-likha-hai",
    });
    expect(parseLevelId("chf-01-review")?.chapter).toBe("chf");
    expect(parseLevelId("ch1-5-logs")).toBeNull();
    expect(parseLevelId("ch1-05-Logs")).toBeNull();
    expect(levelFileStem("05-logs.yaml")).toBe("05-logs");
    expect(levelFileStem("logs.yaml")).toBeNull();
    expect(levelFileStem("05-logs.yml")).toBeNull();
    expect(chapterOfFolder("ch04-tundla-junction")).toBe("ch4");
    expect(chapterOfFolder("ch10-ambala-cantt")).toBe("ch10");
    expect(chapterOfFolder("chf-shimla")).toBe("chf");
    expect(chapterOfFolder("ch4-tundla-junction")).toBeNull();
    expect(chapterOfFolder("_examples")).toBeNull();
    expect(stationOf("ch13")).toBe("Barog");
  });

  test("image references, and which of them are pinned", () => {
    expect(parseImageRef("alpine:3.24")).toEqual({
      name: "alpine",
      tag: "3.24",
      digest: undefined,
    });
    expect(parseImageRef("localhost:5000/sp/web:1")).toMatchObject({
      name: "localhost:5000/sp/web",
      tag: "1",
    });
    expect(parseImageRef("localhost:5000/sp/web")?.tag).toBeUndefined();
    expect(parseImageRef("Alpine:3")).toBeNull();
    expect(pinnedImageProblem("alpine:3.24")).toBeNull();
    expect(pinnedImageProblem(`alpine@sha256:${"a".repeat(64)}`)).toBeNull();
    expect(pinnedImageProblem(`alpine:latest@sha256:${"a".repeat(64)}`)).toBeNull();
    expect(pinnedImageProblem("alpine")).toContain("has no tag");
    expect(pinnedImageProblem("alpine:latest")).toContain('uses the tag "latest"');
    expect(pinnedImageProblem("alpine:3.24 ")).toContain("is not an image reference");
  });

  test("memory, ports and targets", () => {
    expect(parseMemory("64m")).toBe(64);
    expect(parseMemory("1g")).toBe(1024);
    expect(parseMemory("64")).toBeNull();
    expect(parseMemory("64MB")).toBeNull();
    expect(parsePortMapping("8080:80")).toEqual({
      hostIp: undefined,
      host: 8080,
      container: 80,
      protocol: "tcp",
    });
    expect(parsePortMapping("127.0.0.1:8081:53/udp")).toMatchObject({
      hostIp: "127.0.0.1",
      host: 8081,
      protocol: "udp",
    });
    expect(parsePortMapping("80")).toBeNull();
    expect(parseTarget("container/sp-web")).toEqual({ kind: "container", name: "sp-web" });
    expect(parseTarget("image/sp/search-api:2")).toEqual({
      kind: "image",
      name: "sp/search-api:2",
    });
    expect(parseTarget("sp-web")).toBeNull();
    expect(parseTarget("pod/sp-web")).toBeNull();
  });

  test("paths into an inspect document", () => {
    expect(parseDataPath("State.Status")).toEqual(["State", "Status"]);
    expect(parseDataPath("Mounts[0].Name")).toEqual(["Mounts", 0, "Name"]);
    expect(parseDataPath('Config.Labels["com.example.team"]')).toEqual([
      "Config",
      "Labels",
      "com.example.team",
    ]);
    expect(parseDataPath('NetworkSettings.Ports["80/tcp"][0].HostIp')).toEqual([
      "NetworkSettings",
      "Ports",
      "80/tcp",
      0,
      "HostIp",
    ]);
    expect(parseDataPath("services.search-api.depends_on")).toEqual([
      "services",
      "search-api",
      "depends_on",
    ]);
    expect(parseDataPath(".State.Status")).toBeNull();
    expect(parseDataPath("State..Status")).toBeNull();
    expect(parseDataPath("State.")).toBeNull();
    expect(parseDataPath("")).toBeNull();
  });

  test("paths a level may name stay inside their folder", () => {
    expect(pathProblem("workspace/search-api/Dockerfile", "workspace")).toBeNull();
    expect(pathProblem("workspace", "workspace")).toContain("must be a path under workspace/");
    expect(pathProblem("/workspace/a", "workspace")).toContain("must be a path under workspace/");
    expect(pathProblem("workspace/../save/progress.json", "workspace")).toContain('no ".."');
    expect(pathProblem("workspace//a", "workspace")).toContain("no empty part");
    expect(pathProblem("workspace/{{player.id}}/a", "workspace")).toContain(
      "cannot hold a template",
    );
    expect(pathProblem("services/search-api", "workspace")).toContain("under workspace/");
  });
});
