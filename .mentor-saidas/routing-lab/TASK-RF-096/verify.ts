import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { generateScenario } from "../../../__utilidades-back-office__/routing-lab/core/scenarioGenerator";
import { LabRegistry } from "../../../__utilidades-back-office__/routing-lab/core/registry";
import { createRecipeSnapshot } from "../../../__utilidades-back-office__/routing-lab/core/recipe";
import { PRESET_VEHICLE_DISTANCE } from "../../../__utilidades-back-office__/routing-lab/formulas/presets";
import { runLabCli } from "../../../__utilidades-back-office__/routing-lab/node/run";
import { handleWorkerMessage, setPostMessageForTest } from "../../../__utilidades-back-office__/routing-lab/browser/lab.worker";
import type { LabWorkerResponse } from "../../../__utilidades-back-office__/routing-lab/browser/workerProtocol";

const generated = generateScenario({
  format: "eu-roteirizo/lab-generator/v1",
  coordinateFormat: "lat-lng",
  coordinateUnits: "degrees",
  distanceUnits: "meters",
  seed: 42,
  id: "c1-replay",
  title: "C1 replay",
  layout: { kind: "line", addressCount: 3, packageCount: 5, origin: { lat: -22.98, lng: -43.21 }, spacingMeters: 100 },
});
const scenario = generated.artifact.scenario;
const template = new LabRegistry().getRecipe("imported-order-individual")!;
const variant = { ...createRecipeSnapshot(template), id: "c1-variant", templateId: template.id, revision: 7 };
const shared = {
  scenario,
  customRecipes: [variant, { ...variant, id: "unselected", revision: 8 }],
  recipeIds: [variant.id],
  formula: PRESET_VEHICLE_DISTANCE,
  seed: 42,
  captureDecisionTrace: true,
  endpoints: { start: { kind: "fixedDelivery" as const, deliveryId: scenario.deliveries[2].id }, end: { kind: "returnToOrigin" as const } },
  assumptions: { walkingSpeedMps: 1.3, stopOverheadSeconds: 4 },
  budget: { maxOperations: 5000, maxSteps: 100 },
};
const outputDir = mkdtempSync(join(tmpdir(), "c1-replay-"));
const responses: LabWorkerResponse[] = [];
try {
  const cli = await runLabCli({ ...shared, runId: "c1-cli-replay", outputDir });
  setPostMessageForTest((r) => responses.push(r));
  await handleWorkerMessage({ type: "START_RUN", payload: { ...shared, runId: "c1-worker-replay", roadGraphFingerprint: cli.roadGraphFingerprint } });
  const completion = responses.find((r) => r.type === "RUN_COMPLETED");
  assert(completion?.type === "RUN_COMPLETED");
  const worker = completion.manifest;
  assert.equal(cli.attempts.length, 1);
  assert.equal(cli.attempts[0].recipeSnapshot?.revision, 7);
  assert.deepEqual(cli.attempts[0].recipeSnapshot, worker.attempts[0].recipeSnapshot);
  assert.deepEqual(cli.attempts[0].metrics, worker.attempts[0].metrics);
  assert.deepEqual(cli.attempts[0].routeSequence, worker.attempts[0].routeSequence);
  assert.deepEqual(cli.endpoints, worker.endpoints);
  assert.equal(cli.deliveryCount, 3);
  assert.equal(cli.packageCount, 5);
  writeFileSync(
    new URL("./parity.json", import.meta.url),
    JSON.stringify(
      {
        controls: { deliveryCount: 3, packageCount: 5, selectedCount: 1, revision: 7 },
        shared,
        cli,
        worker,
        checksPassed: true,
        scope: "Node process with worker handler; no live OSM, browser UI or HTTP certification",
      },
      null,
      2
    ) + "\n"
  );
} finally {
  setPostMessageForTest(null);
  rmSync(outputDir, { recursive: true, force: true });
}
