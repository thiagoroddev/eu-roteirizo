# TASK-BG-063 · Laboratorio: penalidades do Valhalla mostradas so com o que entra na conta

## Escopo anotado antes do plano

Item 11 da TASK-BG-039, separado pelo mantenedor em 08/10/26. O plano tecnico vem quando a tarefa for puxada.

Medido no Valhalla local em 05/10/26: `traffic_signal_penalty` e `crossing_penalty` nao mudam tempo nem custo
(o Valhalla ignora as opcoes); `maneuver_penalty` muda so o custo (a escolha do caminho), nao o tempo. A janela
de ajustes, o selo do card (em 08/10/26 ainda "semaforo 15s" em `browser/components/ComparisonTable.tsx`) e o
dossie dizem que somam tempo. Mostrar so o que entra na conta: conversoes contadas pelas manobras do `/route`,
com o custo de manobra rotulado como "escolha do caminho, fora do tempo", e tirar (ou marcar "sem efeito")
semaforo e travessia. Travessias a pe contadas pelo desenho da calcada (TASK-BG-041).

Relacionado: o A\* por tempo (TASK-RF-091) ja conta semaforos e conversoes que entram de fato no tempo.
