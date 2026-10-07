// Scoped index construction; never rewrites working-tree files.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const resume = process.argv.includes('--resume');
const stagedPaths = git('diff', '--cached', '--name-only').trim().split('\n').filter(Boolean);
if (!resume) assert.deepEqual(stagedPaths, [], 'Index must start empty');
const requirementsPath = 'docs-mentor/requisitos/requisitos.json';
const previous = JSON.parse(git('show', `HEAD:${requirementsPath}`));
const working = JSON.parse(readFileSync(requirementsPath, 'utf8'));
const previousIds = new Set(previous.map(r => r.id));
assert.deepEqual(working.filter(r => !previousIds.has(r.id)).map(r => r.id), ['RF-55']);
const selected = working.filter(r => previousIds.has(r.id));
const expected = structuredClone(previous);
expected.find(r => r.id === 'RF-52').tarefas.push('TASK-RF-030');
assert.deepEqual(selected, expected, 'Only RF-52 task backlink belongs to this commit');
const contextPath = 'docs-mentor/contexto.json';
const context = JSON.parse(readFileSync(contextPath, 'utf8'));
const headContext = JSON.parse(git('show', `HEAD:${contextPath}`));
// Requirement statuses are unchanged in this commit: retain their generated HEAD counts.
for (const key of Object.keys(headContext.contagens).filter(k => k.startsWith('requisitos_'))) {
  context.contagens[key] = headContext.contagens[key];
}
const pendingPath = 'docs-mentor/requisitos/pendentes.md';
const pending = readFileSync(pendingPath, 'utf8').split(/\r?\n/).filter(line => !line.startsWith('| `RF-55` |')).join('\n');
const owned = [
  '.gitignore', 'package.json',
  'src/types/autoRouting.ts', 'src/utils/routing/autoRouteAnchors.ts',
  'src/__tests__/utils/routing/autoRouteAnchors.test.ts',
  '__utilidades-back-office__/auto-roteirizacao/README.md',
  '__utilidades-back-office__/auto-roteirizacao/corpus.ts',
  '__utilidades-back-office__/auto-roteirizacao/corpus.test.ts',
  '__utilidades-back-office__/auto-roteirizacao/prepareGraph.ts',
  '__utilidades-back-office__/auto-roteirizacao/anchors.arnes.ts',
  '__utilidades-back-office__/auto-roteirizacao/vitest.corpus.config.ts',
  'docs-mentor/rascunhos/analises/2026-09-07--analise-raciocinio-entregador-ancora-vs-ml.md',
  'docs-mentor/requisitos/implementados.md',
  ...['029', '030', '031', '032', '034'].map(n => `docs-mentor/tarefas/abertas/TASK-RF-${n}.json`),
  'docs-mentor/tarefas/abertas/TASK-TEST-004.json',
  'docs-mentor/tarefas/abertas/TASK-SPIKE-002.json',
  'docs-mentor/tarefas/TASK-RF-030-plano.md',
  'docs-mentor/tarefas/TASK-SPIKE-002-plano.md',
  'docs-mentor/tarefas/backlog.md', 'docs-mentor/tarefas/reserva.md',
  'docs-mentor/tarefas/concluidas/0-indice.md',
  ...['json', 'md'].map(ext => `docs-mentor/tarefas/concluidas/2026-09-10--16h33--TASK-RF-030.${ext}`),
];
if (resume) assert.deepEqual(stagedPaths.sort(), [...owned, requirementsPath].sort(), 'Unexpected staged changes');
else git('add', '--', ...owned);
const entries = [];
for (const [path, content] of [
  [requirementsPath, JSON.stringify(selected, null, 2) + '\n'],
  [contextPath, JSON.stringify(context, null, 2) + '\n'],
  [pendingPath, pending],
]) {
  const hash = execFileSync('git', ['hash-object', '-w', `--path=${path}`, '--stdin'], { input: content, encoding: 'utf8' }).trim();
  entries.push(`100644 ${hash}\t${path}`);
}
execFileSync('git', ['update-index', '--index-info'], { input: entries.join('\n') + '\n', encoding: 'utf8' });
console.log(git('diff', '--cached', '--stat'));
console.log('Scoped index prepared; working-tree RF-55 and unrelated notes unchanged.');
