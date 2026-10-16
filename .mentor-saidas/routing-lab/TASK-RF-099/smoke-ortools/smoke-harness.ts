import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runLabCli } from "../../../../__utilidades-back-office__/routing-lab/node/run";

describe("RF-099 local OR-Tools smoke evidence", () => {
  it("captures request and response bodies from the local solver for both recipes", async () => {
    const manifest = await runLabCli({
      runId: "rf099-smoke-ortools",
      scenarioPath: ".mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/scenario-normal-open.json",
      motor: "local",
      recipeIds: ["ortools-individual-v1", "ortools-grouped-v1"],
      outputDir: ".mentor-saidas/routing-lab/TASK-RF-099/smoke-ortools",
    });
    expect(manifest.status).toBe("completed");
    const events = readFileSync(".mentor-saidas/routing-lab/TASK-RF-099/smoke-ortools/events.ndjson", "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    const requests = events.filter((event) => event.type === "provider.request" && event.data.providerId === "ortools");
    const responses = events.filter((event) => event.type === "provider.response" && event.data.providerId === "ortools");
    expect(requests).toHaveLength(2);
    expect(responses).toHaveLength(2);
    expect(requests.every((event) => event.data.path === "/solve" && event.data.requestBody && event.data.requestHash)).toBe(true);
    expect(responses.every((event) => event.data.ok && event.data.responseBodyCaptured && event.data.responseBody && event.data.responseHash)).toBe(true);
    expect(requests.map((event) => event.data.attemptId)).toEqual(responses.map((event) => event.data.attemptId));
    expect(events.map((event) => event.sequence)).toEqual(events.map((_, index) => index + 1));
  }, 60_000);
});
