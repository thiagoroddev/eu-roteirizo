import { readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { parseRawSpreadsheet, parseScenarioJson } from "../../../__utilidades-back-office__/routing-lab/browser/scenarioImport";
import { loadScenarioFromJson } from "../../../__utilidades-back-office__/routing-lab/node/corpusAdapter";
import { loadRoadGraphFromJson } from "../../../__utilidades-back-office__/routing-lab/node/snapshotAdapter";
import { shortestPath } from "../../../__utilidades-back-office__/routing-lab/node/oracles";
import { computeRoadGraphFingerprint } from "../../../__utilidades-back-office__/routing-lab/core/manifest";
const base = ".mentor-saidas/routing-lab/TASK-RF-095/";
const result: Record<string, unknown> = {};
for (const name of ["control", "both", "none"]) {
  const path = base + name + "/";
  const json = readFileSync(path + "scenario.json", "utf8");
  const scenario = loadScenarioFromJson(path + "scenario.json");
  assert.deepEqual(parseScenarioJson(json).scenario, scenario);
  const fromXlsx = parseRawSpreadsheet(readFileSync(path + "romaneio.xlsx")).scenario;
  assert.equal(fromXlsx.deliveries.length, 3);
  const packages = (s: typeof scenario) => s.deliveries.flatMap((d) => d.packages.map((p) => [p.trackingNumber, p.addressRaw, p.locationType])).sort();
  assert.deepEqual(packages(fromXlsx), packages(scenario));
  assert.equal(fromXlsx.deliveries.flatMap((d) => d.packages).length, 5);
  const summary = JSON.parse(readFileSync(path + "summary.json", "utf8"));
  for (const file of summary.files)
    assert.equal(
      createHash("sha256")
        .update(readFileSync(path + file.name))
        .digest("hex"),
      file.sha256
    );
  const graph = loadRoadGraphFromJson(path + "graph.json");
  const forward = shortestPath(graph, "1", "3");
  const reverse = shortestPath(graph, "3", "1");
  assert.equal(forward.status, name === "none" ? "unreachable" : "optimal");
  assert.equal(reverse.status, name === "both" ? "optimal" : "unreachable");
  result[name] = {
    addressCount: 3,
    packageCount: 5,
    xlsxRoundTrip: "verified",
    uiNodeImport: "equal",
    filesHashes: "verified",
    forward,
    reverse,
    generatedGraphHash: scenario.snapshotHash,
    existingRunGraphFingerprint: computeRoadGraphFingerprint(graph),
  };
}
const fingerprints = Object.values(result).map((value) => (value as { existingRunGraphFingerprint: string }).existingRunGraphFingerprint);
result.existingFingerprintLimitation = {
  observedSameForThreeTopologies: new Set(fingerprints).size === 1,
  scope: "Existing core/manifest.ts hashes only coordinates; direction/access/edge changes need coverage in C/D. Generator hash includes the complete serialized synthetic graph.",
};
writeFileSync(base + "verification.json", JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result));
