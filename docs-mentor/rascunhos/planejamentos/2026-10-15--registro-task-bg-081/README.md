# Registro da TASK-BG-081 (Codex): receitas que não seguiram

> Registro de 15/10/2026. A TASK-BG-081 foi encerrada como **absorvida pela TASK-BG-082** por decisão do
> operador: as duas receitas dela não superaram a "Âncoras na Rota do Operador" nos testes A a E. O código
> foi descartado; ficam aqui as ideias, as descobertas e as medições, **sem código**, para não se perderem.

## O que havia nesta pasta

| Arquivo | Conteúdo |
|---|---|
| `README.md` | este resumo: o que foi tentado, o que se aprendeu e o destino de cada ideia |
| `narrativa-TASK-BG-081.md` | narrativa completa da tarefa no worktree do Codex (planos v1 a v11, gates, validações) |
| `plano-receita-A-E.md` | plano da família de receitas v2 (Portfólio e Continuação), aprovado e não implementado |
| `analise-raciocinio-A-E.versao-codex.md` | reescrita da análise dos testes A–E feita pelo Codex na pasta principal; a versão oficial é a de `__utilidades-back-office__/romaneios/testes/analise-raciocinio-A-E.md` |
| `analises-por-teste/` | uma análise algorítmica por teste (A, B, C, D opção 1, D opção 2, E), com hipóteses e controles |

## Linha do tempo

1. **Agrupamento Dinâmico por Custo de Rota (v1, 12/10).** Sequência fixa do Vizinho Mais Próximo sobre os
   endereços crus; depois, inclusão gulosa de vizinhos numa parada quando o tempo total da rota inteira
   caía (veículo + caminhada + atendimento + 30 s por parada). Âncoras a cada 10 m em vias dirigíveis,
   caminhada até 40 m por endereço, raio de busca de 150 m (parâmetro editável).
2. **Busca Conjunta de Paradas, Ordem e Âncoras (v4 a v11).** Escolha conjunta de partição, âncoras e
   ordem, avaliada pela rota completa com o A* por tempo (descrição abaixo).
3. **Plano da família v2 (15/10).** Duas variantes sobre o mesmo modelo: *Portfólio* (várias sementes e
   movimentos intercalados) e *Continuação* (busca em feixe com estados parciais). Aprovado pelo operador,
   não implementado. Está em `plano-receita-A-E.md`.

## Como funcionava a Busca Conjunta v1

Descrição do próprio Codex, resumida:

- Gerava paradas candidatas: para cada entrega, âncoras em vias dirigíveis num raio de 150 m, a cada 10 m;
  para cada âncora, grupos de entregas dentro do limite de pacotes por parada. O raio limitava a busca de
  âncoras, não a caminhada.
- Montava soluções completas (partição, âncoras e ordem) e avaliava cada uma por
  **J = tempo veicular do A* por tempo + overhead das paradas + caminhada** (atendimento e distância fora).
- Exigia cobertura de todos os endereços e conexão provada pela malha. Com poucas opções, enumerava até
  **150 avaliações exatas**; acima disso, busca heurística (LNS) a partir de algumas soluções iniciais,
  trocando âncoras, dividindo e juntando grupos, transferindo entregas e trocando posições, com teto de
  **500 avaliações**. Sem garantia de ótimo.
- Só aceitava o motor A* por tempo; o Valhalla ficava como comparação separada.

## Resultados medidos

| Caso | Referência humana | Melhor da BG-081 | Observação |
|---|---|---|---|
| Teste A (A* por tempo, objetivo J) | 355,4 s | Busca Conjunta 540,4 s; Agrupamento Dinâmico 338,4 s | Dinâmico só ganhou por parar no nó do cruzamento |
| Teste E (A* por tempo, dossiê) | 1165,95 | Dinâmico 1248,08 (+7,0%); Busca Conjunta 1652,03 | Dinâmico levou 5+6 para a Garcia d'Ávila no fim (volta de 836 m) |
| Teste 2 antigo (único válido para âncora) | 155,1 s | Busca Conjunta 137,0 s (−11,7%) | Moveu a âncora 10,9 m para a rua vizinha |
| Testes 1, 3/1, 3/2, 4 antigos | — | resultados mistos; 1 e 3/2 não terminaram | O operador reclassificou: só o Teste 2 valia para a hipótese de âncora |

