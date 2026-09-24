# AUD-006 · dossie de auditoria

Voce e o **auditor**. Voce nao escreveu este codigo e nao vai corrigi-lo.
Seu unico poder e **reprovar**. Voce **nao abre tarefa**: quem decide o que vira trabalho e o humano.

## O escopo, e por que ele e fechado

Voce ve o que esta neste arquivo: o registro de cada tarefa, o diff de cada uma e os requisitos citados.
**Nao leia o resto do repositorio.** A regra 5 abaixo empurra voce a achar alguma coisa; solta no
repositorio inteiro, ela vira maquina de gerar trabalho, que foi o que matou o pacote anterior.

## Cinco regras

1. **Nao confie no que a tarefa afirma ter feito. Verifique no diff.**
2. Gate sem evidencia e `NÃO EXECUTADO`, nunca `APROVADO`.
3. Criterio de aceite sem teste ou verificacao reproduzivel e criterio **nao verificado**. "Validado visualmente" sem passos nao conta.
4. Mudanca em calculo, persistencia ou migracao de esquema **exige revisao humana**: assinale, nao aprove sozinho.
5. **Calibracao:** uma auditoria que aprova tudo esta quebrada. Se nao achou nada, declare **o que verificou e o que nao conseguiu verificar** — a lista de nao-verificado e a parte mais util do relatorio.

## Tres niveis. O criterio e classe de falsidade, nao tema

Erro de estilo em codigo de seguranca nao bloqueia; criterio de aceite contradito num botao bloqueia.

| Nivel | O que e |
| :-- | :-- |
| `bloqueia` | o diff contradiz um criterio declarado · gate sem evidencia · seguranca · dado pessoal exposto · performance com impacto de usuario · requisito ausente ou contradito · gate que existe e nao checa nada · toca calculo, persistencia ou migracao sem revisao humana |
| `recomendacao` | funciona, da para ficar melhor |
| `observacao` | fica anotado, nao pede acao |

## O lote

Cada tarefa traz o proprio diff: os commits com o ID dela no titulo. Trabalho de outra tarefa nao entra.
Ate: `79aaefa4022d7cf8ead2105bbb4ac3093995ba08`

Ficaram para a proxima auditoria, porque o dossie chegou ao teto: TASK-CHORE-028, TASK-RF-047, TASK-RF-048, TASK-RF-049, TASK-RF-050, TASK-RF-051, TASK-RF-052, TASK-RF-053, TASK-RF-054, TASK-RF-055, TASK-RF-056, TASK-RF-057, TASK-RF-058, TASK-RF-060, TASK-CHORE-029, TASK-CHORE-030.

### TASK-BG-024 · Agrupar automaticamente enderecos no raio ao editar parada e salvar

`BG` · cerimonia Standard · esforco P/P · origem: titulo-autossuficiente

**Criterios de aceite, e o teste que cada um nomeia:**

- Ao aumentar o raio em parada em edicao, novos enderecos livres dentro do raio sao incluidos no rascunho com ordem recalculada
  → teste: `src/__tests__/utils/routing/builder.test.ts > SET_DRAFT_RADIUS engloba automaticamente novos enderecos ao expandir e remove ao reduzir`
- Ao salvar a parada apos aumentar o raio na edicao, a parada persistida mantem os novos enderecos englobados no novo raio
  → teste: `src/__tests__/pages/MapPage.test.tsx > ao editar parada e aumentar raio salva novos enderecos englobados`

**Declarou mudar:**

- src/utils/routing/builder.ts - SET_DRAFT_RADIUS engloba automaticamente novos enderecos livres ao aumentar o raio e remove ao diminuir
- src/__tests__/utils/routing/builder.test.ts - testes unitarios de inclusao automatica e reducao de raio em SET_DRAFT_RADIUS
- src/__tests__/pages/MapPage.test.tsx - teste de integracao de edicao de parada com aumento de raio e salvamento

**Gates:**

| gate | rotulo | vermelho antes | saida | motivo/ressalva |
| :-- | :-- | :-- | --: | :-- |
| tipos | APROVADO | — | 0 | — |
| lint | APROVADO | — | 0 | — |
| testes | APROVADO | dispensado (16/09/26 22:45) | 0 | TDD executado com falha comprovada no teste unitario antes da correcao do reducer |
| build | APROVADO | — | 0 | — |
| validacao_manual | APROVADO | — | — | Validado pelo usuario no mapa: ao editar parada e aumentar raio para 50m inclui 4 enderecos e ao reduzir para 30m remove, persistindo corretamente ao salvar |

**Riscos declarados:** baixo risco local: alteracao delimitada no reducer puro, blindada por testes unitarios e de integracao

**O diff da tarefa:**

