# TASK-CHORE-059 · Adicionar habilidades de roteirizacao geoespacial e avaliacao com gatilhos de revisao

<!-- mentor:plano:inicio -->
## Plano técnico do Portão 1 — aguardando aprovação

### Problema e resultado esperado

Em 08/10/26, task revisar TASK-BG-068 mostrou habilidade undefined porque leu h.nome em um item string, apesar do contrato esperar objetos { nome, motivo, origem }. A forma inválida também não era diagnosticada pelo verificar. A fatia deve manter objetos como forma canônica em tarefas ativas, mostrar strings antigas pelo próprio valor durante a revisão, e preservar tarefas concluídas sem migração. Ela também entrega as habilidades de roteirização geoespacial e avaliação de algoritmos de rota previstas no épico, acionadas apenas quando arquivos de domínio pertinentes forem alterados.

### Decisões técnicas propostas

- Criar uma validação compartilhada em cmd-plano.ts que produza erro específico com seção e índice para strings e nomes vazios; usá-la no verificar, em planos registrados e no finalizar.
- No cmd-tarefa.ts remover a checagem genérica duplicada, preservando a exigência de que plano v2 declare ao menos uma habilidade.
- Não alterar a exclusão existente de tarefas concluídas/canceladas em cmd-verificar.ts e não migrar tarefas históricas.
- Em cmd-revisar.ts ler string pelo próprio conteúdo e objeto pelo campo nome, com guarda para forma inesperada; isto é compatibilidade de leitura, não aceitação no contrato.
- Criar duas skills distintas: roteirizacao-geoespacial orienta geometria/grafos/rota; avaliacao-algoritmos-de-rota orienta baselines, métricas, correção, qualidade e custo. Referenciar ADRs, processos e skills existentes sem duplicá-los.
- Adicionar sinais de revisão para módulos e testes de src/utils/routing/, serviços que atuam diretamente sobre o grafo/rota e testes correspondentes. Uma tela de rota sem cálculo não deve ativar essas skills.
- Não adicionar Ajv, Zod nem outra dependência. O helper local é suficiente para a forma específica, e bibliotecas gerais não implementam a política de estado ou leitura legada.
- Adiar o Problema 2, aviso de revisão ausente depois de task gates, conforme pedido do mantenedor.

### Mudanças por arquivo

Fontes mantidas manualmente (oito):

1. .mentor/skills/roteirizacao-geoespacial/SKILL.md — instruções de domínio, gatilho, limites e relação com geometria, grafo, âncoras e distâncias.
2. .mentor/skills/avaliacao-algoritmos-de-rota/SKILL.md — método de comparar objetivo, baseline, instâncias, correção, qualidade, custo e casos de borda.
3. .mentor/scripts/revisao-incremental.ts — registrar os gatilhos precisos e sua descrição.
4. .mentor/scripts/cmd-plano.ts — validar itens canônicos, apontar índice e impedir que referências leiam campos de item malformado.
5. .mentor/scripts/cmd-tarefa.ts — remover mensagem genérica duplicada mantendo outros requisitos de v2.
6. .mentor/scripts/cmd-revisar.ts — ler itens string legados sem undefined.
7. docs-mentor/melhorias-do-pacote.test.ts — testes C059-1 a C059-5.
8. docs-mentor/melhorias-do-pacote.md — registrar o caso real e o destino da correção no pacote.

Saídas geradas ou registradas (oito, visíveis no plano e fora da contagem de esforço):

9–12. Cópias das duas skills em .agents/skills/ e .claude/skills/.
13–14. Índices .agents/skills/.mentor-skills.json e .claude/skills/.mentor-skills.json.
15. .mentor/processos/revisao.md, tabela gerada dos gatilhos.
16. docs-mentor/patches-do-pacote.json, registro de divergências gerado pelo comando oficial.

### Critérios de aceite e provas

