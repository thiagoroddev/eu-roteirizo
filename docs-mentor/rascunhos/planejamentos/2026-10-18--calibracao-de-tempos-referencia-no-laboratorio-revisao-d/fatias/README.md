# Fatias e estado atual — Calibração temporal no Laboratório

Plano geral: PLAN-2026-10-18--calib-cinematica-d. RF-73, TASK-RF-102/A e TASK-RF-103/B foram concluídas e validadas. TASK-RF-104/C foi implementada e validada pelo usuário; os gates estão aprovados, mas o fechamento Mentor ainda está pendente. A fatia D é o cálculo cinemático comparável solicitado como objetivo principal.

| Ordem | Fatia | Resultado | Dependência técnica |
|---|---|---|---|
| A | Régua de distância no criador de romaneios | Distância do cursor e distinção da distância viária | Nenhuma · TASK-RF-102 concluída |
| B | Registro de tempos observados por percurso | Duração separada da previsão e ligada à geometria dirigida | TASK-RF-103 concluída |
| C | Comparação e relatório de calibração | Erro por trecho, cobertura e métricas descritivas fora do ranking | TASK-RF-104 implementada e validada; fechamento pendente |
| D | Cálculo cinemático de referência no inspetor | Tempo de movimento com aceleração/frenagem, penalidades do motor e velocidades constantes equivalentes; registro manual só no modal | Depende da integração de C, pois altera o mesmo inspetor |

A fatia D está detalhada em d-modelo-cinematico.md e d-modelo-cinematico.contrato.json. O usuário autorizou atualizar este plano e prosseguir em 18/10/26. A execução precisa ocorrer em tarefa e ramo próprios após o fechamento de C, conforme o processo de uma tarefa por worktree.
