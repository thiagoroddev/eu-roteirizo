# TASK-CHORE-062 · Patch registrar consolida entradas duplicadas do mesmo arquivo

## Plano aprovado (Portão 1, 09/10/26)

Pergunta do mantenedor: "path registrar já foi corrigido?". Resposta: não, só anotado na TASK-CHORE-061.
Proposta aprovada com "sim":

| Arquivo | Mudança |
|---|---|
| `.mentor/scripts/cmd-patches.ts` | `registrar` e `registrar-todos` passam a remover todas as entradas do arquivo e gravar uma, com a evidência das tarefas anteriores no histórico (`...; antes TASK-…`), no formato já usado na 061 |
| `docs-mentor/patches-do-pacote.json` | Consolida as três duplicatas atuais (`cmd-plano.ts`, `cmd-revisar.ts`, `revisao-incremental.ts`) preservando as evidências |
| `docs-mentor/melhorias-do-pacote.md` + `.test.ts` | Move a nota de "Anotadas" para "Corrigidas aqui", com teste de registrar sobre duas entradas |

Alternativa recusada: o `verificar` olhar só a última entrada de cada arquivo, porque esconde a duplicata
em vez de evitá-la.

**Proporcionalidade:** uma função em `cmd-patches.ts` e a consolidação dos dados existentes, do tamanho
do defeito. Melhoria exclusiva do Mentor: dispensa gates do produto, validação manual e REV.

## Decisoes tomadas

- `consolidarPatch` é função pura exportada: `registrarPatch` a usa e a consolidação das duplicatas
  existentes também, mantendo como entrada nova a que tem o digest atual do arquivo.
- A entrada consolidada fica na posição da primeira, para não reordenar o registro.
- Entrada antiga sem evidência entra no histórico pelo ID da tarefa (defeito achado na primeira
  consolidação: a TASK-CHORE-053 sumia do histórico de `cmd-revisar.ts`).

## O que nao foi feito, e por que

- O `verificar` não passou a acusar duplicata explicitamente: com o `registrar` consolidando, a duplicata
  não nasce mais, e C062-3 guarda a unicidade no registro do projeto.

## Testes de descoberta

- Entrada sem evidência própria (`evidencia_teste: null`) virou caso de C062-1 depois de sumir do
  histórico na consolidação.

## Aprendizados

- Conferir o histórico consolidado contra o registro original antes de gravar: a perda de uma entrada
  sem evidência passaria despercebida pelo `verificar`, que só confere digests.

## Roteiro Sugerido de Validacao Manual (Usuario)

Orientativo, sem bloqueio: na próxima tarefa que alterar um arquivo de `.mentor/` já registrado, rodar
`node mentor.mjs patch registrar <arquivo> --tarefa <ID>` e conferir em `docs-mentor/patches-do-pacote.json`
que há uma só entrada para ele, com `; antes …` citando a tarefa anterior.

## Desfecho e Validacao Real

- **Comportamento observado:** as três duplicatas viraram uma entrada cada, com `antes TASK-CHORE-044`,
  `antes TASK-CHORE-053` e `antes TASK-CHORE-050`; o registro de `cmd-patches.ts` pelo próprio comando
  corrigido gerou uma entrada única.
- **Armadilhas:** evidências antigas têm formato livre (com ou sem prefixo do arquivo de teste, com ou sem
  ID da tarefa); a função normaliza o prefixo e prefixa o ID quando falta.
- **Validação:** `npm run test:mentor` (C062-1 a C062-3 e a suíte do pacote), `npm run typecheck:mentor`
  e `node mentor.mjs verificar`. Gates do produto não se aplicam (núcleo §2/§7).