1 commit(s): `d81bb53` fix(TASK-BG-024): englobar automaticamente enderecos no raio ao editar parada e salvar (#62)

| arquivo | linhas | fora da revisao |
| :-- | --: | :-- |
| `.mentor/scripts/cmd-tarefa.ts` | 4 | — |
| `AGENTS.md` | 2 | — |
| `docs-mentor/contexto.json` | 2 | vista gerada |
| `docs-mentor/melhorias-do-pacote.md` | 2 | nota |
| `docs-mentor/patches-do-pacote.json` | 4 | — |
| `docs-mentor/tarefas/concluidas/0-indice.md` | 1 | registro do mentor |
| `docs-mentor/tarefas/concluidas/2026-09-16--22h45--TASK-BG-024--estudo-humano.md` | 119 | registro do mentor |
| `docs-mentor/tarefas/concluidas/2026-09-16--22h45--TASK-BG-024.json` | 171 | registro do mentor |
| `docs-mentor/tarefas/recusas.jsonl` | 2 | registro do mentor |
| `src/__tests__/pages/MapPage.test.tsx` | 29 | — |
| `src/__tests__/utils/routing/builder.test.ts` | 26 | — |
| `src/utils/routing/builder.ts` | 42 | — |

```diff
# d81bb53 · fix(TASK-BG-024): englobar automaticamente enderecos no raio ao editar parada e salvar (#62)
diff --git a/src/__tests__/pages/MapPage.test.tsx b/src/__tests__/pages/MapPage.test.tsx
index 452c0c8..7182034 100644
--- a/src/__tests__/pages/MapPage.test.tsx
+++ b/src/__tests__/pages/MapPage.test.tsx
@@ -1706,6 +1706,35 @@ describe("MapPage (focus screen)", () => {
     expect(screen.queryByText(UI_LABELS.MAP_PANEL.VEHICLE_STOP_BADGE)).not.toBeInTheDocument();
   });
 
+  it("ao editar parada e aumentar raio salva novos enderecos englobados", () => {
+    startRoteiroFlow();
+    // Cria P1 reduzindo o raio para 10m para conter apenas p1 (Rua Mapa, 10); p2 (~17m) fica livre
+    fireEvent.click(screen.getByRole("button", { name: "stub-first-point-tap" }));
+    fireEvent.click(screen.getByRole("button", { name: DRAFT_LABELS.RADIUS_DECREASE }));
+    fireEvent.click(screen.getByRole("button", { name: DRAFT_LABELS.RADIUS_DECREASE }));
+    fireEvent.click(screen.getByRole("button", { name: POINT_LABELS.CREATE_STOP }));
+
+    expect(screen.getByText("P1")).toBeInTheDocument();
+    expect(screen.getByText("1 endereço")).toBeInTheDocument();
+    expect(screen.getByText(OVERVIEW_LABELS.PERCENT(1 / 3))).toBeInTheDocument();
+
+    // Clica em Editar para reabrir P1 como rascunho
+    fireEvent.click(screen.getByRole("button", { name: UI_LABELS.MAP_PANEL.ROTEIRO_STOP.EDIT }));
+    expect(screen.getByText("1 endereço")).toBeInTheDocument();
+
+    // Aumenta o raio de 10m para 20m: p2 (~17m) e englobado automaticamente
+    fireEvent.click(screen.getByRole("button", { name: DRAFT_LABELS.RADIUS_INCREASE }));
+    expect(screen.getByText("2 endereços")).toBeInTheDocument();
+
+    // Salva a parada comitada
+    fireEvent.click(screen.getByRole("button", { name: DRAFT_LABELS.SAVE }));
+
+    // A parada P1 persistida contem os 2 enderecos englobados e o progresso sobe para 67%
+    expect(screen.getByText("P1")).toBeInTheDocument();
+    expect(screen.getByText("2 endereços")).toBeInTheDocument();
+    expect(screen.getByText(OVERVIEW_LABELS.PERCENT(2 / 3))).toBeInTheDocument();
+  });
+
   it("shows the error state when the manifest cannot be reopened", () => {
     uploaderState.routes = null;
     uploaderState.error = UI_LABELS.FILE_UPLOADER.MANIFEST_NOT_FOUND;
# d81bb53 · fix(TASK-BG-024): englobar automaticamente enderecos no raio ao editar parada e salvar (#62)
diff --git a/src/__tests__/utils/routing/builder.test.ts b/src/__tests__/utils/routing/builder.test.ts
index c619986..6ef3cb5 100644
--- a/src/__tests__/utils/routing/builder.test.ts
+++ b/src/__tests__/utils/routing/builder.test.ts
@@ -258,12 +258,26 @@ describe("stop draft lifecycle", () => {
     expect(run(committed, { type: "OPEN_STOP_DRAFT", seedPointId: "b", suggestedVehicleStop: { lat: b.lat, lng: b.lng } })).toBe(committed);
   });
 
-  it("the radius only derives candidates (they never join by themselves)", () => {
-    const state = openDraftOnA(initial());
-    expect(draftCandidateIds(state)).toEqual(["b", "e"]);
-    expect(state.draft?.pointIds).toEqual(["a"]);
-    const wider = run(state, { type: "SET_DRAFT_RADIUS", radiusMeters: 60 });
-    expect(draftCandidateIds(wider)).toEqual(["b", "c", "e"]);
+  it("SET_DRAFT_RADIUS engloba automaticamente novos enderecos ao expandir e remove ao reduzir", () => {
+    // Reabre uma parada existente com a e b (raio 30 m)
+    const withStop = withStopAB(initial());
+    const editing = run(withStop, { type: "REOPEN_STOP", stopId: "stop_a" });
+    expect(editing.draft?.pointIds).toEqual(["a", "b"]);
+
+    // Expandir para 60 m engloba c (~56 m) e e (~15 m), que estao livres
+    const wider = run(editing, { type: "SET_DRAFT_RADIUS", radiusMeters: 60 });
+    expect(wider.draft?.pointIds).toEqual(["a", "e", "c", "b"]);
+    expect(wider.draft?.radiusMeters).toBe(60);
+
+    // Reduzir de volta para 30 m remove c (que ficou alem dos 30 m)
+    const narrower = run(wider, { type: "SET_DRAFT_RADIUS", radiusMeters: 30 });
+    expect(narrower.draft?.pointIds).toEqual(["a", "e", "b"]);
+
+    // Ao salvar (COMMIT_STOP), a parada comitada mantem os pontos englobados
+    const committed = run(wider, { type: "COMMIT_STOP" });
+    const stopA = committed.stops.find((s) => s.id === "stop_a");
+    expect(stopA?.pointIds).toEqual(["a", "e", "c", "b"]);
+    expect(stopA?.radiusMeters).toBe(60);
   });
 
   it("TOGGLE_DRAFT_POINT opts a candidate in (re-sweeping the order) and out", () => {
# d81bb53 · fix(TASK-BG-024): englobar automaticamente enderecos no raio ao editar parada e salvar (#62)
diff --git a/src/utils/routing/builder.ts b/src/utils/routing/builder.ts
index 5de9afc..463cbed 100644
--- a/src/utils/routing/builder.ts
+++ b/src/utils/routing/builder.ts
@@ -226,8 +226,46 @@ export const routeBuilderReducer = (state: RouteBuilderState, action: RouteBuild
     }
 
     case "SET_DRAFT_RADIUS": {
-      if (!state.draft) return state;
-      return { ...state, draft: { ...state.draft, radiusMeters: Math.max(0, action.radiusMeters) } };
+      const { draft } = state;
+      if (!draft) return state;
+      const newRadius = Math.max(0, action.radiusMeters);
+      const oldRadius = draft.radiusMeters;
+      const seed = state.points.find((p) => p.id === draft.seedPointId);
+      if (!seed) return { ...state, draft: { ...draft, radiusMeters: newRadius } };
+
+      const assignedElsewhere = idsAssignedElsewhere(state.stops, draft.stopId);
+      const ignoredSet = new Set(state.ignoredPointIds);
+
+      let updatedPointIds = [...draft.pointIds];
+
+      if (newRadius > oldRadius) {
+        // Engloba novos candidatos livres dentro do raio expandido
+        const inNewRadius = pointsWithinRadius(seed, state.points, newRadius).filter((p) => !assignedElsewhere.has(p.id) && !ignoredSet.has(p.id) && !updatedPointIds.includes(p.id));
+        updatedPointIds = [...updatedPointIds, ...inNewRadius.map((p) => p.id)];
+      } else if (newRadius < oldRadius) {
+        // Ao reduzir o raio, remove os pontos que estavam no raio anterior mas ficaram além do novo raio
+        updatedPointIds = updatedPointIds.filter((id) => {
+          if (id === draft.seedPointId) return true;
+          const point = state.points.find((p) => p.id === id);
+          if (!point) return false;
+          const dist = haversine(seed, point);
+          if (dist > newRadius && dist <= oldRadius) {
+            return false;
+          }
+          return true;
+        });
+      }
+
+      const updatedDraft: StopDraft = {
+        ...draft,
+        radiusMeters: newRadius,
+        pointIds: updatedPointIds,
+      };
+
+      return {
+        ...state,
+        draft: resweepDraft(state, updatedDraft),
+      };
     }
 
     case "TOGGLE_DRAFT_POINT": {
# d81bb53 · fix(TASK-BG-024): englobar automaticamente enderecos no raio ao editar parada e salvar (#62)
diff --git a/.mentor/scripts/cmd-tarefa.ts b/.mentor/scripts/cmd-tarefa.ts
index e10c0bc..ead3aa2 100644
--- a/.mentor/scripts/cmd-tarefa.ts
+++ b/.mentor/scripts/cmd-tarefa.ts
@@ -1267,9 +1267,9 @@ export function finalizar(id: string, flags: Flags = {}): void {
   tarefa.concluida_em = agora().log
 
   const base = `${agora().nome}--${tarefa.id}`
-  tarefa.narrativa = `${base}.md`
+  tarefa.narrativa = `${base}--estudo-humano.md`
   escreverJson(`${c.concluidas}/${base}.json`, tarefa)
-  renameSync(narrativa, `${c.concluidas}/${base}.md`)
+  renameSync(narrativa, `${c.concluidas}/${base}--estudo-humano.md`)
   rmSync(caminho)
 
   // O vinculo requisito <-> tarefa e gravado aqui, nunca pela IA.
# d81bb53 · fix(TASK-BG-024): englobar automaticamente enderecos no raio ao editar parada e salvar (#62)
diff --git a/AGENTS.md b/AGENTS.md
index 00a14ee..d94c8aa 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -1,3 +1,5 @@
 Antes de qualquer outra coisa, leia `.mentor/nucleo.md`.
 
+Regra de Contexto e Tokens: Arquivos com sufixo `--estudo-humano.md` (em `docs-mentor/tarefas/concluidas/`) contêm o planejamento rico voltado para estudo humano. IAs NUNCA devem carregar ou ler esses arquivos por padrão. Para histórico e contexto, consulte os arquivos `.json` ou execute comandos do Mentor. A única exceção é se o usuário pedir explicitamente para investigar o design original de uma regressão.
+
 Problema no proprio mentor-agent: corrija no `.mentor/` deste projeto e registre em `docs-mentor/melhorias-do-pacote.md`, seguindo a regra do topo desse arquivo.
# d81bb53 · fix(TASK-BG-024): englobar automaticamente enderecos no raio ao editar parada e salvar (#62)
diff --git a/docs-mentor/patches-do-pacote.json b/docs-mentor/patches-do-pacote.json
index b0c90bf..49918c5 100644
--- a/docs-mentor/patches-do-pacote.json
+++ b/docs-mentor/patches-do-pacote.json
@@ -86,10 +86,10 @@
       "arquivo": "scripts/cmd-tarefa.ts",
       "versao_base": "0.12.0",
       "digest_base": "5ea2e9b95009767b",
-      "digest_local": "8365fbcbec3895f4",
+      "digest_local": "f87df6cd11e145d9",
       "tarefa_ref": "TASK-CHORE-027",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "16/09/26 23:52"
     },
     {
       "arquivo": "scripts/cmd-verificar.ts",
```

### TASK-RF-046 · Ordenar romaneios salvos pelo uso mais recente (importar, abrir rota no Sumario ou mapa, editar roteiro)

`RF` · cerimonia Standard · esforco P/M · origem: RF-60

**Criterios de aceite, e o teste que cada um nomeia:**

- Importar um romaneio grava seu timestamp de uso (lastUsedAt) e o posiciona no topo da lista ordenada
  → teste: `src/__tests__/services/manifestStorage.test.ts > salva um romaneio e registra lastUsedAt no topo`
- Reimportar o mesmo arquivo atualiza seu timestamp de uso (lastUsedAt) e o coloca no topo da lista, preservando id e dados originais
  → teste: `src/__tests__/services/manifestStorage.test.ts > reimportar duplicata atualiza lastUsedAt e reposiciona no topo`
- Abrir qualquer rota de um romaneio via loadManifest atualiza seu timestamp de uso no manifesto
  → teste: `src/__tests__/hooks/useRouteUploader.test.ts > loadManifest atualiza o timestamp de uso do romaneio`
- Editar e salvar o roteiro de uma rota via saveRoteiro atualiza o timestamp de uso do romaneio pai
  → teste: `src/__tests__/services/routeStorage.test.ts > saveRoteiro atualiza o timestamp de uso do romaneio pai`
- listManifests ordena do uso mais recente para o mais antigo; romaneios sem registro de uso mantem fallback ordenado por importedAt
  → teste: `src/__tests__/services/manifestStorage.test.ts > lista ordenando por lastUsedAt desc com fallback para importedAt`

**Pedido e alternativas (a solucao sugerida pelo humano e' hipotese):**

- pedido original: opcao B. (progresso logico orientado a dados: TASK-RF-046 -> TASK-RF-047 -> TASK-RF-048)
- solucao sugerida: lastUsedAt por romaneio (store propria no IndexedDB de romaneios); fallback importedAt
- alternativa: Armazenar lastUsedAt diretamente dentro do objeto ManifestRecord na store manifests → pegaria o caso: Sim, mas obrigaria a ler e regravar o ArrayBuffer de 10MB do arquivo bruto a cada toque/edicao, gerando alto I/O e degradando a performance no dispositivo movel. · custo: Baixo esforco inicial, mas alto custo de I/O e latencia perceptivel.
- alternativa: Store dedicada leve manifestUsage (id -> lastUsedAt) no IndexedDB eu-roteirizo-manifests → pegaria o caso: Sim, permite escrita O(1) de uma string curta sem encostar nos bytes do arquivo, preservando performance e isolamento de esquema. · custo: Minimo: bump DB_VERSION para 3, store com inline key id e lastUsedAt.

**Declarou mudar:**

- src/types/manifest.ts - adiciona campo lastUsedAt opcional em ManifestMeta
- src/services/manifestStorage.ts - adiciona store manifestUsage, touchManifestUsage, e atualiza listManifests, saveManifest, saveStandaloneManifest, deleteManifest e clearManifests
- src/hooks/useRouteUploader.ts - aciona touchManifestUsage em loadManifest
- src/services/routeStorage.ts - aciona touchManifestUsage em saveRoteiro
- src/__tests__/services/manifestStorage.test.ts - testes de lastUsedAt, reimportacao duplicada, fallback para importedAt e ordenacao
- src/__tests__/hooks/useRouteUploader.test.ts - teste de atualizacao de uso em loadManifest
- src/__tests__/services/routeStorage.test.ts - teste de atualizacao de uso do romaneio em saveRoteiro
- src/pages/HomePage.tsx - tratamento de importRouteFile com logs e finally
- src/pages/RoutesPage.tsx - logs de carregamento e protecao no useEffect

**Gates:**

| gate | rotulo | vermelho antes | saida | motivo/ressalva |
| :-- | :-- | :-- | --: | :-- |
| tipos | APROVADO | — | 0 | — |
| lint | APROVADO | — | 0 | — |
| testes | APROVADO | dispensado (17/09/26 08:03) | 0 | cobertura por mutacao comprovada nos testes de ordenacao e persistencia de lastUsedAt |
| build | APROVADO | — | 0 | — |
| validacao_manual | APROVADO | — | — | Testado no navegador importando romaneio e abrindo rota no Sumario; a lista de romaneios salvos reordena corretamente priorizando o uso mais recente e mantendo os anteriores. |

**Riscos declarados:** Possivel regressao em testes unitarios que mockam storage ou esperavam ordem exclusivamente por importedAt.

**O diff da tarefa:**

1 commit(s): `c4aa0e3` feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)

| arquivo | linhas | fora da revisao |
| :-- | --: | :-- |
| `.mentor/nucleo.md` | 3 | — |
| `.mentor/processos/tarefa.md` | 10 | — |
| `.mentor/scripts/cmd-tarefa.ts` | 26 | — |
| `AGENTS.md` | 2 | — |
| `docs-mentor/contexto.json` | 10 | vista gerada |
| `docs-mentor/melhorias-do-pacote.md` | 12 | nota |
| `docs-mentor/melhorias-do-pacote.test.ts` | 89 | — |
| `docs-mentor/patches-do-pacote.json` | 86 | — |
| `docs-mentor/requisitos/implementados.md` | 1 | vista gerada |
| `docs-mentor/requisitos/pendentes.md` | 1 | vista gerada |
| `docs-mentor/requisitos/requisitos.json` | 8 | — |
| `docs-mentor/tarefas/abertas/TASK-RF-046.json` | 46 | registro do mentor |
| `docs-mentor/tarefas/concluidas/0-indice.md` | 2 | registro do mentor |
| `docs-mentor/tarefas/concluidas/2026-09-17--08h04--TASK-RF-046--estudo-humano.md` | 132 | registro do mentor |
| `docs-mentor/tarefas/concluidas/2026-09-17--08h04--TASK-RF-046.json` | 198 | registro do mentor |
| `docs-mentor/tarefas/concluidas/2026-09-17--09h30--TASK-CHORE-028--estudo-humano.md` | 74 | registro do mentor |
| `docs-mentor/tarefas/concluidas/2026-09-17--09h30--TASK-CHORE-028.json` | 194 | registro do mentor |
| `docs-mentor/tarefas/recusas.jsonl` | 2 | registro do mentor |
| `docs-mentor/tarefas/reserva.md` | 1 | registro do mentor |
| `src/__tests__/hooks/useRouteUploader.test.ts` | 19 | — |
| `src/__tests__/services/manifestStorage.test.ts` | 82 | — |
| `src/__tests__/services/routeStorage.test.ts` | 11 | — |
| `src/hooks/useRouteUploader.ts` | 99 | — |
| `src/pages/HomePage.tsx` | 8 | — |
| `src/pages/RoutesPage.tsx` | 17 | — |
| `src/services/manifestStorage.ts` | 226 | — |
| `src/services/routeStorage.ts` | 3 | — |
| `src/types/manifest.ts` | 2 | — |

```diff
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/docs-mentor/melhorias-do-pacote.test.ts b/docs-mentor/melhorias-do-pacote.test.ts
index 42086d9..536c075 100644
--- a/docs-mentor/melhorias-do-pacote.test.ts
+++ b/docs-mentor/melhorias-do-pacote.test.ts
@@ -6,7 +6,7 @@
  * correcao antes de ela chegar ao pacote oficial, o teste falha e avisa.
  */
 import { spawnSync } from "node:child_process";
-import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
+import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
 import { tmpdir } from "node:os";
 import { basename, dirname, join, resolve, sep } from "node:path";
 import { afterAll, beforeAll, describe, expect, it } from "vitest";
@@ -861,7 +861,9 @@ describe("Etapa 06: Processo compacto, migracao e piloto", () => {
 
     // Limpa marcador na narrativa compacta
     const camNarrativa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-BG-001.md");
-    const narr = readFileSync(camNarrativa, "utf8").replace("PREENCHER: causa identificada e correcao aplicada", "bug corrigido na condicao");
+    const narr = readFileSync(camNarrativa, "utf8")
+      .replace("PREENCHER: causa identificada e correcao aplicada", "bug corrigido na condicao")
+      .replace(/PREENCHER: resultado da validacao[^\n]*/, "validado e gates concluidos");
     writeFileSync(camNarrativa, narr, "utf8");
 
     // Executa gates
@@ -911,7 +913,11 @@ describe("Etapa 06: Processo compacto, migracao e piloto", () => {
     writeFileSync(camTarefa, JSON.stringify(t, null, 2) + "\n", "utf8");
 
     const camNarrativa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-002.md");
-    writeFileSync(camNarrativa, "# TASK-CHORE-002 · Teste Sensivel\n\n## Resumo da correcao\nCorrecao aplicada.\n\n## Aprendizados ou armadilhas\nNenhum.\n", "utf8");
+    writeFileSync(
+      camNarrativa,
+      "# TASK-CHORE-002 · Teste Sensivel\n\n## Resumo da correcao\nCorrecao aplicada.\n\n## Aprendizados ou armadilhas\nNenhum.\n\n## Desfecho e Validacao Real\nValidado com sucesso nos testes automatizados e gates concluidos.\n",
+      "utf8"
+    );
     mentor(projeto, "task", "gates", "TASK-CHORE-002");
 
     // Tenta dispensar com motivo trivial (< 30 chars) -> deve falhar
@@ -963,3 +969,80 @@ describe("Etapa 06: Processo compacto, migracao e piloto", () => {
     expect(resSemCache.stdout).not.toContain("[reutilizado]");
   }, 25_000);
 });
+
+describe("F07: secao de desfecho obrigatoria na narrativa de estudo humano (TASK-CHORE-028)", () => {
+  let projeto = "";
+
+  beforeAll(() => {
+    projeto = mkdtempSync(join(tmpdir(), "mentor-desfecho-estudo-"));
+    mentor(projeto, "init");
+    git(projeto, "init", "-b", "main");
+    git(projeto, "config", "user.name", "Teste Mentor");
+    git(projeto, "config", "user.email", "teste@mentor.invalid");
+    git(projeto, "add", ".");
+    git(projeto, "commit", "-m", "docs: estado inicial");
+
+    mentor(projeto, "task", "nova", "--tipo", "CHORE", "--titulo", "Teste trava desfecho", "--esforco", "P/P", "--origem", "titulo-autossuficiente", "--cerimonia", "Standard", "--perfil", "compacto");
+    mentor(projeto, "task", "puxar", "TASK-CHORE-001");
+    mentor(projeto, "task", "iniciar", "TASK-CHORE-001");
+
+    const camTarefa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-001.json");
+    const t = JSON.parse(readFileSync(camTarefa, "utf8"));
+    t.plano.muda = ["docs-mentor/tarefas/abertas/TASK-CHORE-001.md - teste"];
+    t.plano.criterios_aceite = [{ texto: "crit 1", teste: 'node -e "process.exit(0)"' }];
+    t.plano.impacto = "nenhum";
+    t.plano.riscos = ["nenhum"];
+    writeFileSync(camTarefa, JSON.stringify(t, null, 2) + "\n", "utf8");
+    mentor(projeto, "task", "gates", "TASK-CHORE-001");
+  });
+
+  afterAll(() => {
+    try {
+      rmSync(projeto, { recursive: true, force: true });
+    } catch {
+      // noop
+    }
+  });
+
+  it("F07-1: recusa finalizar se a narrativa nao contiver a secao Desfecho", () => {
+    const camNarrativa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-001.md");
+    // Narrativa sem a secao Desfecho
+    writeFileSync(camNarrativa, "# TASK-CHORE-001 · Teste trava desfecho\n\n## Resumo da correcao\nCausa identificada.\n\n## Aprendizados ou armadilhas\nNenhum.\n", "utf8");
+
+    const resSemDesfecho = mentorComStatus(projeto, "task", "finalizar", "TASK-CHORE-001", "--validacao-dispensada");
+    expect(resSemDesfecho.status).not.toBe(0);
+    expect(resSemDesfecho.saida).toContain("A narrativa da tarefa ainda nao contem a secao '## Desfecho'");
+  }, 25_000);
+
+  it("F07-2: recusa finalizar se a secao Desfecho estiver vazia", () => {
+    const camNarrativa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-001.md");
+    writeFileSync(camNarrativa, "# TASK-CHORE-001 · Teste trava desfecho\n\n## Resumo da correcao\nCausa identificada.\n\n## Aprendizados ou armadilhas\nNenhum.\n\n## Desfecho\n", "utf8");
+
+    const resDesfechoVazio = mentorComStatus(projeto, "task", "finalizar", "TASK-CHORE-001", "--validacao-dispensada");
+    expect(resDesfechoVazio.status).not.toBe(0);
+    expect(resDesfechoVazio.saida).toContain("A secao '## Desfecho' da narrativa esta vazia");
+  }, 25_000);
+
+  it("F07-3: finaliza com sucesso quando Desfecho e Validacao Real esta preenchida e gera arquivo de estudo humano", () => {
+    const camNarrativa = join(projeto, "docs-mentor", "tarefas", "abertas", "TASK-CHORE-001.md");
+    writeFileSync(
+      camNarrativa,
+      "# TASK-CHORE-001 · Teste trava desfecho\n\n## Resumo da correcao\nCausa identificada.\n\n## Aprendizados ou armadilhas\nNenhum.\n\n## Desfecho e Validacao Real\nComportamento validado nos testes unitarios. Sem armadilhas identificadas. Gates concluidos com sucesso.\n",
+      "utf8"
+    );
+
+    const resSucesso = mentorComStatus(projeto, "task", "finalizar", "TASK-CHORE-001", "--validacao-dispensada");
+    expect(resSucesso.status).toBe(0);
+    expect(resSucesso.saida).toContain("TASK-CHORE-001 concluida");
+
+    // Verifica que o arquivo final foi salvo em concluidas com o sufixo --estudo-humano.md
+    const concluidas = join(projeto, "docs-mentor", "tarefas", "concluidas");
+    const arquivosConcluidos = readdirSync(concluidas);
+    const estudoHumano = arquivosConcluidos.find((f) => f.includes("TASK-CHORE-001") && f.endsWith("--estudo-humano.md"));
+    expect(estudoHumano).toBeDefined();
+
+    const conteudoEstudo = readFileSync(join(concluidas, estudoHumano!), "utf8");
+    expect(conteudoEstudo).toContain("## Desfecho e Validacao Real");
+    expect(conteudoEstudo).toContain("Comportamento validado nos testes unitarios");
+  }, 25_000);
+});
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/src/__tests__/hooks/useRouteUploader.test.ts b/src/__tests__/hooks/useRouteUploader.test.ts
index 8c6e34f..6db1639 100644
--- a/src/__tests__/hooks/useRouteUploader.test.ts
+++ b/src/__tests__/hooks/useRouteUploader.test.ts
@@ -17,7 +17,7 @@ import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vite
 import { renderHook, act } from "@testing-library/react";
 import { useRouteUploader } from "../../hooks/useRouteUploader";
 import { processExcelFile } from "../../utils/excelProcessor";
-import { saveManifest, getManifest, getRouteRows, backfillRouteRows } from "../../services/manifestStorage";
+import { saveManifest, getManifest, getRouteRows, backfillRouteRows, touchManifestUsage } from "../../services/manifestStorage";
 import { EXAMPLE_MANIFEST, FILE_CONFIG, UI_LABELS } from "../../constants";
 import type { RoutesMap } from "../../types";
 import type { ManifestMeta } from "../../types/manifest";
@@ -31,12 +31,13 @@ vi.mock("../../utils/excelProcessor", () => ({
   processExcelFile: vi.fn(),
 }));
 
-// Mock the local persistence (RF-022.2/.3 · REF-018) — the hook only forwards its results
+// Mock the local persistence (RF-022.2/.3 · REF-018 · RF-046) — the hook only forwards its results
 vi.mock("../../services/manifestStorage", () => ({
   saveManifest: vi.fn(),
   getManifest: vi.fn(),
   getRouteRows: vi.fn(),
   backfillRouteRows: vi.fn().mockResolvedValue(undefined),
+  touchManifestUsage: vi.fn().mockResolvedValue(undefined),
 }));
 
 const mockProcessExcel = processExcelFile as Mock;
@@ -44,6 +45,7 @@ const mockSaveManifest = saveManifest as Mock;
 const mockGetManifest = getManifest as Mock;
 const mockGetRouteRows = getRouteRows as Mock;
 const mockBackfillRouteRows = backfillRouteRows as Mock;
+const mockTouchManifestUsage = touchManifestUsage as Mock;
 
 // =============================================================================
 // 2. TEST FIXTURES (Helpers & Data)
@@ -377,6 +379,7 @@ describe("useRouteUploader Hook", () => {
 
     expect(ok).toBe(true);
     expect(mockGetManifest).toHaveBeenCalledWith("hash-abc");
+    expect(mockTouchManifestUsage).toHaveBeenCalledWith("hash-abc");
     // The rebuilt File carries the persisted name/type
     const fileArg = mockProcessExcel.mock.calls[0][0] as File;
     expect(fileArg.name).toBe(mockMeta.fileName);
@@ -457,6 +460,18 @@ describe("useRouteUploader Hook", () => {
     expect(result.current.loading).toBe(false);
   });
 
+  it("loadManifest atualiza o timestamp de uso do romaneio", async () => {
+    const { result } = renderHook(() => useRouteUploader());
+    mockGetManifest.mockResolvedValue(mockRecord);
+    mockProcessExcel.mockResolvedValue(mockSuccessResult);
+
+    await act(async () => {
+      await result.current.loadManifest("manifest-123");
+    });
+
+    expect(mockTouchManifestUsage).toHaveBeenCalledWith("manifest-123");
+  });
+
   it("memoizes handleFileUpload function (Performance)", () => {
     const { result, rerender } = renderHook(() => useRouteUploader());
     const firstHandler = result.current.handleFileUpload;
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/src/__tests__/services/manifestStorage.test.ts b/src/__tests__/services/manifestStorage.test.ts
index 4211ac8..6126346 100644
--- a/src/__tests__/services/manifestStorage.test.ts
+++ b/src/__tests__/services/manifestStorage.test.ts
@@ -2,7 +2,7 @@ import "fake-indexeddb/auto";
 import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
 import * as XLSX from "xlsx";
 
-import { saveManifest, listManifests, getManifest, getRouteRows, backfillRouteRows, deleteManifest, clearManifests, saveStandaloneManifest } from "../../services/manifestStorage";
+import { saveManifest, listManifests, getManifest, getRouteRows, backfillRouteRows, deleteManifest, clearManifests, saveStandaloneManifest, touchManifestUsage } from "../../services/manifestStorage";
 import { processExcelFile } from "../../utils/excelProcessor";
 import { sha256Hex } from "../../utils/hash";
 import { COLUMN_NAMES } from "../../constants";
@@ -215,4 +215,84 @@ describe("manifestStorage", () => {
     const storedRows = await getRouteRows("man_std_1", "Rota Standalone");
     expect(storedRows).toEqual(rows);
   });
+
+  // ==========================================================================
+  // Ordenação por uso mais recente (TASK-RF-046 / RF-60)
+  // ==========================================================================
+
+  it("salva um romaneio e registra lastUsedAt no topo", async () => {
+    vi.useFakeTimers({ toFake: ["Date"] });
+    vi.setSystemTime(new Date("2026-09-17T10:00:00Z"));
+    const first = await saveManifest(fakeFile("romaneio-1"), processedFixture());
+    expect(first.status).toBe("saved");
+    if (first.status !== "saved") return;
+    expect(first.meta.lastUsedAt).toBe("2026-09-17T10:00:00.000Z");
+
+    vi.setSystemTime(new Date("2026-09-17T11:00:00Z"));
+    const second = await saveManifest(fakeFile("romaneio-2"), processedFixture());
+    expect(second.status).toBe("saved");
+    if (second.status !== "saved") return;
+    expect(second.meta.lastUsedAt).toBe("2026-09-17T11:00:00.000Z");
+
+    const metas = await listManifests();
+    expect(metas).toHaveLength(2);
+    expect(metas[0].id).toBe(second.meta.id);
+    expect(metas[1].id).toBe(first.meta.id);
+  });
+
+  it("reimportar duplicata atualiza lastUsedAt e reposiciona no topo", async () => {
+    vi.useFakeTimers({ toFake: ["Date"] });
+    vi.setSystemTime(new Date("2026-09-17T08:00:00Z"));
+    const first = await saveManifest(fakeFile("conteudo-duplicado", "arquivo-a.xlsx"), processedFixture());
+    expect(first.status).toBe("saved");
+    if (first.status !== "saved") return;
+
+    vi.setSystemTime(new Date("2026-09-17T09:00:00Z"));
+    const other = await saveManifest(fakeFile("outro-conteudo", "arquivo-b.xlsx"), processedFixture());
+    expect(other.status).toBe("saved");
+    if (other.status !== "saved") return;
+
+    // Before reimport: other (09:00) is at top, first (08:00) is second.
+    let metas = await listManifests();
+    expect(metas[0].id).toBe(other.meta.id);
+    expect(metas[1].id).toBe(first.meta.id);
+
+    // Reimport first at 10:00
+    vi.setSystemTime(new Date("2026-09-17T10:00:00Z"));
+    const reimported = await saveManifest(fakeFile("conteudo-duplicado", "arquivo-a-renomeado.xlsx"), processedFixture());
+    expect(reimported.status).toBe("duplicate");
+    if (reimported.status !== "duplicate") return;
+    expect(reimported.meta.id).toBe(first.meta.id);
+    expect(reimported.meta.lastUsedAt).toBe("2026-09-17T10:00:00.000Z");
+
+    // Now first must be at top!
+    metas = await listManifests();
+    expect(metas[0].id).toBe(first.meta.id);
+    expect(metas[1].id).toBe(other.meta.id);
+  });
+
+  it("lista ordenando por lastUsedAt desc com fallback para importedAt", async () => {
+    vi.useFakeTimers({ toFake: ["Date"] });
+    vi.setSystemTime(new Date("2026-09-17T01:00:00Z"));
+    const m1 = await saveManifest(fakeFile("m1"), processedFixture());
+    vi.setSystemTime(new Date("2026-09-17T02:00:00Z"));
+    const m2 = await saveManifest(fakeFile("m2"), processedFixture());
+    vi.setSystemTime(new Date("2026-09-17T03:00:00Z"));
+    const m3 = await saveManifest(fakeFile("m3"), processedFixture());
+
+    if (m1.status !== "saved" || m2.status !== "saved" || m3.status !== "saved") throw new Error("setup failed");
+
+    // Touch m1 usage at 04:00
+    await touchManifestUsage(m1.meta.id, "2026-09-17T04:00:00.000Z");
+
+    let metas = await listManifests();
+    // Order should be m1 (04:00), m3 (03:00), m2 (02:00)
+    expect(metas.map((m) => m.id)).toEqual([m1.meta.id, m3.meta.id, m2.meta.id]);
+
+    // Touch m2 usage at 05:00
+    await touchManifestUsage(m2.meta.id, "2026-09-17T05:00:00.000Z");
+    metas = await listManifests();
+    // Order should be m2 (05:00), m1 (04:00), m3 (03:00)
+    expect(metas.map((m) => m.id)).toEqual([m2.meta.id, m1.meta.id, m3.meta.id]);
+  });
 });
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/src/__tests__/services/routeStorage.test.ts b/src/__tests__/services/routeStorage.test.ts
index 45aa776..00187da 100644
--- a/src/__tests__/services/routeStorage.test.ts
+++ b/src/__tests__/services/routeStorage.test.ts
@@ -7,6 +7,7 @@ import "fake-indexeddb/auto";
 import { describe, it, expect, beforeEach } from "vitest";
 
 import { saveRoteiro, getRoteiro, deleteRoteiro, listRoteiroKeys, deleteManifestRoteiros, clearRoteiros } from "../../services/routeStorage";
+import { clearManifests, getManifestUsageMap } from "../../services/manifestStorage";
 import { DEFAULT_ROUTING_CONFIG, type PlannedRoute } from "../../types/routing";
 
 const route = (overrides: Partial<PlannedRoute> = {}): PlannedRoute => ({
@@ -20,6 +21,7 @@ const route = (overrides: Partial<PlannedRoute> = {}): PlannedRoute => ({
 
 beforeEach(async () => {
   await clearRoteiros();
+  await clearManifests();
 });
 
 describe("routeStorage (RF-008)", () => {
@@ -93,4 +95,13 @@ describe("routeStorage (RF-008)", () => {
     expect(await getRoteiro("m1", "B-2")).toBeNull();
     expect(await getRoteiro("m2", "A-1")).not.toBeNull();
   });
+
+  it("saveRoteiro atualiza o timestamp de uso do romaneio pai", async () => {
+    const result = await saveRoteiro("m1", "A-1", route());
+    expect(result.status).toBe("saved");
+
+    const usageMap = await getManifestUsageMap();
+    expect(usageMap.has("m1")).toBe(true);
+    expect(Number.isNaN(Date.parse(usageMap.get("m1")!))).toBe(false);
+  });
 });
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/src/hooks/useRouteUploader.ts b/src/hooks/useRouteUploader.ts
index fccc15f..bb390e7 100644
--- a/src/hooks/useRouteUploader.ts
+++ b/src/hooks/useRouteUploader.ts
@@ -1,7 +1,17 @@
 import { useState, useCallback } from "react";
 import { processExcelFile } from "../utils/excelProcessor";
 import { hasValidFileExtension } from "../utils/validators";
-import { saveManifest, getManifest, getRouteRows, backfillRouteRows, deriveAvailableColsFromRows, findRouteAt, saveStandaloneManifest, type SaveManifestResult } from "../services/manifestStorage";
+import {
+  saveManifest,
+  getManifest,
+  getRouteRows,
+  backfillRouteRows,
+  deriveAvailableColsFromRows,
+  findRouteAt,
+  saveStandaloneManifest,
+  touchManifestUsage,
+  type SaveManifestResult,
+} from "../services/manifestStorage";
 import { parseAndValidateRouteJson, extractAllRowsFromPayload } from "../services/routeExport";
 import type { RoutesMap } from "../types";
 import type { RouteUploaderReturn } from "../types/hooks";
@@ -79,6 +89,7 @@ export function useRouteUploader(): RouteUploaderReturn {
    * This is important for performance, especially when passed as a prop
    */
   const processAndSave = useCallback(async (file: File) => {
+    console.log(`[useRouteUploader] processAndSave iniciado para arquivo: '${file.name}' (${file.size} bytes)`);
     /**
      * ===== VALIDATION 1: File Extension =====
      * Check if file ends with .xlsx or .csv
@@ -86,6 +97,7 @@ export function useRouteUploader(): RouteUploaderReturn {
     const hasValidExtension = hasValidFileExtension(file.name, FILE_CONFIG.ACCEPTED_EXTENSIONS);
 
     if (!hasValidExtension) {
+      console.warn(`[useRouteUploader] extensão de arquivo inválida: ${file.name}`);
       setError(UI_LABELS.ERRORS.INVALID_FILE);
       /** Stop here if invalid type */
       return;
@@ -96,6 +108,7 @@ export function useRouteUploader(): RouteUploaderReturn {
      * Prevent huge files that could crash the browser
      */
     if (file.size > FILE_CONFIG.MAX_FILE_SIZE) {
+      console.warn(`[useRouteUploader] arquivo excede tamanho máximo (${file.size} bytes)`);
       setError(UI_LABELS.ERRORS.FILE_TOO_LARGE);
       return;
     }
@@ -109,39 +122,52 @@ export function useRouteUploader(): RouteUploaderReturn {
     setRoutes(null);
     setManifestSave(null);
 
-    /**
-     * ===== PROCESS THE FILE =====
-     * Call the utility function that does the heavy lifting
-     * This is async because reading files takes time
-     */
-    const result = await processExcelFile(file);
-
-    /** ===== HANDLE RESULT ===== */
-    if (result.error) {
-      /** Processing failed */
-      setError(result.error);
-    } else {
-      /** Success! Save all the extracted data */
-      setRoutes(result.routes);
-      setAvailableCols(result.availableCols);
-      setMissingCols(result.missingCols);
-      setIsSingleRoute(!!result.isSingleRoute);
-
+    try {
       /**
-       * Persist the manifest locally (RF-46) so it can be reopened without
-       * re-uploading. Never blocks viewing: a duplicate (RN-23) or a storage
-       * failure is only surfaced as a notice via `manifestSave`.
+       * ===== PROCESS THE FILE =====
+       * Call the utility function that does the heavy lifting
+       * This is async because reading files takes time
        */
-      const saveRes = await saveManifest(file, result);
-      setManifestSave(saveRes);
-      if (saveRes.status === "saved" || saveRes.status === "duplicate") {
-        setManifestMeta(saveRes.meta);
+      console.log(`[useRouteUploader] processAndSave: chamando processExcelFile...`);
+      const result = await processExcelFile(file);
+      console.log(`[useRouteUploader] processAndSave: processExcelFile concluído`, {
+        error: result.error,
+        routesCount: Object.keys(result.routes ?? {}).length,
+        isSingleRoute: result.isSingleRoute,
+      });
+
+      /** ===== HANDLE RESULT ===== */
+      if (result.error) {
+        /** Processing failed */
+        setError(result.error);
+      } else {
+        /** Success! Save all the extracted data */
+        setRoutes(result.routes);
+        setAvailableCols(result.availableCols);
+        setMissingCols(result.missingCols);
+        setIsSingleRoute(!!result.isSingleRoute);
+
+        /**
+         * Persist the manifest locally (RF-46) so it can be reopened without
+         * re-uploading. Never blocks viewing: a duplicate (RN-23) or a storage
+         * failure is only surfaced as a notice via `manifestSave`.
+         */
+        console.log(`[useRouteUploader] processAndSave: chamando saveManifest...`);
+        const saveRes = await saveManifest(file, result);
+        console.log(`[useRouteUploader] processAndSave: saveManifest retornou`, saveRes.status);
+        setManifestSave(saveRes);
+        if (saveRes.status === "saved" || saveRes.status === "duplicate") {
+          setManifestMeta(saveRes.meta);
+        }
       }
+    } catch (err) {
+      console.error(`[useRouteUploader] erro inesperado em processAndSave:`, err);
+      setError(err instanceof Error ? err.message : String(err));
+    } finally {
+      /** Turn off loading spinner */
+      console.log(`[useRouteUploader] processAndSave finalizado, desligando loading spinner (setLoading(false))`);
+      setLoading(false);
     }
-
-    /** Turn off loading spinner */
-    setLoading(false);
-    /** Empty dependency array = function never changes */
   }, []);
 
   /**
@@ -176,15 +202,19 @@ export function useRouteUploader(): RouteUploaderReturn {
    * (RN-23) recognises it and reopens the saved manifest.
    */
   const loadExampleManifest = useCallback(async () => {
+    console.log(`[useRouteUploader] loadExampleManifest disparado, buscando: ${EXAMPLE_MANIFEST.PATH}`);
     setLoading(true);
     setError(null);
 
     try {
       const response = await fetch(EXAMPLE_MANIFEST.PATH);
+      console.log(`[useRouteUploader] loadExampleManifest: resposta HTTP ${response.status}`);
       if (!response.ok) throw new Error(`HTTP ${response.status}`);
       const blob = await response.blob();
+      console.log(`[useRouteUploader] loadExampleManifest: blob obtido (${blob.size} bytes). Chamando processAndSave...`);
       await processAndSave(new File([blob], EXAMPLE_MANIFEST.FILE_NAME, { type: blob.type }));
-    } catch {
+    } catch (err) {
+      console.error(`[useRouteUploader] erro em loadExampleManifest:`, err);
       // Offline on a first visit (service worker has not cached it yet) or the
       // asset is missing from the build. Say so instead of failing silently.
       setError(UI_LABELS.ERRORS.EXAMPLE_UNAVAILABLE);
@@ -220,8 +250,11 @@ export function useRouteUploader(): RouteUploaderReturn {
       return false;
     }
 
-    const { id: mId, fileName, fileType, fileSize, kind, routes: rMetas, importedAt, availableCols, missingCols } = record;
-    setManifestMeta({ id: mId, fileName, fileType, fileSize, kind, routes: rMetas, importedAt, availableCols, missingCols });
+    // Opening any route of the manifest updates its usage timestamp (TASK-RF-046 / RF-60).
+    void touchManifestUsage(id);
+
+    const { id: mId, fileName, fileType, fileSize, kind, routes: rMetas, importedAt, lastUsedAt, availableCols, missingCols } = record;
+    setManifestMeta({ id: mId, fileName, fileType, fileSize, kind, routes: rMetas, importedAt, lastUsedAt, availableCols, missingCols });
 
     // Fast path: rows already grouped (REF-018).
     if (routeName) {
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/src/pages/HomePage.tsx b/src/pages/HomePage.tsx
index a016018..334da0a 100644
--- a/src/pages/HomePage.tsx
+++ b/src/pages/HomePage.tsx
@@ -29,26 +29,32 @@ function HomePage() {
 
   const handleImportRouteFile = useCallback(
     async (file: File) => {
+      console.log(`[HomePage] handleImportRouteFile iniciado para: '${file.name}'`);
       setImportLoading(true);
       setImportError(null);
       try {
         const text = await readFileAsText(file);
         const parseResult = parseAndValidateRouteJson(text);
         if (!parseResult.ok) {
+          console.warn(`[HomePage] parseAndValidateRouteJson falhou:`, parseResult.error);
           setImportError(parseResult.error);
           setImportLoading(false);
           return;
         }
         const bytes = await file.arrayBuffer();
+        console.log(`[HomePage] handleImportRouteFile: chamando importRoutePayload...`);
         const importResult = await importRoutePayload(parseResult.payload, bytes);
+        console.log(`[HomePage] handleImportRouteFile: importRoutePayload retornou`, importResult);
         if (!importResult.ok) {
           setImportError(importResult.error);
           setImportLoading(false);
           return;
         }
         navigate(`/mapa?romaneio=${encodeURIComponent(parseResult.payload.manifestId)}&rota=${encodeURIComponent(parseResult.payload.routeName)}&modo=roteiro`);
-      } catch {
+      } catch (err) {
+        console.error(`[HomePage] erro em handleImportRouteFile:`, err);
         setImportError(UI_LABELS.FILE_UPLOADER.IMPORT_JSON_ERROR);
+      } finally {
         setImportLoading(false);
       }
     },
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/src/pages/RoutesPage.tsx b/src/pages/RoutesPage.tsx
index d851ef3..e04b2e2 100644
--- a/src/pages/RoutesPage.tsx
+++ b/src/pages/RoutesPage.tsx
@@ -26,11 +26,18 @@ function RoutesPage() {
 
   useEffect(() => {
     let cancelled = false;
-    void Promise.all([listManifests(), listRoteiroKeys()]).then(([metas, keys]) => {
-      if (cancelled) return;
-      setManifests(metas);
-      setRoteiroKeys(keys);
-    });
+    console.log("[RoutesPage] useEffect: disparando listManifests e listRoteiroKeys...");
+    void Promise.all([listManifests(), listRoteiroKeys()])
+      .then(([metas, keys]) => {
+        if (cancelled) return;
+        console.log(`[RoutesPage] listManifests + listRoteiroKeys concluídos com sucesso: ${metas.length} manifestos, ${keys.size} chaves de roteiro`);
+        setManifests(metas);
+        setRoteiroKeys(keys);
+      })
+      .catch((err) => {
+        console.error("[RoutesPage] Falha ao carregar manifestos ou chaves de roteiro:", err);
+        if (!cancelled) setManifests([]);
+      });
     return () => {
       cancelled = true;
     };
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/src/services/manifestStorage.ts b/src/services/manifestStorage.ts
index 8503805..372bf1a 100644
--- a/src/services/manifestStorage.ts
+++ b/src/services/manifestStorage.ts
@@ -31,26 +31,101 @@ import { COLUMN_NAMES } from "../constants";
 import { sha256Hex } from "../utils/hash";
 
 const DB_NAME = "eu-roteirizo-manifests";
-/** v2 (TASK-REF-018): added the `routeRows` store. Bump again with an upgrade path if a shape changes. */
-const DB_VERSION = 2;
+/** v3 (TASK-RF-046 / RF-60): added the `manifestUsage` store. Bump again with an upgrade path if a shape changes. */
+const DB_VERSION = 3;
 const STORE = "manifests";
 /** Rows grouped by route, keyed `[manifestId, routeName]` (TASK-REF-018). */
 const ROUTE_ROWS_STORE = "routeRows";
+/** Last usage timestamp per manifest, keyed `manifestId` (TASK-RF-046 / RF-60). */
+const MANIFEST_USAGE_STORE = "manifestUsage";
+
+export interface ManifestUsageRecord {
+  id: string;
+  lastUsedAt: string;
+}
 
 /** Lazily-opened DB connection, cached for the module's lifetime. */
+let activeDb: IDBPDatabase | null = null;
 let dbPromise: Promise<IDBPDatabase> | null = null;
 
+export const closeDb = (): void => {
+  if (activeDb) {
+    try {
+      activeDb.close();
+    } catch {
+      // ignore
+    }
+    activeDb = null;
+  }
+  dbPromise = null;
+};
+
+// Vite HMR: ao recarregar o módulo em desenvolvimento, fecha a conexão antiga para não travar o upgrade.
+if (import.meta.hot) {
+  import.meta.hot.dispose(() => {
+    closeDb();
+  });
+}
+
 const getDb = (): Promise<IDBPDatabase> => {
   if (!dbPromise) {
-    // upgrade runs for a fresh install AND for the v1→v2 bump; both paths only
-    // ADD what's missing, so no existing manifest record is touched.
-    dbPromise = openDB(DB_NAME, DB_VERSION, {
-      upgrade(db) {
-        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
+    console.log(`[manifestStorage] getDb: solicitando abertura do banco '${DB_NAME}' v${DB_VERSION}...`);
+    let timer: ReturnType<typeof setTimeout> | undefined;
+    const timeoutPromise = new Promise<never>((_, reject) => {
+      timer = setTimeout(() => {
+        const msg = `[manifestStorage] TIMEOUT (4s): openDB('${DB_NAME}', v${DB_VERSION}) não concluiu. Provável conexão bloqueada por outra aba ou transação pendente.`;
+        console.error(msg);
+        reject(new Error(msg));
+      }, 4000);
+    });
+
+    const openPromise = openDB(DB_NAME, DB_VERSION, {
+      upgrade(db, oldVersion, newVersion) {
+        console.log(`[manifestStorage] upgrade disparado: v${oldVersion} -> v${newVersion}`);
+        if (!db.objectStoreNames.contains(STORE)) {
+          console.log(`[manifestStorage] criando store '${STORE}'`);
+          db.createObjectStore(STORE, { keyPath: "id" });
+        }
         // Out-of-line keys: the value is a RowData[], so the key `[id, routeName]` is passed explicitly.
-        if (!db.objectStoreNames.contains(ROUTE_ROWS_STORE)) db.createObjectStore(ROUTE_ROWS_STORE);
+        if (!db.objectStoreNames.contains(ROUTE_ROWS_STORE)) {
+          console.log(`[manifestStorage] criando store '${ROUTE_ROWS_STORE}'`);
+          db.createObjectStore(ROUTE_ROWS_STORE);
+        }
+        if (!db.objectStoreNames.contains(MANIFEST_USAGE_STORE)) {
+          console.log(`[manifestStorage] criando store '${MANIFEST_USAGE_STORE}'`);
+          db.createObjectStore(MANIFEST_USAGE_STORE, { keyPath: "id" });
+        }
+        console.log(`[manifestStorage] upgrade de stores finalizado`);
+      },
+      blocked(currentVersion, blockedVersion) {
+        console.error(
+          `[manifestStorage] BLOQUEADO: Abertura do IndexedDB '${DB_NAME}' bloqueada (v${currentVersion} -> v${blockedVersion}). Se houver outra aba aberta do app, feche-a para que a atualização seja concluída.`
+        );
+      },
+      blocking(_currentVersion, blockedVersion) {
+        console.warn(`[manifestStorage] BLOCKING: Conexão '${DB_NAME}' recebeu solicitação de upgrade para v${blockedVersion}. Fechando conexão atual.`);
+        closeDb();
+      },
+      terminated() {
+        console.warn(`[manifestStorage] Conexão '${DB_NAME}' terminada.`);
+        activeDb = null;
+        dbPromise = null;
       },
     });
+
+    dbPromise = Promise.race([openPromise, timeoutPromise])
+      .then((db) => {
+        if (timer) clearTimeout(timer);
+        console.log(`[manifestStorage] Conectado a '${DB_NAME}' v${db.version}! Stores existentes:`, Array.from(db.objectStoreNames));
+        activeDb = db;
+        return db;
+      })
+      .catch((err) => {
+        if (timer) clearTimeout(timer);
+        console.error(`[manifestStorage] Erro ao conectar no IndexedDB:`, err);
+        closeDb();
+        throw err;
+      });
   }
   return dbPromise;
 };
@@ -85,9 +160,58 @@ export const findRouteAt = (rows: RowData[]): string | undefined => {
   return undefined;
 };
 
-const stripBytes = (record: ManifestRecord): ManifestMeta => {
+/**
+ * Updates the last-used timestamp of a saved manifest (TASK-RF-046 / RF-60).
+ * Never throws; failure degrades gracefully.
+ */
+export const touchManifestUsage = async (manifestId: string, timestamp?: string): Promise<void> => {
+  console.log(`[manifestStorage] touchManifestUsage iniciado para manifestId='${manifestId}'`);
+  try {
+    const db = await getDb();
+    const lastUsedAt = timestamp ?? new Date().toISOString();
+    await db.put(MANIFEST_USAGE_STORE, { id: manifestId, lastUsedAt });
+    console.log(`[manifestStorage] touchManifestUsage concluído com sucesso: lastUsedAt='${lastUsedAt}'`);
+  } catch (err) {
+    console.warn(`[manifestStorage] touchManifestUsage falhou (ignorado silenciosamente):`, err);
+    // best-effort: usage tracking should not break calling workflows
+  }
+};
+
+/** Loads the map of manifestId -> lastUsedAt for all manifests. Degrades to empty map. */
+export const getManifestUsageMap = async (): Promise<Map<string, string>> => {
+  const map = new Map<string, string>();
+  try {
+    console.log(`[manifestStorage] getManifestUsageMap iniciado...`);
+    const db = await getDb();
+    const records = (await db.getAll(MANIFEST_USAGE_STORE)) as ManifestUsageRecord[];
+    console.log(`[manifestStorage] getManifestUsageMap: ${records.length} registros encontrados em '${MANIFEST_USAGE_STORE}'`);
+    for (const record of records) {
+      if (record.id && record.lastUsedAt) {
+        map.set(record.id, record.lastUsedAt);
+      }
+    }
+  } catch (err) {
+    console.warn(`[manifestStorage] getManifestUsageMap falhou (fallback para mapa vazio):`, err);
+    // best-effort
+  }
+  return map;
+};
+
+const stripBytes = (record: ManifestRecord, lastUsedAt?: string): ManifestMeta => {
   const { id, fileName, fileType, fileSize, kind, routes, importedAt, availableCols, missingCols } = record;
-  return { id, fileName, fileType, fileSize, kind, routes, importedAt, availableCols, missingCols };
+  const effectiveLastUsedAt = lastUsedAt ?? record.lastUsedAt;
+  return {
+    id,
+    fileName,
+    fileType,
+    fileSize,
+    kind,
+    routes,
+    importedAt,
+    ...(effectiveLastUsedAt ? { lastUsedAt: effectiveLastUsedAt } : {}),
+    availableCols,
+    missingCols,
+  };
 };
 
 /**
@@ -98,17 +222,34 @@ const stripBytes = (record: ManifestRecord): ManifestMeta => {
  * @returns A discriminated result; never throws.
  */
 export const saveManifest = async (file: File, processed: ProcessedResult): Promise<SaveManifestResult> => {
-  if (processed.error) return { status: "invalid", reason: `processed result carries an error: ${processed.error}` };
-  if (!processed.routes || Object.keys(processed.routes).length === 0) return { status: "invalid", reason: "processed result has no routes to save" };
+  console.log(`[manifestStorage] saveManifest iniciado para arquivo '${file.name}', rotas:`, Object.keys(processed.routes ?? {}).length);
+  if (processed.error) {
+    console.warn(`[manifestStorage] saveManifest rejeitado: processed.error = ${processed.error}`);
+    return { status: "invalid", reason: `processed result carries an error: ${processed.error}` };
+  }
+  if (!processed.routes || Object.keys(processed.routes).length === 0) {
+    console.warn(`[manifestStorage] saveManifest rejeitado: processed sem rotas`);
+    return { status: "invalid", reason: "processed result has no routes to save" };
+  }
 
   try {
+    console.log(`[manifestStorage] saveManifest: gerando hash SHA-256 dos bytes...`);
     const bytes = await file.arrayBuffer();
     const id = await sha256Hex(bytes);
+    console.log(`[manifestStorage] saveManifest: hash = ${id}. Obtendo banco...`);
 
     const db = await getDb();
+    console.log(`[manifestStorage] saveManifest: banco obtido. Consultando se '${id}' já existe...`);
     const existing = (await db.get(STORE, id)) as ManifestRecord | undefined;
-    if (existing) return { status: "duplicate", meta: stripBytes(existing) };
+    const now = new Date().toISOString();
+    if (existing) {
+      console.log(`[manifestStorage] saveManifest: romaneio '${id}' já existe (duplicata). Atualizando lastUsedAt...`);
+      // Reimporting duplicate counts as usage (RF-60 criterion 4).
+      await touchManifestUsage(id, now);
+      return { status: "duplicate", meta: stripBytes(existing, now) };
+    }
 
+    console.log(`[manifestStorage] saveManifest: novo romaneio. Preparando gravação de ${Object.keys(processed.routes).length} rotas...`);
     const routes: ManifestRouteMeta[] = Object.entries(processed.routes).map(([name, rows]) => {
       const at = findRouteAt(rows);
       return { name, rowCount: rows.length, ...(at !== undefined ? { at } : {}) };
@@ -121,18 +262,23 @@ export const saveManifest = async (file: File, processed: ProcessedResult): Prom
       fileSize: bytes.byteLength,
       kind: processed.isSingleRoute ? "single" : "multi",
       routes,
-      importedAt: new Date().toISOString(),
+      importedAt: now,
+      lastUsedAt: now,
       // Persisted so a focus screen skips reprocessing (TASK-REF-018).
       availableCols: processed.availableCols ?? undefined,
       missingCols: processed.missingCols,
       bytes,
     };
     await db.put(STORE, record);
+    console.log(`[manifestStorage] saveManifest: registro principal gravado em '${STORE}'. Gravando linhas das rotas...`);
     // Grouped rows, so reopening reads one route instead of reparsing (TASK-REF-018).
     await writeRouteRows(db, id, processed.routes);
-    if (import.meta.env.DEV) console.info(`manifestStorage: romaneio salvo — rotas=${routes.length}`);
-    return { status: "saved", meta: stripBytes(record) };
+    console.log(`[manifestStorage] saveManifest: linhas gravadas em '${ROUTE_ROWS_STORE}'. Gravando usage...`);
+    await touchManifestUsage(id, now);
+    console.info(`[manifestStorage] romaneio salvo com sucesso — rotas=${routes.length}, id=${id}`);
+    return { status: "saved", meta: stripBytes(record, now) };
   } catch (err) {
+    console.error(`[manifestStorage] saveManifest falhou com erro:`, err);
     return { status: "error", reason: err instanceof Error ? err.message : String(err) };
   }
 };
@@ -180,15 +326,27 @@ export const backfillRouteRows = async (manifestId: string, processed: Processed
 };
 
 /**
- * Lists saved manifests (metadata only, newest first). Never throws — a
- * storage failure degrades to an empty list.
+ * Lists saved manifests (metadata only, newest usage first, fallback importedAt).
+ * Never throws — a storage failure degrades to an empty list.
  */
 export const listManifests = async (): Promise<ManifestMeta[]> => {
+  console.log(`[manifestStorage] listManifests iniciado...`);
   try {
     const db = await getDb();
-    const records = (await db.getAll(STORE)) as ManifestRecord[];
-    return records.map(stripBytes).sort((a, b) => b.importedAt.localeCompare(a.importedAt) || a.id.localeCompare(b.id));
-  } catch {
+    console.log(`[manifestStorage] listManifests: banco obtido, buscando registros em '${STORE}' e usageMap...`);
+    const [records, usageMap] = await Promise.all([db.getAll(STORE) as Promise<ManifestRecord[]>, getManifestUsageMap()]);
+    console.log(`[manifestStorage] listManifests: ${records.length} romaneios no store, ${usageMap.size} timestamps de uso`);
+    const result = records
+      .map((r) => stripBytes(r, usageMap.get(r.id)))
+      .sort((a, b) => {
+        const timeA = a.lastUsedAt ?? a.importedAt;
+        const timeB = b.lastUsedAt ?? b.importedAt;
+        return timeB.localeCompare(timeA) || a.id.localeCompare(b.id);
+      });
+    console.log(`[manifestStorage] listManifests: retornando ${result.length} manifestos ordenados por uso`);
+    return result;
+  } catch (err) {
+    console.error(`[manifestStorage] listManifests falhou com erro:`, err);
     return [];
   }
 };
@@ -200,13 +358,18 @@ export const listManifests = async (): Promise<ManifestMeta[]> => {
 export const getManifest = async (id: string): Promise<ManifestRecord | null> => {
   try {
     const db = await getDb();
-    return ((await db.get(STORE, id)) as ManifestRecord | undefined) ?? null;
+    const record = (await db.get(STORE, id)) as ManifestRecord | undefined;
+    if (!record) return null;
+    const usage = (await db.get(MANIFEST_USAGE_STORE, id)) as ManifestUsageRecord | undefined;
+    return {
+      ...record,
+      ...(usage?.lastUsedAt ? { lastUsedAt: usage.lastUsedAt } : {}),
+    };
   } catch {
     return null;
   }
 };
 
-/**
 /** Derives available column names present in the provided rows. */
 export const deriveAvailableColsFromRows = (rows: RowData[]): string[] => {
   const set = new Set<string>();
@@ -231,6 +394,7 @@ export const saveStandaloneManifest = async (manifestId: string, routeName: stri
     const effectiveAt = at ?? findRouteAt(rows);
     const effectiveCols = availableCols && availableCols.length > 0 ? availableCols : deriveAvailableColsFromRows(rows);
     const existing = (await db.get(STORE, manifestId)) as ManifestRecord | undefined;
+    const now = new Date().toISOString();
 
     const record: ManifestRecord = {
       id: manifestId,
@@ -239,7 +403,8 @@ export const saveStandaloneManifest = async (manifestId: string, routeName: stri
       fileSize: fileBytes ? fileBytes.byteLength : (existing?.fileSize ?? 0),
       kind: "single",
       routes: [{ name: routeName, rowCount: rows.length, ...(effectiveAt !== undefined ? { at: effectiveAt } : {}) }],
-      importedAt: existing?.importedAt ?? new Date().toISOString(),
+      importedAt: existing?.importedAt ?? now,
+      lastUsedAt: now,
       availableCols: effectiveCols,
       missingCols: [],
       bytes: fileBytes ?? existing?.bytes ?? new ArrayBuffer(0),
@@ -247,6 +412,7 @@ export const saveStandaloneManifest = async (manifestId: string, routeName: stri
 
     await db.put(STORE, record);
     await writeRouteRows(db, manifestId, { [routeName]: rows });
+    await touchManifestUsage(manifestId, now);
     return true;
   } catch {
     return false;
@@ -254,27 +420,29 @@ export const saveStandaloneManifest = async (manifestId: string, routeName: stri
 };
 
 /**
- * Deletes one manifest AND its grouped rows (TASK-REF-018 — no orphaned rows).
- * Best-effort; the list UI re-reads afterwards. Never throws. The roteiro
- * cascade lives in the page (RoutesPage → deleteManifestRoteiros), a separate DB.
+ * Deletes one manifest AND its grouped rows (TASK-REF-018 — no orphaned rows)
+ * and its usage timestamp (TASK-RF-046). Best-effort; the list UI re-reads afterwards.
+ * Never throws. The roteiro cascade lives in the page (RoutesPage → deleteManifestRoteiros), a separate DB.
  */
 export const deleteManifest = async (id: string): Promise<void> => {
   try {
     const db = await getDb();
     await db.delete(STORE, id);
     // All `[id, *]` rows — same range idiom as routeStorage.deleteManifestRoteiros.
-    await db.delete(ROUTE_ROWS_STORE, IDBKeyRange.bound([id, ""], [id, "￿"]));
+    await db.delete(ROUTE_ROWS_STORE, IDBKeyRange.bound([id, ""], [id, "\uffff"]));
+    await db.delete(MANIFEST_USAGE_STORE, id);
   } catch {
     // best-effort; the list reflects whatever actually happened
   }
 };
 
-/** Clears all saved manifests AND their grouped rows (maintenance / tests). Never throws. */
+/** Clears all saved manifests AND their grouped rows and usage records (maintenance / tests). Never throws. */
 export const clearManifests = async (): Promise<void> => {
   try {
     const db = await getDb();
     await db.clear(STORE);
     await db.clear(ROUTE_ROWS_STORE);
+    await db.clear(MANIFEST_USAGE_STORE);
   } catch {
     // ignore
   }
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/src/services/routeStorage.ts b/src/services/routeStorage.ts
index 873076d..371752d 100644
--- a/src/services/routeStorage.ts
+++ b/src/services/routeStorage.ts
@@ -20,6 +20,7 @@
 import { openDB, type IDBPDatabase } from "idb";
 import type { PlannedRoute } from "../types/routing";
 import { normalizeRoutingConfig } from "../types/routing";
+import { touchManifestUsage } from "./manifestStorage";
 
 const DB_NAME = "eu-roteirizo-roteiros";
 /** Bump (with an upgrade path) if the RoteiroRecord shape ever changes. */
@@ -58,6 +59,8 @@ export const saveRoteiro = async (manifestId: string, routeName: string, route:
     const db = await getDb();
     const record: RoteiroRecord = { manifestId, routeName, route, updatedAt: new Date().toISOString() };
     await db.put(STORE, record);
+    // Editing a route updates the parent manifest's usage timestamp (TASK-RF-046 / RF-60).
+    void touchManifestUsage(manifestId);
     return { status: "saved" };
   } catch (err) {
     return { status: "error", reason: err instanceof Error ? err.message : String(err) };
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/src/types/manifest.ts b/src/types/manifest.ts
index 4b3fa85..e6f592d 100644
--- a/src/types/manifest.ts
+++ b/src/types/manifest.ts
@@ -36,6 +36,8 @@ export interface ManifestMeta {
   routes: ManifestRouteMeta[];
   /** ISO 8601 timestamp of the import. */
   importedAt: string;
+  /** ISO 8601 timestamp of last usage (import, reopen, or roteiro edit) — TASK-RF-046 / RF-60. */
+  lastUsedAt?: string;
   /**
    * Columns found in the file (per-manifest, same for every route). Persisted
    * since TASK-REF-018 so a focus screen can gate the map / pick the vehicle type
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/.mentor/nucleo.md b/.mentor/nucleo.md
index 2e77d05..9f2e3e3 100644
--- a/.mentor/nucleo.md
+++ b/.mentor/nucleo.md
@@ -37,6 +37,7 @@ explícita**. Nunca deduza intenção. **Termina, apresenta, aguarda.**
 - **Autorização vale por ato, nunca por sessão.** Aprovar o plano não autoriza fechar.
 - **Mérito técnico proporcional ao risco no Portão 1:** O plano avalia forma e substância. Exige alternativas profissionais (`alternativas_profissionais`), nome canônico e impacto quando há decisão arquitetural real, novas dependências ou esforço G/XG; dispensa ensaios teatrais de mercado para correções localizadas com causa e solução demonstradas. Solução sugerida pelo humano é hipótese, não especificação; quando o humano pede implementação de plano aprovado/identificado, isso autoriza a execução do escopo indicado sem confirmação redundante.
 - **Validação manual ativa antes do fechamento:** Em tarefas que alteram UI/Telas, Persistência/Esquema, Cálculos/Algoritmos ou Spikes, a IA deve apresentar o roteiro de testes manuais e obter a confirmação do humano antes de solicitar fechamento.
+- **Narrativa de Estudo Humano e Desfecho:** Antes do Portão 2, a narrativa da tarefa deve conter a seção `## Desfecho` (ex.: `## Desfecho e Validação Real`), documentando o comportamento observado nos testes, armadilhas técnicas/de ambiente (concorrência, cache, persistência, UX) e o resultado dos gates. O encerramento no CLI é bloqueado se a seção estiver ausente.
 - O `push` é pedido à parte (ou em conjunto se autorizado explicitamente): é o ato que sai da máquina e alcança outras pessoas.
 - Depois do push, conferir o resultado da integração. Não é portão, e o poder dele é avisar.
 - Vale em qualquer modo de cerimônia, inclusive Light.
@@ -81,7 +82,7 @@ módulo, template, script, tarefa, dependência): *pediram X, proponho Y, e Y é
 porque…*. Declarar não proíbe crescer. Impede o crescimento **silencioso**, que é o único tipo que
 ninguém tem chance de recusar.
 
