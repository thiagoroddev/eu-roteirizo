# TASK-BG-065 · Laboratorio: numeracao unica de parada no dossie inteiro (explicabilidade e relacao de trechos viarios)

## Escopo anotado antes do plano

O "item 2 completo" separado da TASK-BG-061 em 08/10/26. Era o item 5 da TASK-BG-039 ("usar uma
numeracao so"), descartado la por se achar que a explicabilidade e os trechos viarios estavam fora do
dossie. Como as Secoes 5 e 6 do dossie sao, sim, parte do dossie, a numeracao unica volta a ser para
fazer -- numa tarefa propria. O plano tecnico vem quando a tarefa for puxada.

Objetivo: o dossie inteiro passa a identificar paradas por `Parada #<posicao na rota>` -- a mesma
numeracao da Secao 4 (Sequencia Completa de Paradas, ja corrigida na TASK-BG-061) e do card
`RouteDetailsList` -- no lugar dos ids internos (`stop_g9`, `stop_addr:...`, `del_addr:...`).

Alvos (dossie gerado em `core/exportReport.ts`):

1. **Explicabilidade (Secao 5, `generateStepTraceReport`, ~`core/exportReport.ts:421`).** Hoje o
   cabecalho do passo usa `trace.fromDeliveryId` / `trace.chosenDeliveryId` crus; a tabela de
   candidatos usa `c.pointId ?? c.deliveryId`; e a `rationale` em prosa ("Partindo de stop_addr:...
   Seguiu para Parada stop_addr:...") traz os ids embutidos. A prosa e cozida no motor
   (`core/trace.ts:104-110, 252, 346, 405`); o `CandidateEvaluation` (`core/trace.ts:16`) nao carrega
   posicao na rota.
2. **Relacao de Trechos Viarios (Secao 6, `core/exportReport.ts:811`).** Colunas De/Para usam
   `leg.fromDeliveryId` / `toDeliveryId` (nivel de ENTREGA, mais fino que a parada). Trocar direto por
   `Parada #N` colapsaria trechos internos do mesmo grupo no mesmo numero e perderia o detalhe
   endereco->endereco. O certo e **anotar** (`Parada #N · <endereco legivel>`), nao substituir.

Investigacao ja feita (TASK-BG-061, 08/10/26):

- A camada do relatorio (`generateFullLabReport`) tem o `routeSequence` + `stops` da receita em foco,
  entao da para montar ali um mapa `id -> "Parada #N"` (cada stopId e cada deliveryId/pointId membro
  -> a posicao da parada na rota) e passar aos geradores -- sem tocar o motor.
- Decisao de approach a reavaliar no Portao 1: fazer a troca na prosa da `rationale` por
  substituicao de token no relatorio (contido, sem tocar `core/trace.ts`; blindar colisao
  `stop_g1`/`stop_g11` ordenando por tamanho) **vs** reescrever a prosa dentro do motor (mais limpo
  na arquitetura, porem puxa `core/trace.ts` + testes do motor). A TASK-BG-061 recomendou a via do
  relatorio por proporcionalidade; confirmar ao planejar.
- A numeracao de referencia e `idx + 1` por posicao, igual ao card (`browser/components/RouteDetailsList.tsx:134`)
  e a Secao 4.
