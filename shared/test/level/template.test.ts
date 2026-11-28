import { describe, expect, test } from "vitest";

import {
  renderDeep,
  renderTemplate,
  TemplateError,
  templateUses,
  type TemplateContext,
} from "../../src/index.js";
import { templateProblem } from "../../src/level/template.js";

const context: TemplateContext = {
  player: { name: "Asha", id: "p-7" },
  plant: { booking: "SP-4F2K9Q" },
  port: { "8080": 24100 },
};

describe("templates", () => {
  test("the four forms are filled in", () => {
    expect(renderTemplate("{{player.name}} ({{player.id}})", context)).toBe("Asha (p-7)");
    expect(renderTemplate("id {{plant.booking}}", context)).toBe("id SP-4F2K9Q");
    expect(renderTemplate("http://localhost:{{port.8080}}/", context)).toBe(
      "http://localhost:24100/",
    );
    expect(renderTemplate("{{ player.name }}", context)).toBe("Asha");
  });

  test.each([
    "docker inspect --format '{{.State.Status}}' sp-web",
    "docker ps --format '{{json .}}'",
    "{{range .Mounts}}{{.Name}}{{end}}",
    "{{if .State.Running}}up{{else}}down{{end}}",
    "docker info -f '{{ .DriverStatus }}'",
    "push: ${{ github.event_name != 'pull_request' }}",
    "username: ${{ vars.DOCKERHUB_USERNAME }}",
    'pg_isready -U $${POSTGRES_USER} and {"a":{"b":1}}',
  ])("Docker's and GitHub's own braces are left alone: %s", (text) => {
    expect(templateUses(text)).toEqual([]);
    expect(renderTemplate(text, context)).toBe(text);
  });

  test("every use is found, with where it starts", () => {
    expect(templateUses("a {{player.name}} b {{plant.x}}")).toEqual([
      { name: "player.name", index: 2 },
      { name: "plant.x", index: 20 },
    ]);
  });

  test("a bare name that is not a variable is a problem at validation time", () => {
    const known = { plants: ["booking"], ports: [8080] };
    expect(templateProblem("player.name", known)).toBeNull();
    expect(templateProblem("plant.booking", known)).toBeNull();
    expect(templateProblem("port.8080", known)).toBeNull();
    expect(templateProblem("player.nmae", known)).toContain("unknown template variable");
    expect(templateProblem("plant.other", known)).toContain("this level plants: booking");
    expect(templateProblem("port.8081", known)).toContain("needs.ports lists: 8080");
    expect(templateProblem("playername", known)).toContain("unknown template variable");
    expect(templateProblem("plant.booking.id", known)).toContain("unknown template variable");
  });

  test("a variable with no value throws instead of reaching the learner", () => {
    expect(() => renderTemplate("{{plant.missing}}", context)).toThrow(TemplateError);
    expect(() => renderTemplate("{{port.9}}", context)).toThrow("no value for {{port.9}}");
    expect(() => renderTemplate("{{plant.constructor}}", context)).toThrow(TemplateError);
  });

  test("renderDeep fills every string of a structure and leaves the original alone", () => {
    const original = Object.freeze({
      text: "Hi {{player.name}}",
      list: Object.freeze(["{{plant.booking}}", 7, null, true]),
      inner: Object.freeze({ url: "http://localhost:{{port.8080}}" }),
    });
    expect(renderDeep(original, context)).toEqual({
      text: "Hi Asha",
      list: ["SP-4F2K9Q", 7, null, true],
      inner: { url: "http://localhost:24100" },
    });
    expect(original.text).toBe("Hi {{player.name}}");
  });
});
