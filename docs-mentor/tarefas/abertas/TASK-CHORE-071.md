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
PREENCHER: o que foi decidido durante a execucao, e por que

## O que nao foi feito, e por que
PREENCHER: escopo recusado, adiado, ou impossivel agora

## Testes de descoberta
PREENCHER: bordas que so apareceram ao implementar e viraram teste. "Nenhuma" e' resposta

## Aprendizados
PREENCHER: o que a proxima tarefa deveria saber. "Nada" e resposta legitima

## Roteiro Sugerido de Validacao Manual (Usuario)
PREENCHER: o que ja esta pronto para testar e sugestoes de passos praticos para o operador verificar no app (orientativo/sem bloqueio em prototipo)

## Desfecho e Validacao Real
PREENCHER: resultado da validacao manual e comportamento real observado no app, armadilhas de ambiente/concorrencia/UX e conclusao dos gates
