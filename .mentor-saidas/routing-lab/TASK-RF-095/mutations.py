from pathlib import Path
import json, os, subprocess
root = Path(__file__).resolve().parents[3]
os.chdir(root)
env = dict(os.environ)
lab = "__utilidades-back-office__/routing-lab/"
cases = [
    ("drop-packages", "browser/exportSpreadsheet.ts", "return delivery.packages.map((pkg)", "return delivery.packages.slice(0, 1).map((pkg)", "browser/exportSpreadsheet.test.ts"),
    ("wrong-way-edge", "core/scenarioGenerator.ts", 'if (config.graph.direction === "both") add(to, from);', 'if (config.graph.direction !== "none") add(to, from);', "core/scenarioGenerator.test.ts"),
    ("drop-endpoints", "node/corpusAdapter.ts", "return parseGeneratedArtifact(parsed).scenario;", 'return { ...parseGeneratedArtifact(parsed).scenario, endpoints: { start: { kind: "free" }, end: { kind: "free" } } };', "node/generate.test.ts"),
    ("allow-radians", "core/scenarioGenerator.ts", 'config.coordinateUnits !== "degrees" || ', "", "core/scenarioGenerator.test.ts"),
]
results = []
for name, source, original, mutation, test in cases:
    target = root / lab / source
    saved = target.read_bytes()
    assert original in saved.decode(), name
    try:
        target.write_text(saved.decode().replace(original, mutation, 1))
        process = subprocess.run([str(root / "node_modules/.bin/vitest"), "run", lab + test], env=env,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60)
        text = process.stdout.decode()
        (base := root / ".mentor-saidas/routing-lab/TASK-RF-095").joinpath(name + ".txt").write_text(text)
        # Require an assertion failure, not missing runtime or failed imports.
        detected = process.returncode == 1 and "AssertionError" in text and "Failed Tests" in text
        results.append({"mutation": name, "file": lab + source, "test": lab + test,
            "exitCode": process.returncode, "assertionDetected": detected})
    finally:
        target.write_bytes(saved)
    assert target.read_bytes() == saved
out = root / ".mentor-saidas/routing-lab/TASK-RF-095/sensitivity.json"
out.write_text(json.dumps({"allMutationsDetected": all(r["assertionDetected"] for r in results), "cases": results}, indent=2) + "\n")
print(out.read_text())
assert len(results) == 4 and all(r["assertionDetected"] for r in results)