-Se descobrir algo que exija mudar o plano, volte a PLANEJAR. Nunca execute sem aprovação explícita.
+Se descobrir algo que exija mudar o plano, volte a PLANEJAR. Nunca execute sem aprovação explícita. Ao concluir a execução, a memória de engenharia é registrada na seção `## Desfecho` da narrativa antes da finalização.
 
 ## 5 · Cerimônia
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/.mentor/processos/tarefa.md b/.mentor/processos/tarefa.md
index 375b523..c0600d8 100644
--- a/.mentor/processos/tarefa.md
+++ b/.mentor/processos/tarefa.md
@@ -216,6 +216,7 @@ O CLI recusa o `mentor task finalizar` se:
 7. Em fatias de épico, a seção `plano.composicao` estiver incompleta ou com marcadores não preenchidos.
 8. `meio_de_validacao`: quando não automatizado, exige justificativa sem marcadores e existência real dos artefatos/catálogos declarados no disco.
 9. Restrições fundadoras reavaliadas (M3): reconfirmações exigem justificativa; na 3ª reconfirmação de uma restrição, exige-se ADR vinculada em `docs-mentor/adrs/`.
+10. A narrativa da tarefa (`.md`) não contiver a seção `## Desfecho` (ex.: `## Desfecho e Validação Real`) preenchida, documentando o comportamento real observado na validação, armadilhas técnicas/ambiente e desfecho dos gates.
 
 **Como registrar evidências e validação:**
 - Humano aprovou: `mentor task validar <ID> --aprovado --evidencia "<passos executados e resultado observado, min 30 chars>"` (ou `--casos <arquivo>` apontando catálogo conferido).
