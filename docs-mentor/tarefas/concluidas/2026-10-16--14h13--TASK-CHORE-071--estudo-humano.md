# TASK-CHORE-071 · Mentor: restrições sem reconfirmação falsa (task iniciar não semeia restrições antigas como reconfirmadas, TASK-CHORE-064) e restrição resolvida por ADR deixa de contar para a regra M3

## Plano (Portão 1)

**Origem.** Fatia 4 do épico TASK-CHORE-067; absorve a TASK-CHORE-064. Aprovado pelo operador em 16/10/26 ("sim").

**Problemas, com evidência.**
1. O `task iniciar` copia para o plano todas as restrições antigas marcadas `reconfirmada: true` (`cmd-tarefa.ts:515`). O próprio início desta tarefa copiou 55. Na terceira contagem, o `finalizar` exige ADR; foi o que barrou a BG-082.
2. Na terceira reconfirmação, o `finalizar` só aceita ADR listada em `tarefa.adrs`, e o `doctor` avisa mesmo com a ADR existindo. A ADR-013 descreve a regra de rede com outras palavras e não "cita" as restrições.
3. Ao fechar a CHORE-070, o `finalizar` saiu com código 1: o lembrete da revisão geral era calculado depois de o worktree ser apagado.

**O que muda.**
- `restricoes.ts`: `adrQueResolve`, que procura na pasta de ADRs uma que cite a restrição, usado no fechamento; `lembreteDeRestricoes`, para o `iniciar`.
- `cmd-tarefa.ts`: o `iniciar` não semeia e imprime o lembrete; o `finalizar` calcula o lembrete antes de integrar.
- `cmd-doctor.ts`: não avisa restrição resolvida por ADR.
- `ADR-013.md`: seção "Restrições consolidadas" com as duas redações.

**Critérios.** C071-1 a C071-3; o `doctor` sem os avisos de rede; o fechamento desta tarefa termina com código 0.

## Decisoes tomadas
- O plano nasce com `restricoes_reavaliadas` vazio. O `iniciar` imprime quantas restrições existem e quais estão a uma reconfirmação de exigir ADR sem ter uma.
- Qualquer ADR da pasta que cite a restrição a resolve, para o `finalizar` (regra M3) e para o `doctor`. A citação usa a mesma comparação de antes (`textoCitaRestricao`); por isso a ADR-013 ganhou a seção "Restrições consolidadas", com o texto exato das duas redações.
- O lembrete da revisão geral é calculado logo depois de fechar e mostrado no fim; integrar apaga o worktree, e a leitura do projeto a partir dele falhava.

## O que nao foi feito, e por que
O histórico de reconfirmações infladas das tarefas concluídas ficou como está: é registro. As três restrições que seguem no `doctor` são reconfirmações reais ainda sem ADR.

## Testes de descoberta
No projeto real, o aviso da restrição que cita a ADR-012 pelo número também sumiu: a ADR-012 existe e a resolve. O `doctor` passou de 6 para 3 avisos.

## Aprendizados
Contagem que começa inflada pelo próprio modelo vira burocracia falsa: o `iniciar` não deve decidir pela tarefa o que ela reavalia.

## Roteiro Sugerido de Validacao Manual (Usuario)
Não se aplica (melhoria do mentor). O próximo `task iniciar` mostra o lembrete das restrições, e o plano nasce sem elas.

## Desfecho e Validacao Real
Semeadura retirada, ADR da pasta resolvendo restrições e lembrete do `finalizar` calculado antes de integrar. Testes do mentor C071-1 a C071-3 aprovados. O fechamento desta tarefa confere se o `finalizar` agora termina com código 0. Portão 2 autorizado pelo operador em 16/10/26 ("sim").