- C059-1: skills com descrição de ativação e fronteiras distintas; cópias/índices iguais às fontes. Prova no grupo TASK-CHORE-059 do teste de melhorias do pacote.
- C059-2: os sinais carregam skills adequadas em caminhos positivos e não as carregam em tela sem cálculo; tabela gerada contém os sinais. Prova com selecionarCarga e tabelaDasAreasDeRevisao.
- C059-3: objeto com nome não vazio passa; string em planejamento/execução aponta seção e índice em tarefa aberta e plano registrado; fechamento não duplica a mensagem. Prova com problemasDeFormaDoPlano e validarReferenciasDoContrato.
- C059-4: revisão mostra o nome de string antiga sem undefined, mas validação de plano ativo a recusa. Prova em cenários separados de selecionarCarga e validação.
- C059-5: verificar continua sem acusar as tarefas concluídas; registro do caso, teste, patch e cópias passam integridade. Prova de pacote, node mentor.mjs gerar e node mentor.mjs verificar.

A implementação seguirá TDD: regressões primeiro, observar vermelho e então corrigir. A melhoria é exclusiva do Mentor, então não exige gates do produto, validação manual, REV ou dependência nova. npm run test é o comando de testes declarado; qualquer teste focado será reportado como evidência parcial, não como aprovação da suíte inteira.

### Alternativas profissionais e estado da arte

Ajv (MIT) valida instâncias contra JSON Schema; Zod (MIT) oferece schemas runtime tipados e erros granulares. Ambos resolveriam a forma geral, mas não a decisão de não revalidar tarefas concluídas nem a leitura de strings legadas. Introduziriam dependência e schema adicional para um defeito localizado. O helper compartilhado segue o validador já existente no Mentor. Referências oficiais: https://ajv.js.org/guide/getting-started, https://github.com/ajv-validator/ajv/blob/master/LICENSE, https://zod.dev/basics, https://github.com/colinhacks/zod/blob/main/packages/zod/package.json.

As skills seguirão SKILL.md, formato já usado no projeto e descrito oficialmente como instruções reutilizáveis com descrição de ativação: https://developers.openai.com/plugins/concepts/skills. Não será instalado runtime ou plugin. Ajv/Zod não economizam semanas neste trabalho; a redação das skills e a lógica de compatibilidade continuariam necessárias.

### Impacto, risco e proporcionalidade

Impacto somente em .mentor/ e registros docs-mentor; produto e algoritmos de rota não mudam. Os principais riscos são duplicar diagnóstico no finalizar, aplicar nova validação ao histórico ou ativar skills em telas sem cálculo. Os critérios de aceite cobrem cada risco.

São oito fontes mantidas, esforço G para IA, e oito saídas geradas/registradas. Conforme ADR-012, a contagem é de fontes que exigem decisão humana; não se divide por volume total porque validação, leitor e seletor fazem parte de um contrato só e suas provas são dependentes.

### Habilidades e avaliação

Planejamento: planejamento. Execução: consistencia-do-projeto, revisao, test-design e spike-e-investigacao. Reutilizar as três últimas sem duplicar método de revisão, testes ou laboratório.

| Fase | Incerteza | Profundidade | Acoplamento | Validação | Nível/dimensão dominante | Perfil/effort |
|---|---:|---:|---:|---:|---|---|
| Planejamento | 2/4 | 2/4 | 2/4 | 2/4 | Moderada/ incerteza | geral/médio |
| Execução | 2/4 | 3/4 | 3/4 | 3/4 | Alta/acoplamento | geral de alta capacidade/alto |

A direção do épico se mantém. Esta fatia cria skills de domínio, seus gatilhos e fecha o caminho entre declaração e revisão. O aviso após task gates continua fora do escopo.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- Mantido o objeto `{ nome, motivo, origem }` como forma canônica. O validador aponta strings, valores não objeto, nome/motivo vazios e origem de tipo inválido com seção e índice.
- A mesma validação roda em planos inline e contratos referenciados; o verificador continua pulando tarefas concluídas/canceladas. Não foi feita migração dos 14 registros históricos.
- O leitor da revisão aceita string histórica pelo conteúdo e ignora valores inesperados sem formar habilidade `undefined`.
- Removida a checagem genérica duplicada do finalizador; a exigência de plano v2 conter ao menos uma habilidade permanece.
- As habilidades de geoespacial e avaliação de algoritmos têm gatilhos separados. Incluí `minHeap.test.ts` na avaliação e mantive telas sem cálculo fora do gatilho.
- O Problema 2 (aviso de revisão depois de `task gates`) segue adiado, conforme instrução do mantenedor.

