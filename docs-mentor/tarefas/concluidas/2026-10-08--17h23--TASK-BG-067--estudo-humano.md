# TASK-BG-067 · Laboratorio: card Resultados da Rodada e log com parcelas separadas e sem coluna Status

<!-- mentor:plano:inicio sha256="3a61f2ed09465d4ddafb25cef0af3352873d30ba9a1a9ed975b33c4a20ab89e9" -->

## Plano aprovado (Portao 1, 08/10/26)

Fatia B do epico TASK-BG-062 (itens 10, 2 e apresentacao do 9). Consome `core/formatDuration.ts` (fatia A).

### Desenho aprovado (apos tres rodadas de revisao com o mantenedor)
- **Tabela transposta (matriz de comparacao):** receitas nas colunas, metricas nas linhas, agrupadas por secao (Score, Distancia, Tempo, Execucao). Proposta do mantenedor; substitui a tabela larga com cabecalho em dois niveis que eu tinha proposto.
- **Referencia sempre na 1a coluna a esquerda, fundo lilas, fora do ranking** (nao disputa ranking nem verde; decisao vigente de `core/eligibility.ts` mantida). O **1o colocado vem em seguida, com destaque** (barra no topo, selo "1o colocado", fundo tingido). Depois as demais pelo ranking da regua ativa; inelegiveis no fim.
- **Nome curto** no cabecalho (campo `shortName` curado no registro); nome completo no `title` (mouse) e clique alterna o nome completo no proprio cabecalho. "Ver no mapa" fica so na linha Acoes.
- **Iguais mesclados:** linha de contexto (a pe, entrega, parada, retornos) com o mesmo valor exibido em todas as receitas vira uma celula "igual nas N". Com uma receita so, nada mescla.
- **Verde em todo total:** menor valor de cada linha de total entre as receitas; empates todos verdes; parcelas e linhas mescladas sem verde.
- **Parcelas (item 9):** entrega com `N x base + M x adicional` (so se fechar com o `serviceSeconds` da rodada, usando as premissas do manifesto); parada `paradas x tempo` (o app nao cobra); semaforos, conversoes e retornos em linhas proprias.
- **Padrao do projeto:** React + shadcn (new-york) + Tailwind com tokens do tema; primitiva `Table` do shadcn criada em `src/components/ui/table.tsx`. Do HTML de referencia colado, so o visual; descartados cabecalho "Comparativo...", seletor de modo, "Exportar relatorio", cartoes de insights e textos inventados.
- **Log segue o card:** `generateComparisonReport` (Copiar Log) transposto pelo mesmo modelo: so linhas que variam, linha "Iguais em todas", legenda nome curto -> completo.

