# TASK-TEST-010 · Detectar colisões entre IDs numéricos e textuais na busca A*

<!-- mentor:plano:inicio -->
## Plano técnico · Portão 1

### Problema e evidência

A* compõe a identidade de cada estado com interpolação textual em `src/utils/routing/aStar.ts`. O tipo público `NodeId` aceita `number | string`, e os mapas do grafo os distinguem. Na reprodução controlada, com coordenadas coincidentes, o nó numérico `7` é um beco sem saída de custo 1 e o nó textual `"7"` tem uma saída até `goal` de custo total 11. A* marca primeiro o estado numérico e colapsa o textual; a busca retorna inalcançável. O Dijkstra independente em `node/oracles.ts` retorna `["start", "7", "goal"]`, custo 11. Renomear o nó textual para `"text:7"` é controle e permite a rota. Isso demonstra violação do contrato sintético; a ocorrência em rota real ainda não foi demonstrada porque os IDs do map matching observados usam prefixo.

### Alternativa escolhida

Codificar o estado por uma tupla estrutural serializada, `JSON.stringify([node, fromNode, pending])`, alinhada ao padrão já usado pelo Dijkstra independente. Map aninhado e chave textual com tags/comprimentos também evitariam colisões, mas acrescentariam estrutura ou código de codificação sem benefício neste estado de três primitivos. Nenhuma dependência nova. A correção não normaliza IDs e não muda A*, custos, penalidades, restrições, ranking ou agrupamento.

### Escopo por arquivo

- `src/utils/routing/aStar.ts`: substituir a chave interpolada pela representação estrutural sem colisão entre número/texto, delimitadores ou valores pendentes.
- `src/__tests__/utils/routing/aStar.test.ts`: adicionar regressão em grafo explícito, com controle e custo conhecido 11.
- `__utilidades-back-office__/routing-lab/node/campaignCases.ts`: gerar casos pequenos com IDs `n` e `String(n)`, ramo numérico barato sem saída, rota textual e variante de renomeação sem colisão.
- `node/campaignProperties.ts`: verificar concordância de alcançabilidade A*/Dijkstra, endpoints e legalidade; a metamorfose compara o grafo original com renomeação bijetiva. Não exigir distância ótima geral, pois o A* aplica penalidades de busca que o Dijkstra físico não modela.
- `node/campaignProperties.test.ts`: seed E3 fixa, número de casos, controle de colisão, controle renomeado e redução reproduzível.
- `node/campaign.ts`: selecionar `--family node-identity`, guardar seed/caminho/fingerprint, emitir artefatos E3 e aceitar replays E1/E2 sem alteração de contrato.
- `node/campaign.test.ts`: conferir execução e replay CLI, streams, manifesto, contraexemplo pré-correção e o mesmo caso aprovado após a correção.
- `__utilidades-back-office__/routing-lab/README.md`: registrar escopo do achado e comandos de campanha/replay, separando defeito contratual de efeito real inconclusivo e comportamento normal de pacotes no mesmo endereço.

Saídas versionadas: `.mentor-saidas/routing-lab/TASK-TEST-010/campaign-e3-node-identity/`, com manifesto e contraexemplo da execução vermelha e replay verde. A lista declarada em `plano.muda` também inclui este registro e as vistas Mentor geradas.

### Aceitação e verificação

1. O teste unitário retorna a rota textual legal e custo 11 para o caso discriminatório; deve falhar antes da alteração de A*.
2. A campanha gerada compara alcançabilidade com Dijkstra independente, valida endpoints/caminho, confirma o controle prefixado e preserva o resultado sob renomeação bijetiva; seed, caminho, redução e replay ficam registrados.
3. CLI E3 grava manifesto/fingerprint e mantém os formatos de replay E1/E2. O replay aplica o mesmo contraexemplo ao código corrigido e passa.
4. README e desfecho distinguem: defeito demonstrado no contrato de tipos; impacto em rotas reais inconclusivo; renomeação prefixada e agregação rua+número são controles normais, não defeitos.

TDD obrigatório: primeiro adicionar o teste discriminatório e executar `node mentor.mjs task gate TASK-TEST-010 testes --esperando-vermelho`; depois corrigir. Gates oficiais declarados pelo projeto: `npm run typecheck`, `npm run lint`, `npm run test` e `npm run build`, registrados por `node mentor.mjs task gate TASK-TEST-010 <gate>`. Não há validação manual de UI porque esta fatia não altera interface nem persistência.

### Decisões, reuso e limites

ADR-002 preserva direção e restrições; ADR-012 sustenta a fatia coesa. Reutilizar `NodeId`, `RoadGraph`, A*, a suíte existente, `shortestPath`, `isLegalGraphRoute`, fast-check, runner, logger e formato de manifesto de E1/E2. Sem dependências novas. A campanha opera apenas em grafos sintéticos offline, não inclui nome/CPF nem endereços de entregas e não tenta provar a qualidade da malha OSM. Uma tupla curta serializada adiciona alocação pequena; desempenho não é critério desta fatia. Esforço IA G deriva de oito fontes mantidas e validação cruzada; a frente F de baselines e desempenho fica pendente.

Portão 1: plano aprovado pelo mantenedor ao responder “prossiga” à proposta concreta de corrigir colisão de IDs numéricos/textuais e acrescentar regressão e campanha com Dijkstra, seed e replay.
<!-- mentor:plano:fim -->

## Decisoes tomadas
Plano aprovado no Portão 1: corrigir a codificação privada da chave de estado do A* e acrescentar a regressão/campanha E3 com oráculo independente. A implementação preserva custos, penalidades, restrições, ranking e agrupamento do domínio.

