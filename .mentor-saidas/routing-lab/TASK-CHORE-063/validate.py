"""Da raiz do repositorio: python validate.py --python /venv/bin/python --out /pasta/nova."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
from datetime import datetime, timezone
from urllib.request import urlopen

parser = argparse.ArgumentParser()
parser.add_argument("--python", required=True)
parser.add_argument("--out", required=True)
args = parser.parse_args()
root = Path.cwd()
output = Path(args.out).resolve()
output.mkdir(parents=True, exist_ok=False)
spike = "__utilidades-back-office__/routing-lab/spikes/ortools/spike.test.ts"
client = "__utilidades-back-office__/routing-lab/providers/ortoolsClient.test.ts"
cases = []


def run_case(name, interpreter, expected, marker=None, files=None):
    report = output / f"{name}.json"
    command = ["npm", "run", "test", "--", *(files or [spike, client]),
               "--reporter=default", "--reporter=json", f"--outputFile={report}"]
    env = {**os.environ, "ROUTING_LAB_PYTHON": interpreter,
           "PYTHONNOUSERSITE": "1", "PYTHONPATH": ""}
    start = time.monotonic()
    result = subprocess.run(command, cwd=root, env=env, text=True,
                            capture_output=True, timeout=45)
    log = output / f"{name}.txt"
    log.write_text(result.stdout + result.stderr)
    data = json.loads(report.read_text())
    checks = {"exit_code": result.returncode == expected}
    if marker:
        checks["diagnostic"] = marker in (report.read_text() + result.stdout + result.stderr)
    if expected == 0:
        checks["all_integrations_executed"] = (
            data["numPassedTests"] == 13 and data["numPendingTests"] == 0)
    else:
        http_tests = [a for suite in data["testResults"] for a in suite["assertionResults"]
                      if "Integração Real Local" in " ".join(a["ancestorTitles"])]
        checks["http_integration_not_reported_passed"] = (
            len(http_tests) == 3 and all(a["status"] != "passed" for a in http_tests))
        checks["failed_suite_recorded"] = data["numFailedTestSuites"] > 0
    cases.append({"name": name, "command": command, "python": interpreter,
                  "expected_exit": expected, "actual_exit": result.returncode,
                  "duration_seconds": round(time.monotonic() - start, 3),
                  "passed_tests": data["numPassedTests"],
                  "failed_tests": data["numFailedTests"],
                  "failed_suites": data["numFailedTestSuites"],
                  "pending_tests": data["numPendingTests"], "checks": checks,
                  "report": report.name, "log": log.name})


with tempfile.TemporaryDirectory(prefix="routing-lab-negative-") as directory:
    tmp = Path(directory)
    subprocess.run([args.python, "-m", "venv", "--without-pip", str(tmp / "empty")],
                   check=True, timeout=30)
    run_case("missing-package", str(tmp / "empty/bin/python"), 1, "ORTOOLS_NOT_INSTALLED")
    run_case("missing-executable", str(tmp / "does-not-exist"), 1, "ENOENT")
    failing = tmp / "python-fails"
    failing.write_text("#!/bin/sh\necho intentional-python-failure >&2\nexit 42\n")
    failing.chmod(0o700)
    run_case("process-failure", str(failing), 1, "intentional-python-failure")
    hanging = tmp / "python-hangs"
    hanging.write_text("#!/bin/sh\nexec sleep 20\n")
    hanging.chmod(0o700)
    run_case("process-timeout", str(hanging), 1, "ETIMEDOUT")

    # Controle externo responde health positivo; o teste deve detectar falha no bind proprio.
    stub_code = '''
from http.server import BaseHTTPRequestHandler, HTTPServer
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"ortoolsAvailable": true, "version": "control-stub"}')
    def log_message(self, *args): pass
HTTPServer(("127.0.0.1", 5057), Handler).serve_forever()
'''
    stub = subprocess.Popen([args.python, "-u", "-c", stub_code],
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        for _ in range(50):
            if stub.poll() is not None:
                raise RuntimeError("Controle nao iniciou: " + stub.stderr.read().decode())
            try:
                with urlopen("http://127.0.0.1:5057/health", timeout=0.1) as response:
                    if json.load(response).get("version") == "control-stub":
                        break
            except OSError:
                pass
            time.sleep(0.05)
        else:
            raise RuntimeError("Timeout ao iniciar controle de porta ocupada")
        run_case("occupied-port", args.python, 1, "Address already in use", [client])
        cases[-1]["checks"]["external_process_preserved"] = stub.poll() is None
    finally:
        stub.terminate()
        stub.communicate(timeout=3)

run_case("provisioned-environment", args.python, 0)
sources = [spike, client, ".github/workflows/quality.yml",
           "__utilidades-back-office__/routing-lab/requirements-ortools.txt",
           ".mentor-saidas/routing-lab/TASK-CHORE-063/validate.py"]
summary = {
    "generated_at": datetime.now(timezone.utc).isoformat(),
    "scope": "Harness Python/HTTP; nao certifica todo o solver ou CI remota",
    "python_version": subprocess.check_output([args.python, "--version"], text=True).strip(),
    "node_version": subprocess.check_output(["node", "--version"], text=True).strip(),
    "dependencies": subprocess.check_output([args.python, "-m", "pip", "freeze"], text=True).splitlines(),
    "source_sha256": {p: hashlib.sha256((root / p).read_bytes()).hexdigest() for p in sources},
    "cases": cases,
    "all_checks_passed": all(all(case["checks"].values()) for case in cases),
}
(output / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n")
print(json.dumps(summary, ensure_ascii=False, indent=2))
raise SystemExit(0 if summary["all_checks_passed"] else 1)