Na mesma malha, a TASK-BG-082 reproduziu a partição, a ordem e os 937 m do operador em A e E, e chegou à
mesma distância de veículo dele em A, B, C e D (opção 1).

## Descobertas que continuam valendo

| Descoberta | Estado na `main` em 15/10/2026 | Destino sugerido |
|---|---|---|
| **Cancelar a rodada quebra com `DataCloneError`**: `RunControls.tsx` passa `onCancel` direto ao `onClick`, e o evento do clique vira o `reason` de `cancelRun` (`browser/hooks/useLabRunner.ts`), que não pode ser enviado ao worker | defeito presente | tarefa curta de correção (UI do laboratório) |
| **A* por tempo perde o contexto entre pernas**: cada perna começa sem aresta anterior; uma conversão na saída de uma parada pode sumir ou ser contada errado | presente; afeta também a BG-082 | tarefa de avaliação contínua da sequência (onda 2 do plano v2) |
| **Map matching na ponta da aresta**: quando a projeção cai no nó final, criar nó sintético isola o cruzamento; o Codex reaproveitava o nó real e dava nós sintéticos distintos a pontos diferentes na mesma aresta | a correção estava sem commit na pasta principal (`src/utils/routing/match.ts`) e foi descartada | reavaliar numa tarefa do produto, com teste próprio |
| **Snapshot da malha perde `turnRestrictions`** ao reconstruir `coords/adj` (`node/snapshotAdapter.ts`) | presente | corrigir quando houver replay offline |
| **Caminhada arredondada por parada** em `core/evaluateGrouped.ts` pode decidir empates de agrupar ou separar | presente | avaliar junto da calibragem |
| **Valhalla não serve para busca de âncora** sem preparar as âncoras novas (a matriz só aquece os pontos do cenário) | a BG-082 resolveu chamando `preparar` dos provedores | resolvido na BG-082 |
| **Cruzamento como área proibida, com geometria** (largura da via, contorno) em vez de distância fixa ao nó | a BG-082 usa folga fixa de 8 m ao nó | ideia para calibrar a R6 |
| **Diversidade de candidatos antes dos cortes**: grupos grandes consumiam o limite de configurações | específico da Busca Conjunta | lição para buscas futuras |
| **A referência humana nunca pode ser entrada da receita** (o Codex chegou a passar a âncora humana e obteve um empate circular, depois retirado) | regra de `referenceEvaluation.ts` | manter |

## Divergência de abordagem com a BG-082

O plano v2 do Codex **não** impunha a regra "a pé só até o próximo cruzamento da transversal", nem um teto
rígido de caminhada: deixava a decisão inteiramente ao tempo total. A BG-082 aplica essa regra como filtro
de candidatas, porque o operador a declarou (resposta 6 da análise). Se um caso real mostrar que o filtro
corta uma solução melhor, o plano v2 é o ponto de partida para relaxá-lo.

Ideias do plano v2 que não estão na BG-082 e podem servir depois: sementes vindas de outras receitas,
busca em feixe com estados parciais (comparar continuações), avaliação contínua do A* entre pernas,
classificação de âncora como proibida, fora da área ou incerta, e um harness de replay offline dos
testes A–E com snapshot da malha.

## O que foi descartado

- Ramo remoto `wip/task-bg-081` e o worktree `~/.codex/worktrees/anchor-refinement` (código das receitas
  Agrupamento Dinâmico, Busca Conjunta e refinamento de âncoras do OR-Tools, e alterações no runner, no
  registro, nas capacidades e no A* por tempo).
- Na pasta principal: a reescrita de `analise-raciocinio-A-E.md` (arquivada aqui como versão do Codex), os
  arquivos `analise-algoritmica.md` e `plano-receita-A-E.md` (arquivados aqui) e as alterações sem commit em
  `src/utils/routing/match.ts`, `src/__tests__/utils/routing/match.test.ts` e
  `__utilidades-back-office__/routing-lab/providers/localRoadProvider.test.ts`.
- A habilidade pessoal `analisar-raciocinio-de-roteirizacao`, criada pelo Codex em
  `/home/th/.codex/skills/`, fica fora do repositório e não foi tocada.