## O que nao foi feito, e por que
UI, captura de worker, benchmarks F, motores, ranking e comportamento de endereços ficam fora desta fatia porque não são necessários para provar a identidade tipada do estado.

## Testes de descoberta
A regressão TDD falhou antes da correção: A* retornou `null` para o grafo em que o Dijkstra independente encontra `start → "7" → goal`, custo 11. Na campanha controlada pré-correção, seed 750085 e caminho `0:0:0:0:0:0` reduziram o caso a ID 1 e pesos 1/1/1; a divergência se reproduziu, o controle com IDs prefixados passou e a rota ausente normal foi reconhecida. O manifesto classificou somente o contrato sintético como `defect-demonstrated`.

## Aprendizados
A chave composta antiga colapsava identidades que `Map<NodeId, ...>` mantém distintas. A tupla JSON conserva o tipo numérico/textual e reutiliza a forma do Dijkstra. A falha sintética do contrato está demonstrada; efeito em rotas reais permanece inconclusivo porque os IDs de map matching observados têm prefixo. Pacotes no mesmo endereço canônico rua+número continuam sendo um ponto normal; esta fatia não altera endereços nem sua exposição.

## Validação Manual · Dispensa Justificada pelo Mentor
O processo Mentor prevê dispensa justificada para tarefa sensível. Ela foi registrada em `validacao_motivo`: a regressão reproduz e corrige o defeito, e a prova algorítmica usa 100 casos, Dijkstra independente, controles, metamorfismo e replay fixo; não há UI, persistência ou dados reais nesta mudança. A dispensa não declara teste manual pelo usuário, nem ocorrência em rota real.

Para conferência manual opcional, na worktree `/tmp/eu-roteirizo-bg079-task-010`, pode-se repetir o replay:

```bash
npm run --silent lab:campaign -- --replay .mentor-saidas/routing-lab/TASK-TEST-010/campaign-e3-node-identity/before-fix/counterexample.json --runs 100 --output /tmp/task-test-010-human-validation
```

O resultado já foi verificado de forma automatizada: código 0, `overallClassification: "normal"`, `controls.replayApplied: true`, `controls.reproducedFailure: false`, `controls.oracleMismatch: false`; no caso de colisão, A* e Dijkstra são alcançáveis; no controle inalcançável, ambos retornam inalcançável. O replay usa somente nós sintéticos, sem endereços ou dados de destinatários.

## Desfecho e Validacao Real
O teste unitário passou depois da correção e retorna a rota textual esperada com distância 11. A campanha E3 passou em 100 casos com seed 750085. O replay pós-correção aplicou o mesmo seed e caminho do contraexemplo reduzido; o A* e o Dijkstra concordaram, o controle prefixado continuou alcançável e o caso realmente inalcançável permaneceu inalcançável. O manifesto pós-correção classifica o resultado como `normal`; isso confirma a correção sintética, sem provar ocorrência em rota real. O teste de escala existente observou 29,6 ms/run em grade sintética 50×50 (2.500 nós), uma amostra de smoke sem comparação controlada de desempenho.

Os gates oficiais mais recentes do Mentor foram aprovados: tipos (`npm run typecheck`), lint (`npm run lint`), testes (`npm run test`: 177 arquivos, 2.086 testes aprovados; rerun após a atualização do README e manifesto em 11/10/2026, log `docs-mentor/.evidencias/logs/TASK-TEST-010-testes-1791766120736.log`) e build (`npm run build`). A primeira tentativa final do gate de testes no sandbox não produziu log porque o ambiente bloqueou a criação de subprocessos; a execução autorizada seguinte passou usando o venv temporário `/tmp/roteirizo-ortools-task-010`, preparado com as dependências declaradas em `requirements-ortools.txt` e `ROUTING_LAB_PYTHON`. O smoke CLI E3 via `node --import tsx` emitiu eventos estruturados Pino em stderr e somente JSON em stdout. `node mentor.mjs verificar` aprovou os 37 patches locais reconhecidos.

O Mentor registrou dispensa justificada da validação manual algorítmica; nenhum resultado foi atribuído ao usuário. E1/E2 continuam cobertas pela suíte, sem reabertura de correções D já validadas. A autorização de fechamento foi dada e o processo formal de dispensa foi seguido; nenhum commit ou push foi executado ainda.

```json mentor:memoria
{
  "resultado": "E3 acrescentou campanha diferencial de identidade tipada e replay reproduzível; a correção da chave de estado do A* evita colisões entre IDs numéricos e textuais. Os gates automatizados passaram e a dispensa de validação manual foi registrada com justificativa no Mentor.",
  "aprendizados": [
    "Map preserva número e texto como IDs distintos, então a chave privada do estado precisa codificar tipo e estrutura sem ambiguidade.",
    "Dijkstra independente, controle prefixado, caso normalmente inalcançável e renomeação bijetiva distinguem regressão real de comportamento normal.",
    "A dispensa formal não equivale a declarar que o usuário executou um roteiro manual."
  ],
  "limites_conhecidos": [
    "A reprodução demonstra violação do contrato sintético NodeId number|string; o impacto em rota real permanece inconclusivo porque os IDs de map matching observados têm prefixo.",
    "A campanha não compara eficiência em baseline controlado; a avaliação integrada F permanece pendente.",
    "Pacotes no mesmo endereço canônico rua+número podem agregar em um ponto normal, e a fatia não altera nem oculta endereço/número sem identificação pessoal."
  ]
}
```