@@ -229,11 +230,12 @@ Gates locais do mentor devem ser rápidos para não desencorajar a execução co
 
 ## Fechamento
 
-A narrativa é o texto livre da tarefa, voltada para aprendizado humano, com teto expandido de 10.000
-caracteres (a IA consome o `.json` da tarefa concluída quando precisa apenas do resumo operacional):
+A narrativa é o texto livre da tarefa, voltada para estudo e aprendizado humano, com teto expandido de 10.000
+caracteres (a IA consome o `.json` da tarefa concluída quando precisa apenas do resumo operacional).
+Antes de solicitar o Portão 2, a IA **deve redigir ativamente a seção `## Desfecho e Validação Real`** na narrativa:
 decisões tomadas · o que **não** foi feito e por quê · **armadilhas técnicas e aprendizados reais de
-testes manuais** (conflitos de porta/cache, persistência, peculiaridades de ambiente, falhas conceituais
-de UX). Resumo protocolar breve que omite armadilhas e histórico útil não é aceito. O resto o script grava.
+testes manuais** (conflitos de porta/cache, concorrência, persistência, peculiaridades de ambiente, falhas conceituais
+de UX). Resumo protocolar breve que omite armadilhas e histórico útil não é aceito. A trava mecânica no CLI serve de garantia para impedir omissões. O resto o script grava.
 
 Duas listas separadas, e a separação é o que impede tarefa de gerar tarefa:
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/.mentor/scripts/cmd-tarefa.ts b/.mentor/scripts/cmd-tarefa.ts
index ead3aa2..48fc1af 100644
--- a/.mentor/scripts/cmd-tarefa.ts
+++ b/.mentor/scripts/cmd-tarefa.ts
@@ -500,6 +500,9 @@ export function iniciar(id: string, flags: Flags = {}): void {
           '',
           '## Aprendizados ou armadilhas',
           'Nenhum identificado alem do caso tratado.',
+          '',
+          '## Desfecho e Validacao Real',
+          `${MARCADOR} resultado da validacao manual e comportamento real observado no app, armadilhas tecnicas/ambiente e conclusao dos gates`,
         ].join('\n'),
       )
     } else {
@@ -513,6 +516,9 @@ export function iniciar(id: string, flags: Flags = {}): void {
             '',
             '## A tarefa que isto destrava',
             `${MARCADOR} o ID, ou "nenhuma: a resposta foi nao"`,
+            '',
+            '## Desfecho e Validacao Real',
+            `${MARCADOR} resultado da exploracao/validacao, armadilhas tecnicas/ambiente e conclusao`,
           ]
         : [
             '## Decisoes tomadas',
@@ -526,6 +532,9 @@ export function iniciar(id: string, flags: Flags = {}): void {
             '',
             '## Aprendizados',
             `${MARCADOR} o que a proxima tarefa deveria saber. "Nada" e resposta legitima`,
+            '',
+            '## Desfecho e Validacao Real',
+            `${MARCADOR} resultado da validacao manual e comportamento real observado no app, armadilhas de ambiente/concorrencia/UX e conclusao dos gates`,
           ]
       escreverTexto(narrativa, [`# ${tarefa.id} · ${tarefa.titulo}`, '', ...secoes].join('\n'))
     }
@@ -1082,8 +1091,21 @@ export function finalizar(id: string, flags: Flags = {}): void {
     } else {
       impedimentos.push('narrativa ausente')
     }
-  } else if (!tarefa.plano_ref && lerTexto(narrativa).includes(MARCADOR)) {
-    impedimentos.push(`marcador ${MARCADOR} nao preenchido na narrativa`)
+  }
+
+  if (existe(narrativa)) {
+    const conteudoNarrativa = lerTexto(narrativa)
+    if (!tarefa.plano_ref && conteudoNarrativa.includes(MARCADOR)) {
+      impedimentos.push(`marcador ${MARCADOR} nao preenchido na narrativa`)
+    }
+    const matchDesfecho = /(?:^|\n)#{1,3}\s*(?:\d+\.\s*)?Desfecho[^\n]*(?:\n([\s\S]*?))?(?=\n##?\s|$)/i.exec(conteudoNarrativa)
+    if (!matchDesfecho) {
+      impedimentos.push(
+        "A narrativa da tarefa ainda nao contem a secao '## Desfecho'. Conforme o processo de Fechamento, registre a secao antes de finalizar descrevendo: (1) resultado da validacao manual e comportamento real observado no app; (2) armadilhas tecnicas, peculiaridades de ambiente ou aprendizados da sessao (concorrencia, persistencia, cache, UX); (3) status final dos gates e conclusao.",
+      )
+    } else if (!matchDesfecho[1]?.trim()) {
+      impedimentos.push("A secao '## Desfecho' da narrativa esta vazia. Registre o comportamento observado, armadilhas tecnicas e conclusao.")
+    }
   }
 
   for (const [nome, decl] of Object.entries(ctx.gates)) {
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/AGENTS.md b/AGENTS.md
index d94c8aa..a2d4e96 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -2,4 +2,6 @@ Antes de qualquer outra coisa, leia `.mentor/nucleo.md`.
 
 Regra de Contexto e Tokens: Arquivos com sufixo `--estudo-humano.md` (em `docs-mentor/tarefas/concluidas/`) contêm o planejamento rico voltado para estudo humano. IAs NUNCA devem carregar ou ler esses arquivos por padrão. Para histórico e contexto, consulte os arquivos `.json` ou execute comandos do Mentor. A única exceção é se o usuário pedir explicitamente para investigar o design original de uma regressão.
 
+Fechamento de Tarefas e Desfecho: Antes de pedir o Portão 2 ou rodar `node mentor.mjs task finalizar`, preencha ativamente a seção `## Desfecho e Validação Real` na narrativa da tarefa (`docs-mentor/tarefas/abertas/<ID>.md`). O CLI possui uma trava que bloqueia o fechamento se a seção estiver ausente. Registre: (1) comportamento real observado nos testes manuais; (2) armadilhas técnicas, peculiaridades de ambiente ou aprendizados da sessão (concorrência, persistência, cache, UX); (3) desfecho dos gates e conclusão.
+
 Problema no proprio mentor-agent: corrija no `.mentor/` deste projeto e registre em `docs-mentor/melhorias-do-pacote.md`, seguindo a regra do topo desse arquivo.
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/docs-mentor/patches-do-pacote.json b/docs-mentor/patches-do-pacote.json
index 49918c5..4981c6d 100644
--- a/docs-mentor/patches-do-pacote.json
+++ b/docs-mentor/patches-do-pacote.json
@@ -6,180 +6,180 @@
       "versao_base": "0.12.0",
       "digest_base": "4185bb1608603a65",
       "digest_local": "667023c555a83890",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "processos/entrega.md",
       "versao_base": "0.12.0",
       "digest_base": "cd4f10d62932cfb6",
       "digest_local": "ca17f4623b922a0f",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/arquivos.ts",
       "versao_base": "0.12.0",
       "digest_base": "2ff60b0af6181757",
       "digest_local": "ff6999d7ef6d3e3b",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cli.ts",
       "versao_base": "0.12.0",
       "digest_base": "d5f2b2e9262b6e68",
       "digest_local": "182297c13cdc2f9c",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cmd-doctor.ts",
       "versao_base": "0.12.0",
       "digest_base": "c03c46f22e34b789",
       "digest_local": "852acc9cc6942f8d",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cmd-gates.ts",
       "versao_base": "0.12.0",
       "digest_base": "dc5b327389ce58c6",
       "digest_local": "ecbf0201f121b7cb",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cmd-hooks.ts",
       "versao_base": "0.12.0",
       "digest_base": "173633a8c8a3a195",
       "digest_local": "81e483c7e36e51f1",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cmd-merge.ts",
       "versao_base": "0.12.0",
       "digest_base": "038f6bf4e9edc3c7",
       "digest_local": "50ec28b00f081d1a",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cmd-pacote.ts",
       "versao_base": "0.12.0",
       "digest_base": "4748bbbfb950c9a8",
       "digest_local": "e602b9689e8325ba",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cmd-tarefa.ts",
       "versao_base": "0.12.0",
       "digest_base": "5ea2e9b95009767b",
-      "digest_local": "f87df6cd11e145d9",
-      "tarefa_ref": "TASK-CHORE-027",
+      "digest_local": "dfeee372ba660fce",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 23:52"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cmd-verificar.ts",
       "versao_base": "0.12.0",
       "digest_base": "f5238adff24c3fc6",
       "digest_local": "a83ec9264c172dbb",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/tipos.ts",
       "versao_base": "0.12.0",
       "digest_base": "2f32c8345fbec535",
       "digest_local": "fc55982e5b89e547",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/vistas.ts",
       "versao_base": "0.12.0",
       "digest_base": "6de2e1df47ed31ba",
       "digest_local": "69420f976976a977",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cmd-patches.ts",
       "versao_base": "0.12.0",
       "digest_base": null,
       "digest_local": "67a40a0840557a64",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/cmd-plano.ts",
       "versao_base": "0.12.0",
       "digest_base": null,
       "digest_local": "40cc73a77f2fcb3c",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/executor-gates.ts",
       "versao_base": "0.12.0",
       "digest_base": null,
       "digest_local": "9dad0b885b20ca9d",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/fingerprint.ts",
       "versao_base": "0.12.0",
       "digest_base": null,
       "digest_local": "b3e6b049597214d8",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "nucleo.md",
       "versao_base": "0.12.0",
       "digest_base": "18b7f8dd23e835e7",
-      "digest_local": "63116ecf9cb1925c",
-      "tarefa_ref": "TASK-CHORE-027",
+      "digest_local": "8e761944067ccbcb",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "processos/tarefa.md",
       "versao_base": "0.12.0",
       "digest_base": "d2122d3ad6e504ee",
-      "digest_local": "aed85014f97075fd",
-      "tarefa_ref": "TASK-CHORE-027",
+      "digest_local": "cb8880b2dcfd42a6",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     },
     {
       "arquivo": "scripts/sensivel.ts",
       "versao_base": "0.12.0",
       "digest_base": "4cc2eb75d9862289",
       "digest_local": "f9869fbed707492e",
-      "tarefa_ref": "TASK-CHORE-027",
+      "tarefa_ref": "TASK-CHORE-028",
       "evidencia_teste": null,
-      "registrado_em": "16/09/26 21:46"
+      "registrado_em": "17/09/26 09:27"
     }
   ]
 }