## O que nao foi feito, e por que
O Problema 2 não foi implementado por estar fora desta fatia. Não alterei código do produto, não migrei tarefas concluídas e não rodei nem registrei gates do produto; a regra do núcleo isenta melhoria exclusiva do Mentor.

## Testes de descoberta
- Antes da implementação, os cinco contratos C059 falharam como esperado: skills/cópias ausentes, gatilho ausente, forma de habilidades sem diagnóstico, string exibida como `undefined` e registro de pacote ausente.
- Um caso adicional de `origem` numérica reproduziu erro de caminho durante a validação referenciada; a guarda agora deixa somente o diagnóstico de forma, sem tentar resolver referência inválida.
- A primeira execução verde detectou que `minHeap.test.ts` não carregava a habilidade de avaliação; o gatilho foi ampliado e coberto por C059-2.
- Uma asserção adicional de C059-2 falhou porque a descrição da tabela gerada omitia `minHeap`; atualizei o texto-fonte e gerei novamente a tabela oficial.

## Aprendizados
O seletor e a tabela gerada precisam manter o mesmo alcance: testes da estrutura de prioridade entram na habilidade e aparecem na descrição. A origem inválida também precisa parar antes da busca de skill local, para evitar erro de caminho e mensagem secundária sem utilidade.

## Roteiro Sugerido de Validacao Manual (Usuario)
Não se aplica: mudança exclusiva do Mentor, sem comportamento do produto ou interface para validação manual.

## Desfecho e Validacao Real
Implementação observada pelos testes: plano canônico passa; strings nas duas fases produzem diagnóstico com caminho/índice localmente e em contrato referenciado; origem de tipo inválido não causa exceção; strings históricas carregam pelo próprio nome; geoespacial e avaliação só carregam nos caminhos cobertos, incluindo testes de `aStar`/`minHeap`, e não em `RouteTable.tsx`. Tarefas concluídas permaneceram válidas no `node mentor.mjs verificar`; não foram alteradas.

- `npm run test:mentor -- -t TASK-CHORE-059`: 5 passaram, 36 ignorados pela seleção.
- `npm run test:mentor`: 41 passaram.
- `npm run typecheck:mentor`: passou.
- `npm run lint:mentor`: 0 erros; 9 avisos em arquivos não alterados (`cmd-campo.ts`, `cmd-doctor.ts`, `cmd-fila.ts`, `restricoes.ts`, `worktrees.ts`).
- `node mentor.mjs gerar`: cópias e índices sincronizados. `node mentor.mjs manifesto` gerou a tabela de revisão; o manifesto-base do pacote foi restaurado para manter as divergências locais rastreáveis.
- `node mentor.mjs verificar`: APROVADO, com 28 patches locais reconhecidos.
- `git diff --check`: passou.

Não há comportamento do produto para validação manual.

```json mentor:memoria
{
  "resultado": "A forma canônica das habilidades é validada antes do fechamento, strings históricas são exibidas pelo valor e as duas habilidades de rota são selecionadas e documentadas pelos gatilhos correspondentes.",
  "aprendizados": [
    "O seletor e a tabela gerada precisam refletir o mesmo conjunto de caminhos, incluindo testes de estrutura de prioridade.",
    "Uma origem de tipo inválido deve parar antes da resolução de arquivo local para evitar exceção e diagnóstico secundário."
  ],
  "limites_conhecidos": [
    "O Problema 2, aviso de revisão ausente após task gates, continua adiado.",
    "As 14 tarefas concluídas com strings permanecem sem migração; a leitura tolerante evita undefined."
  ]
}
```
