"""Inject one defect at a time; require an assertion failure; restore exact source bytes."""
from pathlib import Path
import json, subprocess
root = Path(__file__).resolve().parents[3]
source = root / '__utilidades-back-office__/routing-lab/core/executionConfiguration.ts'
original = source.read_bytes()
cases = {
 'ignore-selection': ('const selected = input.recipeIds ?? [...variants.keys()];', 'const selected = variants.size ? [...variants.keys()] : input.recipeIds ?? [];'),
 'lose-revision': ('revision: snapshot.revision,', 'revision: base.revision,'),
 'silent-formula-fallback': ('const formula = input.formula ?? (input.formulaId ? registry.getFormula(input.formulaId) : PRESET_MODELED_TIME);', 'const formula = input.formula ?? (input.formulaId ? registry.getFormula(input.formulaId) : PRESET_MODELED_TIME) ?? PRESET_MODELED_TIME;'),
}
results = []
try:
 for name, (before, after) in cases.items():
  text = original.decode()
  assert text.count(before) == 1, (name, 'mutation target must match exactly once')
  source.write_text(text.replace(before, after))
  result = subprocess.run(['node', 'node_modules/vitest/vitest.mjs', 'run', '__utilidades-back-office__/routing-lab/node/run.test.ts', '__utilidades-back-office__/routing-lab/core/executionConfiguration.test.ts'], cwd=root, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
  (Path(__file__).parent / (name + '.txt')).write_text(result.stdout)
  detected = result.returncode == 1 and 'AssertionError' in result.stdout and 'Failed Tests' in result.stdout
  results.append({'mutation': name, 'exitCode': result.returncode, 'detectedByAssertion': detected})
  assert detected, (name, result.stdout[-2000:])
finally:
 source.write_bytes(original)
 assert source.read_bytes() == original
 (Path(__file__).parent / 'sensitivity.json').write_text(json.dumps({'results': results, 'sourceRestoredExactly': True}, indent=2) + '\n')