# c4aa0e3 · feat(TASK-RF-046, TASK-CHORE-028): ordenar romaneios por uso mais recente e exigir secao de desfecho (#63)
diff --git a/docs-mentor/requisitos/requisitos.json b/docs-mentor/requisitos/requisitos.json
index aecd59d..225812c 100644
--- a/docs-mentor/requisitos/requisitos.json
+++ b/docs-mentor/requisitos/requisitos.json
@@ -777,17 +777,19 @@
     "enunciado": "Ordenar a lista de romaneios salvos do uso mais recente para o mais antigo, independente da data de importacao",
     "historia": null,
     "prioridade": "importante",
-    "status": "pendente",
+    "status": "implementado",
     "criterios_aceite": [
       "Importar um romaneio, abrir qualquer rota dele (Sumario ou mapa) ou editar o roteiro de uma rota atualiza o uso do romaneio",
       "O romaneio usado por ultimo aparece primeiro; o segundo e o usado antes dele, e assim por diante",
       "Romaneio nunca usado depois do registro de uso se ordena pela data de importacao",
       "Reimportar o mesmo arquivo conta como uso"
     ],
-    "tarefas": [],
+    "tarefas": [
+      "TASK-RF-046"
+    ],
     "adr": null,
     "criado_em": "14/09/26 19:56",
