# TASK-BG-062 · Laboratorio: tudo o que entra no calculo separado no card de comparacao e no log

## Escopo anotado antes do plano

Itens 9, 10, 2 e 7 da TASK-BG-039, juntos numa tarefa so por decisao do mantenedor em 08/10/26. O plano tecnico
vem quando a tarefa for puxada.

1. **Nada do calculo fora do log nem do card** (item 9, pedido de 05/10/26). Cada tempo e distancia aparece
   separado: veiculo (distancia e tempo), caminhada (rede e trecho final), entrega normal (base por entrega
   no atendimento), entrega adicional (pacotes extras), tempo de parada (sobretaxa por parada) e as
   penalidades que de fato entram na conta. O laboratorio esta certo em cobrar o tempo de parada; o app nao
   cobra. A caminhada pela rede precisa do dado por endereco: hoje a rodada mede a rede de cada endereco
   (evidencia do limite de 120 m, `core/runner.ts`) mas guarda so o maior valor (parte de dado do item 1 da
   TASK-BG-039; os popups desse item foram descartados).
2. **Tempo de entrega por parada no card de comparacao** (item 2): `N entregas x base + M extras x adicional`,
   a regra de atendimento que a TASK-BG-042 aplica por endereco. Nos popups do mapa ja esta resolvido.
3. **Card "Resultados da Rodada"** (item 10): **o Score permanece** (decisao de 08/10/26). Sai a coluna
   Status (falha ou fora do ranking vira marca ao lado do nome). Entram tempo de entrega e tempo de parada, e
   um segundo cabecalho "iguais em todas as receitas exibidas" com o que nao muda entre as receitas da aba
   (paradas, caminhada, entrega, parada), no lugar de colunas que repetem o mesmo valor. A tabela comparativa
   do dossie e o "Copiar Log" seguem o card.

4. **Formato de tempo unico** (item 7): o mesmo numero aparece formatado de jeitos diferentes -- card de
   explicabilidade "Tempo: 3 min" e dossie "2min 44s" (164 s) -- e o formatador do dossie (`fmtDur` em
   `core/exportReport.ts`) arredonda os segundos separado dos minutos e imprime "2min 60s" (179,6 s). Usar um
   formato so e corrigir o arredondamento do `fmtDur`.

Referencia de formato: as parcelas do A\* por tempo da TASK-RF-091 (`core/timeAudit.ts`, linha embaixo do
tempo do veiculo na tabela).
