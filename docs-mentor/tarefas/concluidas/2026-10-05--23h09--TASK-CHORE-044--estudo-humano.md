# TASK-CHORE-044 · Corrigir tres defeitos do CLI do mentor vistos na TASK-BG-052: contrato entre fatias undefined no iniciar, verificar aceitando estado_da_arte/custo_de_oportunidade em texto e task gate sem achar tarefa concluida

## Plano tecnico (Portao 1)

**Pedido:** "sim corrija agora com registros e uma task pra isso com planejamento." Os tres defeitos
apareceram na TASK-BG-052, em 05/10/26, e a regra do projeto e corrigir no `.mentor/` daqui e registrar em
`docs-mentor/melhorias-do-pacote.md`. Melhoria exclusiva do mentor (nucleo §2): sem validacao manual nem gates
do produto obrigatorios.

### Defeito 1 · `task iniciar` imprime "Contrato entre fatias definido: undefined"

- **Caso real:** `task iniciar TASK-BG-052` (fatia da BG-049), 05/10/26 21:30.
- **Causa:** `.mentor/scripts/cmd-tarefa.ts:335` le `contrato_entre_fatias.dados_compartilhados`, campo opcional
  que o esqueleto do epico (`cmd-fila.ts:321`) nem cria. Os campos de verdade sao `forma`, `tipo`, `onde_vive` e
  `fatia_que_cria` (`tipos.ts`, `ContratoEntreFatias`).
- **Correcao:** `descreverContrato(contrato)` exportada em `cmd-tarefa.ts` monta a linha com `forma` (cai para
  `dados_compartilhados` em epico antigo), `tipo` e `onde_vive`; sem nenhum deles, diz "(forma nao declarada)".

### Defeito 2 · `estado_da_arte`/`custo_de_oportunidade` em texto so sao barrados no fechamento

- **Caso real:** o plano da TASK-BG-052 gravou as duas secoes como texto corrido. O `verificar` passou no
  Portao 1; o `task finalizar` recusou em 05/10/26 22:15 com "secao incompleta no plano", sem dizer que campos
  esperava. Foi preciso ler `cmd-tarefa.ts:1228-1276` para descobrir o formato.
- **Causa:** a regra de forma vive inline so no `finalizar`; o `verificar` nao olha o plano.
- **Correcao:** `problemasDeFormaDoPlano(plano, ehGrande)` em `.mentor/scripts/cmd-plano.ts`, usada pelo
  `finalizar` (mesmas exigencias de hoje, mensagens melhores) e pelo `verificar` (so para tarefa nao
  concluida, so forma de secao presente: ausencia em G/XG continua cobrada so no fechamento). A mensagem
  nomeia os campos que faltam e, quando a secao e texto, diz que ela precisa ser objeto e lista os campos.

### Defeito 3 · `task gate`/`task gates` nao acham tarefa concluida

- **Caso real:** depois do `finalizar` da TASK-BG-052, o fluxo de varias IAs (AGENTS.md, passo 4) manda integrar
  a `main` no worktree e rodar os gates de novo. `task gates TASK-BG-052` respondeu "Tarefa TASK-BG-052 nao
  encontrada", e os gates pos-merge rodaram por `npm run` direto, sem evidencia gravada.
- **Causa:** `.mentor/scripts/executor-gates.ts` (`atualizarTarefaAtomicamente` e o cache do gate) procura
  `concluidas/<ID>.json`, mas o `finalizar` grava `concluidas/<data>--<hora>--<ID>.json`. O `localizar` do
  `cmd-tarefa.ts` ja varre por ID; o executor nao.
- **Correcao:** `localizarArquivoDaTarefa(id, dirs?)` exportada em `executor-gates.ts`: `abertas/<ID>.json`, senao
  o arquivo de `concluidas/` que se chama `<ID>.json` ou termina em `--<ID>.json`. Os dois pontos passam a usa-la.

### Arquivos

- `.mentor/scripts/cmd-tarefa.ts` - `descreverContrato` no iniciar; `problemasDeFormaDoPlano` no finalizar
- `.mentor/scripts/cmd-plano.ts` - novo export `problemasDeFormaDoPlano`
- `.mentor/scripts/cmd-verificar.ts` - achado de forma do plano em tarefa nao concluida
- `.mentor/scripts/executor-gates.ts` - `localizarArquivoDaTarefa`
- `docs-mentor/melhorias-do-pacote.test.ts` - testes C044-1, C044-2 (dois) e C044-3; teste de integridade passa a
  aceitar os patches registrados
- `docs-mentor/melhorias-do-pacote.md` - entrada em "Corrigidas aqui"
- `docs-mentor/patches-do-pacote.json` - `node mentor.mjs patch registrar ... --tarefa TASK-CHORE-044`

### Criterios de aceite

1. `task iniciar` de fatia mostra a forma do contrato, nunca `undefined` (C044-1).
2. Secao em texto ou com campo faltando e recusada com os campos nomeados; objeto completo passa; ausencia so e
   cobrada em G/XG (C044-2).
3. `verificar` acusa tarefa aberta com secao fora do formato (regra coberta por C044-2; ligacao conferida rodando o
   `verificar` no worktree).
4. `task gate`/`task gates` acham tarefa concluida com prefixo de data (C044-3).
5. Patches registrados e `verificar` APROVADO (teste de integridade).

