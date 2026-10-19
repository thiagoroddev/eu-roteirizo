# TASK-BG-095 · Mentor: finalizar mede a tarefa desde o commit_base depois de trazer a main e conta codigo de outras tarefas


## Plano (Portão 1, integral)

**Pedido original:** corrigir apenas aqui

**Problema canônico:** diff de ramo contra o merge-base (three-dot diff, git diff main...HEAD)

### O que muda

- `.mentor/scripts/cobertura-incremental.ts` - recebe baseDoEscopoDaTarefa (movida do cmd-tarefa, sem mudar o corpo) para o cmd-revisar usar sem import circular
- `.mentor/scripts/cmd-tarefa.ts` - reexporta baseDoEscopoDaTarefa; no finalizar, a decisao de melhoria do Mentor, a politica da tarefa e a cobertura da revisao incremental medem desde essa base (linhas 1296, 1306 e 1780 hoje usam commit_base)
- `.mentor/scripts/cmd-revisar.ts` - montarPacote e estadoDaRevisao recortam o escopo desde a mesma base, com o ramo principal do contexto
- `docs-mentor/melhorias-do-pacote.test.ts` - teste com repositorio git temporario: tarefa que so mexe em .mentor/, main avanca com codigo de outra tarefa e entra no ramo; a base da tarefa e o merge-base e o escopo nao contem o codigo da outra
- `docs-mentor/melhorias-do-pacote.md` - entrada em Corrigidas aqui (aplicada aqui sobre a v0.17.0) e a anotacao de 18/10/26 16:45 marcada como resolvida
- `docs-mentor/patches-do-pacote.json` - patch registrar dos tres scripts

### Critérios de aceite

- Depois de trazer a main, a tarefa so de .mentor/ continua melhoria do Mentor e a revisao de task nao ve o codigo da outra tarefa — teste: docs-mentor/melhorias-do-pacote.test.ts > TASK-BG-095 C095-1
- Sem merge da main, ou na pasta principal, a base continua o commit_base — teste: docs-mentor/melhorias-do-pacote.test.ts > TASK-BG-095 C095-2
- patch listar reconhece os tres scripts com teste e verificar aprova — teste: docs-mentor/melhorias-do-pacote.test.ts > integridade do mentor-agent no projeto piloto

### Discordância

- O que faria diferente: Nada a objetar
- O que preocupa: A correcao fica so no piloto ate o proximo lote ao pacote (decisao do mantenedor: lote so com correcoes grandes)
- O que existe pronto: baseDoEscopoDaTarefa, que ja existe desde a TASK-RF-091 e so e usada no escopo do plano.muda

**Impacto:** so o Mentor: finalizar e task revisar

### Riscos

- Revisao de task registrada antes da correcao fica vencida (digest de outro escopo): quem estiver com tarefa aberta registra de novo

**Dependências novas:** nenhuma.

**Proporcionalidade:** Pediram corrigir aqui; proponho reaproveitar a funcao que ja calcula a base certa nos cinco pontos que nao a usam, mais um teste. Nenhum artefato novo alem do teste.

## Decisoes tomadas
- A funcao que ja calculava a base certa (`baseDoEscopoDaTarefa`, TASK-RF-091) foi reaproveitada nos cinco pontos, e nao reescrita. Ela foi para o `cobertura-incremental.ts` porque o `cmd-revisar.ts` nao pode importar o `cmd-tarefa.ts` (o `cmd-tarefa` ja importa o `cmd-revisar`); o `cmd-tarefa.ts` a reexporta, e os imports antigos continuam valendo.
- No teste, o estado da revisao e provado com uma revisao registrada sobre o escopo da tarefa, que tem de ficar `atual`. A primeira versao esperava `sem-codigo`, o que estava errado: arquivo novo em `.mentor/scripts/` entra na revisao de task neste projeto.

## O que nao foi feito, e por que
- Nada foi levado ao pacote: as correcoes ficam aqui e vao ao pacote so em lote, quando houver correcoes grandes; a atualizacao de la para ca tambem (decisao do mantenedor, 18/10/26).
- Pre-push e `.gitignore` ficaram como estao. O usuario confirmou que o unico nome de pessoa nos dados e o dele, entao saidas de experimento podem ir ao git.

## Testes de descoberta
- C095-1 e C095-2 (`docs-mentor/melhorias-do-pacote.test.ts`). Sem a correcao, o C095-1 falha com a revisao `vencida`.

## Aprendizados
- Teste de revisao de task precisa considerar o que entra no escopo do projeto: aqui, `.mentor/scripts/` conta como codigo.

## Roteiro Sugerido de Validacao Manual (Usuario)
Melhoria do proprio Mentor: sem validacao manual. Pelo uso: na proxima tarefa so do mentor que trouxer a `main` no fechamento, o `finalizar` nao deve pedir validacao manual nem o gate de testes do produto.

## Desfecho e Validacao Real
- **Comportamento observado:** com git temporario, depois de trazer a `main`, a tarefa so de `.mentor/` continua sendo melhoria do Mentor, e o escopo da revisao de task tem so o arquivo dela, sem o codigo da outra tarefa. Sem a correcao (scripts revertidos com `git stash`), o C095-1 falha com `vencida`; com a correcao, passa.
- **Gates:** vermelho registrado antes da implementacao (`task gate --esperando-vermelho`; 2 falhas: C095-1 e o `verificar`, pela narrativa por preencher). `eslint` e `prettier --check` limpos no arquivo de testes, que o lint do CI cobre.
- **Varredura do secao 6:** nada encontrado.
- **Resultado:** gate de testes APROVADO depois da correção (`npm run test`, saída 0, 41,4 s; 2226 testes), com C095-1 e C095-2 verdes; `patch listar` reconhece os três scripts com o teste.
- **Tipos:** `npm run typecheck` com saída 0 e `tsc --strict` sobre os três scripts sem erro. Revisão de task registrada sem achados.