-    "implementado_em": null,
+    "implementado_em": "17/09/26 08:04",
     "pendente_de_validacao": false
   },
   {
```

## Requisitos citados pelo lote

### RF-60 (RF) · implementado

Ordenar a lista de romaneios salvos do uso mais recente para o mais antigo, independente da data de importacao

- Importar um romaneio, abrir qualquer rota dele (Sumario ou mapa) ou editar o roteiro de uma rota atualiza o uso do romaneio
- O romaneio usado por ultimo aparece primeiro; o segundo e o usado antes dele, e assim por diante
- Romaneio nunca usado depois do registro de uso se ordena pela data de importacao
- Reimportar o mesmo arquivo conta como uso

## O que o script ja mediu

Fatos, nao vereditos. Quem da o nivel e voce.

- TASK-BG-024: 2 arquivo(s) nos commits da tarefa sem constar no plano.muda: .mentor/scripts/cmd-tarefa.ts, AGENTS.md
- TASK-BG-024: o gate "testes" teve o vermelho dispensado: "TDD executado com falha comprovada no teste unitario antes da correcao do reducer". Auditor: verificar se ha prova por mutacao
- TASK-BG-024: tarefa sensivel (ui) com revisao humana declarada: "Validado pelo usuario no mapa: ao editar parada e aumentar raio para 50m inclui 4 enderecos e ao reduzir para 30m remove, persistindo corretamente ao salvar" (validacao manual atendida)
- TASK-RF-046: 4 arquivo(s) nos commits da tarefa sem constar no plano.muda: .mentor/nucleo.md, .mentor/processos/tarefa.md, .mentor/scripts/cmd-tarefa.ts, AGENTS.md
- TASK-RF-046: o humano sugeriu a solucao ("lastUsedAt por romaneio (store propria no IndexedDB de romaneios); fallback importedAt") e o plano comparou 2 alternativa(s). Confira se a escolhida resolve o caso do pedido original, e nao so' a sugestao
- TASK-RF-046: o gate "testes" teve o vermelho dispensado: "cobertura por mutacao comprovada nos testes de ordenacao e persistencia de lastUsedAt". Auditor: verificar se ha prova por mutacao
- TASK-RF-046: tarefa sensivel (persistencia, ui, gates_e_execucao) com revisao humana declarada: "Testado no navegador importando romaneio e abrindo rota no Sumario; a lista de romaneios salvos reordena corretamente priorizando o uso mais recente e mantendo os anteriores." (Regra 4 atendida)

## Fora das tarefas do lote

So' fatos, sem conteudo: nao e' material desta auditoria. Um commit que toca codigo sem tarefa e' achado; o resto e' contexto.

Nada.

## Como entregar o veredito

Edite `docs-mentor/auditorias/AUD-006.json`:

- `veredito`: `APROVADO` | `APROVADO COM RESSALVAS` | `REPROVADO`
- `nao_verificado`: lista. **Nunca pode ficar vazia** — nenhuma auditoria verifica tudo, e dizer o contrario e o sinal mais claro de auditoria quebrada.
- `pendencias`: cada achado com `nivel` (`bloqueia` | `recomendacao` | `observacao`), `descricao` e `tarefas` (os IDs a que se refere).
  Deixe `destino`, `ref` e `resolvida_em` em `null`: **quem decide o destino e o humano, nao voce.**

Depois rode:

```
node mentor.mjs auditar registrar AUD-006
```

O comando recusa: marcador nao preenchido · `nao_verificado` vazio · achado `bloqueia` com veredito `APROVADO` · destino preenchido por voce.
