# TASK-BG-094 · Laboratório: a seção 2.2 do dossiê (core/exportReport.ts) diz sempre 'Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x)', mas desde a TASK-BG-093, com malha OSM, par sem caminho não é estimado e a tentativa falha com o motivo; a estimativa (linha reta x 1,35) só vale sem malha (provedor sintético). A linha passa a dizer o que a rodada usou: com malha, sem estimativa; sem malha, estimativa geodésica x 1,35


<!-- mentor:plano:inicio -->
## Plano técnico (Portão 1)

### Problema

A seção 2.2 do dossiê (`__utilidades-back-office__/routing-lab/core/exportReport.ts`, generateFullLabReport) escreve
sempre "Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x)". Visto na rodada
run_2026-10-18T04-15-28-165Z (A* por tempo, malha OSM de 1465 nós). O texto contradiz o código em todos os motores:

| Rodada | O que o código faz (`providers/prepareLabRun.ts`) |
|---|---|
| Local A* e A* por tempo com malha | sem estimativa: par sem caminho volta sem caminho e a tentativa falha com o motivo (TASK-BG-093) |
| Valhalla | sem `fallbackProvider`: par sem caminho volta sem caminho |
| Sem malha (sintético) | todo trecho estimado: veículo pela linha reta × 1.25 (`SyntheticRoadProvider`), caminhada pela linha reta (`LocalWalkingProvider` sem malha) |

O fator 1.35 só existe na estimativa dos provedores Local A* e A* por tempo quando ligada, o que hoje só acontece
nas ferramentas de bancada (`node/benchmarkOrtools.ts`, `node/compararTempo.ts`), nunca numa rodada do laboratório.

### O que muda

- **[MODIFY]** `__utilidades-back-office__/routing-lab/providers/syntheticRoadProvider.ts`: exporta
  `DEFAULT_SYNTHETIC_DETOUR_FACTOR = 1.25` e o usa como padrão.
- **[MODIFY]** `__utilidades-back-office__/routing-lab/core/exportReport.ts`: a linha "Política de Roteamento" sai do
  motor da rodada (`effectiveEngine`, já lido da evidência): `synthetic` → estimativa (veículo linha reta × fator da
  constante, caminhada linha reta); demais → sem estimativa, a tentativa falha com o motivo.
- **[MODIFY]** `__utilidades-back-office__/routing-lab/core/exportReport.test.ts`: os dois critérios abaixo.

### Critérios de aceite

1. Com malha (Local A*, A* por tempo) e no Valhalla, o dossiê não fala em fallback nem em 1.35x e diz que par sem
   caminho não é estimado e a tentativa falha com o motivo.
2. Sem malha, o dossiê diz que todo trecho é estimado: veículo pela linha reta × 1.25 (da constante) e caminhada
   pela linha reta.

### Fora do escopo

O 1.35 das ferramentas de bancada (`benchmarkOrtools`, `compararTempo`), que ligam a estimativa de propósito.

### Validação

Teste automatizado (vermelho antes do verde) e gates declarados. Na tela: exportar o dossiê de uma rodada e ler a
seção 2.2.
<!-- mentor:plano:fim -->

## Resumo da correcao
PREENCHER: causa identificada e correcao aplicada

## Aprendizados ou armadilhas
Nenhum identificado alem do caso tratado.

## Roteiro Sugerido de Validacao Manual (Usuario)
Sugestoes praticas de passos no app e pontos de atencao para teste visual/funcional quando aplicavel (orientativo/sem bloqueio em prototipo).

## Desfecho e Validacao Real
PREENCHER: resultado da validacao manual e comportamento real observado no app, armadilhas tecnicas/ambiente e conclusao dos gates