### Alternativas consideradas

- **Validacao por esquema (ajv/zod):** resolveria o defeito 2 de forma geral, mas o pacote nao valida plano por
  esquema em ponto nenhum; seria mudanca de arquitetura do mentor. Fica como sugestao ao pacote.
- **Esperar a versao do mentor-agent:** contraria a regra local (TASK-CHORE-025) e deixa o fluxo sem evidencia
  pos-merge ate la.

**Proporcionalidade:** pediram tres correcoes com registro; proponho tres correcoes pontuais, uma funcao
compartilhada para finalizar e verificar nao divergirem, e um teste por defeito.

**Riscos:** o `verificar` passa a reprovar plano aberto que hoje passa (nenhuma tarefa aberta tem essas secoes,
conferido em 05/10/26); gravar evidencia em tarefa concluida ja tem precedente em `task anexar`.

**§6 (o que se reporta sempre):** nada encontrado nas cinco categorias.

## Decisoes tomadas
- **`verificar` cobra so a forma de secao presente**, nunca a ausencia em G/XG: tarefa na reserva ou em
  planejamento pode nao ter as secoes ainda, e o fechamento continua cobrando.
- **Familia `marcador`** para o achado do `verificar`: e plano mal preenchido, como o marcador de esqueleto, e a frase
  "Cinco familias" do APROVADO continua valendo.
- **`implementacoes_consolidadas` continua exigindo lista**, e os outros campos texto, como antes: a regra unica
  nao afrouxa o que o `finalizar` ja cobrava. Mudaram so as mensagens.
- **`descreverContrato` cai para `dados_compartilhados`** quando `forma` falta, para epico antigo nao perder a linha.
- **Teste de integridade** "nenhum patch local nem divergencia" virou "nenhum patch local fora do registro": com
  patch registrado a saida do `patch listar` muda, e o que precisa falhar e arquivo divergente sem registro.

## O que nao foi feito, e por que
- **Validacao do plano por esquema** (ajv/zod sobre `esquemas/tarefa.json`): pegaria esta classe de defeito em
  todas as secoes, mas e mudanca de arquitetura do pacote. Ficou como sugestao no registro de "Corrigidas aqui".
- **Teste automatizado do `verificar` ponta a ponta**: exigiria montar um projeto temporario inteiro. A regra
  esta coberta por C044-2, e a ligacao foi conferida rodando o comando (abaixo).

## Testes de descoberta
Conferencias reais no worktree, desfeitas em seguida:
- `task gate TASK-BG-052 lint` sobre a tarefa concluida: APROVADO em 20,2 s, com a evidencia gravada em
  `concluidas/2026-10-05--22h16--TASK-BG-052.json`. Arquivo restaurado com `git checkout` (nao e escopo desta tarefa).
- `verificar` com `plano.estado_da_arte` desta tarefa trocado por texto: saiu
  `[marcador] TASK-CHORE-044: secao "estado_da_arte" precisa ser um objeto com implementacoes_consolidadas,
  motivo_descarte, o_que_resta_construir, nao texto corrido`. Plano restaurado do backup.
- `descreverContrato` sobre o contrato real da BG-049: mostra a forma (`normalizeAddressImport(rows, ...)`), nao
  `undefined`.
- Borda coberta em C044-3: `TASK-BG-0520` nao casa com `TASK-BG-052`, porque o nome precisa terminar em `--<ID>.json`.

## Aprendizados
- O `finalizar` grava a tarefa concluida com prefixo de data e hora no nome. Codigo que monta o caminho por
  `concluidas/<ID>.json` nunca acha nada: procurar sempre por ID (`localizar` em `cmd-tarefa.ts`) ou por
  `localizarArquivoDaTarefa`.
- Regra de forma que vive so no fechamento vira surpresa no fim da tarefa. Quando o Portao 1 nao checa, o defeito
  atravessa a execucao inteira.

## Roteiro Sugerido de Validacao Manual (Usuario)
Nada no app muda: a correcao e so do CLI do mentor. Na proxima fatia da BG-049 (F2a, TASK-BG-053) da para
observar no uso natural:
1. `node mentor.mjs task iniciar TASK-BG-053` deve mostrar a forma do contrato, e nao `undefined`.
2. Depois do `finalizar` e do merge da `main` no worktree, `node mentor.mjs task gates TASK-BG-053` deve rodar os
   gates e gravar a evidencia na tarefa concluida.

## Desfecho e Validacao Real
- **Comportamento observado:** as tres correcoes funcionam no projeto real (ver Testes de descoberta). Os testes
  C044-1, C044-2 e C044-3 passam, e o teste de integridade passa com os quatro patches registrados em
  `docs-mentor/patches-do-pacote.json`.
- **Armadilhas:** o `task gate` em tarefa concluida regenera `backlog.md`/`reserva.md` e escreve no JSON da
  concluida; numa conferencia de teste, restaurar o arquivo.
- **Gates:** melhoria exclusiva do mentor (nucleo §2), sem gates do produto obrigatorios. Mesmo assim rodei
  `typecheck:mentor` (verde) e os gates declarados, porque o arquivo de teste entra na suite do projeto.
- **Conclusao:** defeitos corrigidos aqui e registrados em "Corrigidas aqui", prontos para levar ao mentor-agent.
