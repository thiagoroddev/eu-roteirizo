# TASK-CHORE-061 · Trocar aviso de auditoria em lote pela revisao geral do codigo atual

## Plano aprovado (Portão 1, 09/10/26)

Pedido do mantenedor: "Removar o processo de autitoria que pertuba avisando que falta x tarefas pra
revisar os diffs em lotes (inviavel), agora vai continar avisando mas pra fazer a auditoria geral, que é
desse tipo ai, do codigo atual."

Origem: proposta de auditoria do estado atual da `main` (ondas A, B e C), reduzida pelo mantenedor ao
essencial: sai o aviso de cadência do lote legado, entra o lembrete da revisão geral do código atual.

Diagnóstico confirmado no código antes do plano:

- `.mentor/scripts/cmd-auditar.ts` instruía o auditor legado a não ler o resto do repositório; ele só
  recebia registros e diffs das tarefas.
- Com `revisao_incremental_ativa: false`, `.mentor/scripts/cmd-doctor.ts` e o `finalizar` voltavam à
  cadência por tarefas e recomendavam `auditar preparar --lote-legado`.
- Já existia a "Revisão geral do projeto" em `.mentor/processos/revisao.md`, com lembrete no doctor,
  mas ele nunca disparava: o perfil enxuto o desligava e `revisao_geral.ultima_na_tarefa` valia
  `"REV-001"`, então `concluidas - "REV-001"` dava `NaN`.
- `REV-NNN` já nomeava a revisão incremental; a revisão geral passa a usar `RG-NNN`.

Ajustes acordados:

1. O "desde quando" é gerado: o doctor lê o `RG-NNN.md` mais recente em
   `docs-mentor/arquitetura/revisoes-gerais/` e conta as tarefas concluídas depois do SHA examinado.
2. Protótipo pessoal recebe o lembrete, sem bloqueio.
3. Ondas de ferramenta (captura de SHA e inventário por comando), reconciliação de requisitos e reuso
   de evidências ficam para depois.

| Arquivo | Mudança |
|---|---|
| `.mentor/scripts/revisao-geral.ts` (novo) | Fonte única do lembrete: lê o último RG, conta tarefas concluídas fora da árvore do SHA (`git ls-tree`), recua para a data do registro e depois para `revisao_geral.ultima_em`; perfil enxuto nunca bloqueia |
| `.mentor/scripts/cmd-doctor.ts` | Remove a cadência do lote legado e o `--lote-legado`; lembrete da revisão geral com o módulo novo; mantém achados antigos sem destino |
| `.mentor/scripts/cmd-tarefa.ts` | `finalizar` troca "Cadência de auditoria legada atingida" pelo lembrete da revisão geral |
| `.mentor/scripts/vistas.ts` | `tarefas_desde_revisao_geral` usa o módulo (fim do `NaN`); `proxima_em_tarefa` vira `null` |
| `.mentor/scripts/cmd-auditar.ts` | Remove `estadoDaCadencia`/`maioresArquivos` e a menção à cadência no `relatar`; `preparar --lote-legado` e registros AUD/REV continuam legíveis |
| `.mentor/scripts/cmd-fila.ts` | Origem `RG-NNN` e `RG-NNN-Axx` resolve pelo relatório registrado |
| `.mentor/scripts/cli.ts` | Ajuda do `--lote-legado`: sob pedido, sem lembrete |
| `.mentor/processos/revisao-geral.md` (novo) e `.mentor/processos/revisao.md` | Procedimento da revisão geral do código atual; `revisao.md` fica com ponteiro |
| `.mentor/skills/revisao/SKILL.md` (+ cópias geradas) | Separa revisão geral de revisão de mudança |
| `docs-mentor/melhorias-do-pacote.md`, `.test.ts`, `patches-do-pacote.json` | Registro, testes C061 e patches locais |

**Proporcionalidade:** pediram trocar um aviso inviável por um lembrete da auditoria geral do código
atual; proponho um módulo de cálculo, ajustes em quatro comandos e um processo, sem comando, serviço ou
dependência novos. Melhoria exclusiva do Mentor: dispensa gates do produto, validação manual e REV
(núcleo §2/§7); valida com os testes do pacote.

## Decisoes tomadas

- **Contagem pelo SHA, não pela data.** Pela data, uma tarefa fechada no mesmo dia da RG ficaria de fora
  (C061-1). A data é só recuo para clone raso ou SHA ausente.
- **Módulo próprio** `revisao-geral.ts`, em vez de manter o cálculo em `cmd-auditar.ts` (lote legado).
- **Processo em arquivo próprio:** com o procedimento, `processos/revisao.md` chegava a 11.203
  caracteres (teto 8.600).
- **`revisao_geral.ultima_na_tarefa` deixou de ser lido**, sem migrar o contexto.
- **Entradas duplicadas no registro de patches** de `scripts/cmd-tarefa.ts` e `processos/revisao.md`
  foram consolidadas na entrada desta tarefa; a causa (`patch registrar` só atualiza a primeira entrada)
  foi anotada para o pacote.

## O que nao foi feito, e por que

- Comandos para capturar o SHA, gerar inventário e registrar a RG: o procedimento manual basta até o uso
  mostrar a necessidade.
- Reconciliação requisito↔código (RF-36 `implementado` no cadastro e 🔭 em
  `docs/requisitos/funcionais.md`; ADRs divididas entre `docs/` e `docs-mentor/`): achado para a primeira RG.
- Reuso de evidências entre revisões; correção do `patch registrar` (anotada).

## Testes de descoberta

- C061-1: borda do mesmo dia da RG.
- C061-2: valor textual real do contexto (`"REV-001"`) não pode calar o lembrete por `NaN`.

## Aprendizados

- O `doctor` deixou de calcular o diff de cada tarefa concluída e roda em ~0,4 s.
- Depois de `patch registrar`, conferir com `node mentor.mjs verificar`.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. `node mentor.mjs doctor`: sem "lote-legado"; com "revisao geral atrasada: 164 tarefa(s)…".
2. Na primeira revisão geral, conferir SHA fixo, worktree destacado e `RG-001.md` com `sha:`; o doctor
   deve zerar a contagem.
3. Ao fechar a próxima tarefa, o `finalizar` mostra o lembrete da revisão geral.

## Desfecho e Validacao Real

- **Comportamento observado:** no worktree, o `doctor` mostra o lembrete da revisão geral (164 tarefas,
  todas posteriores a 22/06/26) e não menciona o lote legado; `tarefas_desde_revisao_geral` passou de
  `null` para 164 e `proxima_em_tarefa` para `null`.
- **Armadilhas:** teto de tamanho dos processos; registro de patches com entradas duplicadas; testes do
  módulo usam repositório git temporário com `MENTOR_RAIZ`.
- **Testes antigos ajustados:** C056-3 e C059-5 exigiam que o registro de patches atribuísse
  `skills/revisao/SKILL.md` e `processos/revisao.md` às próprias tarefas; como o registro guarda uma
  entrada por arquivo e a última tarefa a assume, passaram a aceitar a entrada posterior que carrega a
  evidência delas (`antes TASK-CHORE-056 C056-2`, `antes TASK-CHORE-059 C059-1..C059-5`).
- **Validação:** `npm run test:mentor`, `npm run typecheck:mentor`, `npm run lint:mentor` (sem aviso novo
  nos arquivos tocados), `node mentor.mjs gerar` e `node mentor.mjs verificar`. Gates do produto não se
  aplicam (núcleo §2/§7).