### O que muda, arquivo por arquivo
- `src/components/ui/table.tsx` - NOVO: primitiva shadcn Table (new-york), ausente no projeto
- `__utilidades-back-office__/routing-lab/core/comparisonColumns.ts` - NOVO: modelo de linhas do comparativo (secao, rotulo, valor, formato, e-total, regra de igual, melhor valor) + ordem das colunas (referencia primeiro, ranking, inelegiveis) + nome curto; consumido pelo card e pelo log
- `__utilidades-back-office__/routing-lab/core/comparisonColumns.test.ts` - NOVO: ordem, mescla de iguais, verde (empates, sem referencia), nome curto
- `__utilidades-back-office__/routing-lab/core/recipe.ts` - campo opcional shortName em Recipe
- `__utilidades-back-office__/routing-lab/core/registry.ts` - shortName curado nas 15 receitas
- `__utilidades-back-office__/routing-lab/core/evaluateGrouped.ts` - summarizeDeliveryService(entregas, premissas) reaproveitando computeDeliveryServiceSeconds
- `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx` - tabela transposta (receitas em colunas, referencia sempre a esquerda com fundo lilas, 1o colocado em seguida com destaque, secoes de linha, iguais mesclados, verde no melhor de cada total, coluna de metricas fixa, linha de Acoes, legenda), shadcn Table/Badge/Button
- `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx` - reescrita para o layout em colunas
- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` - calcula o resumo de entrega (premissas do manifesto da rodada) e passa ao card
- `__utilidades-back-office__/routing-lab/core/exportReport.ts` - generateComparisonReport (Copiar Log) transposto pelo mesmo modelo: so linhas que variam, linha 'Iguais em todas', legenda nome curto -> completo; decomposicao com entrega N x base + M x adicional e parada; dossie passa o resumo
- `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` - log transposto, iguais e legenda

### Riscos
- Muitas receitas voltam a alargar o card; coluna de metricas sticky e nome curto mitigam.
- Premissas alteradas apos a rodada: o detalhe N x base + M x adicional so aparece se fechar com o serviceSeconds; senao, so o total.
- Receitas clonadas tem outro id: nome curto busca por recipeId, depois templateId, depois corte do nome.

### Avaliacao
G, complexidade moderada, dominante acoplamento (card <-> log) + validacao visual. Habilidades: `ui-design`, `test-design`. Sem motor, score, elegibilidade ou dependencia nova.

### Gates
`npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` via `node mentor.mjs task gates TASK-BG-067`.

<!-- mentor:plano:fim -->

## Escopo anotado antes do plano

Fatia B do epico TASK-BG-062 (itens 10 + 2, e a apresentacao do item 9). **Depende da TASK-BG-066** (usa o
formatador de tempo unico). O plano tecnico vem quando a fatia for puxada.

- **Item 10 — card "Resultados da Rodada" (`browser/components/ComparisonTable.tsx`, ~805 linhas, 15 colunas):**
  o Score permanece; **sai a coluna Status** (falha / fora do ranking vira marca ao lado do nome);
  **entram** tempo de entrega e tempo de parada; e um **segundo cabecalho "iguais em todas as receitas
  exibidas"** agrupando o que nao muda entre as receitas da aba (paradas, caminhada, entrega, parada), no
  lugar de colunas que repetem o mesmo valor.
- **Item 2 — tempo de entrega por parada no card:** `N entregas x base + M extras x adicional` (regra de
  atendimento da TASK-BG-042; ja resolvida nos popups do mapa).
- **Item 9 (apresentacao):** cada parcela que entra no calculo aparece separada no card e no log --
  veiculo (distancia e tempo), caminhada (rede + trecho final), entrega normal (base), entrega adicional
  (pacotes extras), tempo de parada (sobretaxa) e as penalidades que entram na conta. A maioria ja existe
  em `metrics`/`walkLegs`; o dado de caminhada por endereco que falta e a TASK-BG-068 (fatia C).
- **Log segue o card:** o "Copiar Log" e `generateComparisonReport` (`core/exportReport.ts`), chamado em
  `browser/components/ComparisonTable.tsx:553`; a tabela comparativa do dossie e o "Copiar Log" seguem o card.

Achado (descoberta da BG-062): o laboratorio cobra o tempo de parada; o app nao cobra -- manter a distincao
clara ao exibir.

## Decisoes tomadas
- **Tabela transposta (matriz de comparacao)** por proposta do mantenedor, no lugar da tabela larga com cabecalho em dois niveis que eu tinha proposto.
- **Modelo unico em `core/comparisonColumns.ts`** (colunas + linhas), consumido pelo card e pelo Copiar Log: ordem, mescla de iguais, destaque do melhor e nome curto vivem num ponto so.
- **Referencia = categoria "reference"** (referencia humana **e** baseline bruta, como a Ordem Original): sempre na 1a coluna, fundo lilas, fora do ranking e do verde. Decisao do mantenedor ("melhor nao disputar, sempre em primeiro") estendida a baseline bruta porque o card atual ja a tratava como referencia (selo Ref, sem trofeu).
- **Ranking sobre todas as tentativas** mesmo dentro de uma aba (como o card ja fazia); as colunas vem da aba.
- **Verde:** menor valor de cada linha de total entre as receitas; empates todos verdes; nao vai em parcelas nem linhas mescladas.
- **Mescla:** so linhas de contexto (a pe, entrega, parada, semaforos/conversoes/retornos) e so com 2+ receitas; escopo "all" (todas iguais) ou "recipes" (receitas iguais, referencia diferente, com a celula da referencia mantida).
- **Entrega:** `N x base + M x adicional` via `summarizeDeliveryService` com as premissas **do manifesto da rodada**, exibido so se fechar com o `serviceSeconds` medido.
- **Baseline no delta mostra "base"** (antes "0.0%").
- **Log:** Markdown nao mescla celula, entao as linhas iguais viram a lista "Iguais nas receitas exibidas" acima da tabela; linha "Modalidade" e legenda de nomes curtos -> completos; melhor valor em negrito.
- **Padrao do projeto:** `Table` do shadcn criada em `src/components/ui/table.tsx`; `Badge` e `Button` reaproveitados; tokens do tema. Do HTML de referencia colado, so o visual.
- **Motor e formula no cabecalho do card, sempre** (pedido do mantenedor na 1a validacao visual): a faixa "Motor de rotas" que ficava acima dos cartoes de trade-off foi movida para o cabecalho (descricao vira tooltip), ao lado da formula (nome + unidade). O selo de parametros do Valhalla continua so no Valhalla. O Copiar Log ganhou a linha "Motor de Roteamento".

## O que nao foi feito, e por que
- Cabecalho "Comparativo de Metodos...", seletor "Modo agrupado/individual", "Exportar relatorio", cartoes de insights e textos do HTML de referencia: descartados (repetem o que o card ja tem ou inventam informacao).
- Dado de caminhada pela rede por endereco: e a fatia C (TASK-BG-068).
- Penalidades do Valhalla: TASK-BG-063.
- Linha de coorte no cabecalho de cada receita: saiu (a lista de coortes continua no texto acima da tabela).

## Testes de descoberta
- **Baseline bruta tambem e referencia:** os testes antigos tratavam a Ordem Original como "Ref" fora do trofeu; o modelo passou a usar a categoria `reference`, nao so a referencia humana.
- **Log perdeu a modalidade:** o teste "report agrees with operational dossier" pegou que a tabela transposta nao dizia mais individual/agrupada; voltou como linha "Modalidade".
- **Log perdeu motivos de inelegibilidade** de referencias nao humanas ao tratar a baseline bruta como referencia; restaurado o comportamento antigo (so a referencia humana omite o motivo).
- **"1 paradas"**: plural corrigido na linha Parada e na decomposicao.
- **Receita que falhou impedia a mescla** (achado no print da 1a validacao): a coluna do OR-Tools com "—" entrava na comparacao de iguais, entao "A pe" e "retornos" nao mesclavam e ficavam verdes em todas. Corrigido: so colunas com valor entram na comparacao; a celula mesclada tem inicio e largura proprios e a coluna sem valor mantem o "—". Virou teste.
- **Selo do motor mostrava a selecao atual da tela, nao o motor da rodada** (achado no print da 2a validacao: "Local (A*)" numa rodada com semaforos/conversoes, que so o A* por tempo produz). O manifesto nao grava o motor; o card agora usa a evidencia da rodada primeiro (trecho Valhalla => Valhalla; trecho com parcelas de tempo => A* por tempo) e so cai na selecao da tela sem evidencia. Virou teste.

## Aprendizados
- Para poucas entidades e muitos atributos que crescem, a matriz transposta escala melhor que colunas: as linhas crescem para baixo e os rotulos longos cabem.
- Card e log precisam do mesmo modelo; os testes do log foram o que denunciou as perdas de informacao (modalidade, motivos) na transposicao.
- Testes de UI que acham a receita por `<tr>` quebram em qualquer transposicao; os novos localizam a celula pelo cruzamento `row-<id>` x `column-<attemptId>`.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Rodar o laboratorio com o romaneio `06-07-2026.xlsx` (5 receitas agrupadas + referencia).
2. Aba **Todas**: referencia na 1a coluna em lilas com "Fora do ranking"; 1o colocado logo depois com barra verde e selo "1o colocado"; linhas que variam (paradas, a pe) aparecem por coluna; entrega mesclada "igual em todas".
3. Aba **Agrupadas**: a pe, entrega e parada viram pilulas "igual nas 5 receitas"; Entrega mostra `61 x 2 min + 22 extras x 30 s`.
4. Verde no menor valor de cada total; empate (Relocate/SPIKE) com os dois verdes; referencia nunca verde.
5. Clicar no nome curto alterna o nome completo; passar o mouse mostra o completo; o olho na linha Acoes seleciona no mapa; "Definir base" muda a base e os deltas.
6. "Copiar Log": lista "Iguais...", tabela transposta com Modalidade, negrito no melhor, legenda de nomes.
7. Rolar para o lado com muitas receitas: a coluna Metrica fica fixa.

## Desfecho e Validacao Real
Comportamento observado nos testes automatizados (suite inteira verde, 1802 testes): card transposto com referencia na 1a coluna, 1o colocado em seguida, mescla de iguais, verde nos totais e parcelas em linhas proprias (`ComparisonTable.test` 18/18 reescrito para colunas); modelo coberto em `core/comparisonColumns.test.ts` (8/8: ordem, mescla all/recipes, sem mescla com 1 receita, metrica de comparacao nunca mescla, verde com empate e sem referencia, entrega so quando fecha, singular de parada, nome curto); log transposto em `exportReport.test` (24/24).

Armadilhas desta sessao:
- **Execucao interrompida por limite de uso** no meio dos testes; o estado ficou anotado aqui e foi retomado sem perda.
- **Transposicao escondeu informacao do log** (modalidade e motivos de inelegibilidade); os testes antigos do log pegaram as duas e ambas foram restauradas.
- **Lint:** so formatacao (prettier), corrigida com `eslint --fix`.

Validacao manual real, 1a rodada (print do mantenedor, romaneio 06-07-2026.xlsx, A* por tempo, 5 agrupadas + OR-Tools com falha + referencia): layout transposto, referencia lilas a esquerda, 1o colocado destacado, verde com empates e parcelas em linhas confirmados; dois ajustes aplicados (motor e formula no cabecalho; mescla com receita que falhou). 2a rodada (print do mantenedor): motor e formula no cabecalho e mescla com a receita que falhou confirmados ("igual nas 5 receitas", OR-Tools com "—"). Mantenedor respondeu **"validado"**. Ajuste posterior so no selo do motor (evidencia da rodada), coberto por teste.

Aviso (fora do escopo, lista do nucleo §6 item 4): o metadado "Motor de Roteamento" do dossie completo (generateFullLabReport) tambem usa a selecao atual da tela, nao a da rodada, porque o manifesto nao grava o motor. Mesmo risco de rotulo errado; candidato a tarefa propria (gravar o motor no manifesto). (mudanca visual; roteiro acima). Em prototipo nao bloqueia, mas o plano pede o olhar antes de fechar.

Gates (worktree, evidencia em `docs-mentor/.evidencias/logs/`): tipos ✓, lint ✓, testes ✓, build ✓.

```json mentor:memoria
{
  "resultado": "Card Resultados da Rodada virou matriz de comparacao (receitas nas colunas, metricas em linhas por secao), com referencia/baseline bruta sempre na 1a coluna em lilas e fora do ranking, 1o colocado em seguida destacado, linhas iguais mescladas, verde no menor de cada total e todas as parcelas do calculo separadas (entrega N x base + M x adicional, parada, semaforos, conversoes, retornos). O Copiar Log segue o mesmo modelo (core/comparisonColumns.ts). Primitiva Table do shadcn adicionada; shortName no registro de receitas.",
  "aprendizados": [
    "Poucas entidades e muitos atributos crescentes pedem matriz transposta: cresce para baixo, rotulos longos cabem, iguais mesclam na linha.",
    "Card e log devem consumir um modelo unico; a transposicao do log escondeu modalidade e motivos de inelegibilidade, que so os testes do log revelaram.",
    "Referencia no laboratorio e a categoria 'reference' (humana e baseline bruta), nao so isReferenceAttempt."
  ],
  "limites_conhecidos": [
    "Com muitas receitas (catalogo de 15 + referencia) o card volta a rolar para o lado; a coluna de metricas e fixa.",
    "O detalhe da entrega so aparece se as premissas do manifesto fecharem com o serviceSeconds medido; senao so o total.",
    "Caminhada pela rede por endereco ainda e agregada (fatia C, TASK-BG-068)."
  ]
}
```
