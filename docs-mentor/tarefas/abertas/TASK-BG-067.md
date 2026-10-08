# TASK-BG-067 · Laboratorio: card Resultados da Rodada e log com parcelas separadas e sem coluna Status

## Escopo anotado antes do plano

Fatia B do epico TASK-BG-062 (itens 10 + 2, e a apresentacao do item 9). **Depende da TASK-BG-066** (usa o
formatador de tempo unico). O plano tecnico vem quando a fatia for puxada.

- **Item 10 — card "Resultados da Rodada" (`browser/components/ComparisonTable.tsx`, ~805 linhas, 15 colunas):**
  o Score permanece; **sai a coluna Status** (falha / fora do ranking vira marca ao lado do nome);
  **entram** tempo de entrega e tempo de parada; e um **segundo cabecalho "iguais em todas as receitas
  exibidas"** agrupando o que nao muda entre as receitas da aba (paradas, caminhada, entrega, parada), no
  lugar de colunas que repetem o mesmo valor.
- **Item 2 — tempo de entrega por parada no card:** `N entregas x base + M extras x adicional` (regra de
  atendimento da TASK-BG-042; ja resolvida nos popups do mapa).
- **Item 9 (apresentacao):** cada parcela que entra no calculo aparece separada no card e no log --
  veiculo (distancia e tempo), caminhada (rede + trecho final), entrega normal (base), entrega adicional
  (pacotes extras), tempo de parada (sobretaxa) e as penalidades que entram na conta. A maioria ja existe
  em `metrics`/`walkLegs`; o dado de caminhada por endereco que falta e a TASK-BG-068 (fatia C).
- **Log segue o card:** o "Copiar Log" e `generateComparisonReport` (`core/exportReport.ts`), chamado em
  `browser/components/ComparisonTable.tsx:553`; a tabela comparativa do dossie e o "Copiar Log" seguem o card.

Achado (descoberta da BG-062): o laboratorio cobra o tempo de parada; o app nao cobra -- manter a distincao
clara ao exibir.
