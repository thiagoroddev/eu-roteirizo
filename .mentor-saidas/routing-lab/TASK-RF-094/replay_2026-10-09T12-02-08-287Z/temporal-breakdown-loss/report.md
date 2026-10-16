# Auditoria offline · probe-local-time-normal-open

Código de saída: 1. 0: sem violação aferida; 1: contrato violado; 2: evidência/ambiente insuficiente.

## Escopo

- source-identity: checked
- delivery-coverage: checked · probe-local-time-normal-open_imported-order-individual
- leg-continuity: checked · probe-local-time-normal-open_imported-order-individual
- operational-parcels: checked · probe-local-time-normal-open_imported-order-individual
- matrix-cost: checked · probe-local-time-normal-open_imported-order-individual
- exact-sequence: checked · probe-local-time-normal-open_imported-order-individual
- delivery-coverage: checked · probe-local-time-normal-open_spike003-individual-reference
- leg-continuity: checked · probe-local-time-normal-open_spike003-individual-reference
- operational-parcels: checked · probe-local-time-normal-open_spike003-individual-reference
- matrix-cost: checked · probe-local-time-normal-open_spike003-individual-reference
- exact-sequence: checked · probe-local-time-normal-open_spike003-individual-reference
- delivery-coverage: checked · probe-local-time-normal-open_spike003-individual-lab-v1
- leg-continuity: checked · probe-local-time-normal-open_spike003-individual-lab-v1
- operational-parcels: checked · probe-local-time-normal-open_spike003-individual-lab-v1
- matrix-cost: checked · probe-local-time-normal-open_spike003-individual-lab-v1
- exact-sequence: checked · probe-local-time-normal-open_spike003-individual-lab-v1
- delivery-coverage: checked · probe-local-time-normal-open_nearest-neighbor-road-v1
- leg-continuity: checked · probe-local-time-normal-open_nearest-neighbor-road-v1
- operational-parcels: checked · probe-local-time-normal-open_nearest-neighbor-road-v1
- matrix-cost: checked · probe-local-time-normal-open_nearest-neighbor-road-v1
- exact-sequence: checked · probe-local-time-normal-open_nearest-neighbor-road-v1
- delivery-coverage: checked · probe-local-time-normal-open_cheapest-insertion-road-v1
- leg-continuity: checked · probe-local-time-normal-open_cheapest-insertion-road-v1
- operational-parcels: checked · probe-local-time-normal-open_cheapest-insertion-road-v1
- matrix-cost: checked · probe-local-time-normal-open_cheapest-insertion-road-v1
- exact-sequence: checked · probe-local-time-normal-open_cheapest-insertion-road-v1
- delivery-coverage: checked · probe-local-time-normal-open_two-opt-directed-v1
- leg-continuity: checked · probe-local-time-normal-open_two-opt-directed-v1
- operational-parcels: checked · probe-local-time-normal-open_two-opt-directed-v1
- matrix-cost: checked · probe-local-time-normal-open_two-opt-directed-v1
- exact-sequence: checked · probe-local-time-normal-open_two-opt-directed-v1
- delivery-coverage: checked · probe-local-time-normal-open_relocate-v1
- leg-continuity: checked · probe-local-time-normal-open_relocate-v1
- operational-parcels: checked · probe-local-time-normal-open_relocate-v1
- matrix-cost: checked · probe-local-time-normal-open_relocate-v1
- exact-sequence: checked · probe-local-time-normal-open_relocate-v1
- delivery-coverage: checked · probe-local-time-normal-open_imported-order-grouped
- leg-continuity: checked · probe-local-time-normal-open_imported-order-grouped
- operational-parcels: checked · probe-local-time-normal-open_imported-order-grouped
- matrix-cost: inconclusive · probe-local-time-normal-open_imported-order-grouped
- delivery-coverage: checked · probe-local-time-normal-open_nearest-neighbor-grouped-v1
- leg-continuity: checked · probe-local-time-normal-open_nearest-neighbor-grouped-v1
- operational-parcels: checked · probe-local-time-normal-open_nearest-neighbor-grouped-v1
- matrix-cost: inconclusive · probe-local-time-normal-open_nearest-neighbor-grouped-v1
- delivery-coverage: checked · probe-local-time-normal-open_cheapest-insertion-grouped-v1
- leg-continuity: checked · probe-local-time-normal-open_cheapest-insertion-grouped-v1
- operational-parcels: checked · probe-local-time-normal-open_cheapest-insertion-grouped-v1
- matrix-cost: inconclusive · probe-local-time-normal-open_cheapest-insertion-grouped-v1
- delivery-coverage: checked · probe-local-time-normal-open_two-opt-grouped-v1
- leg-continuity: checked · probe-local-time-normal-open_two-opt-grouped-v1
- operational-parcels: checked · probe-local-time-normal-open_two-opt-grouped-v1
- matrix-cost: inconclusive · probe-local-time-normal-open_two-opt-grouped-v1
- delivery-coverage: checked · probe-local-time-normal-open_relocate-grouped-v1
- leg-continuity: checked · probe-local-time-normal-open_relocate-grouped-v1
- operational-parcels: checked · probe-local-time-normal-open_relocate-grouped-v1
- matrix-cost: inconclusive · probe-local-time-normal-open_relocate-grouped-v1
- delivery-coverage: checked · probe-local-time-normal-open_spike-grouped-lab-v1
- leg-continuity: checked · probe-local-time-normal-open_spike-grouped-lab-v1
- operational-parcels: checked · probe-local-time-normal-open_spike-grouped-lab-v1
- matrix-cost: inconclusive · probe-local-time-normal-open_spike-grouped-lab-v1
- delivery-coverage: checked · probe-local-time-normal-open_ortools-individual-v1
- leg-continuity: checked · probe-local-time-normal-open_ortools-individual-v1
- operational-parcels: checked · probe-local-time-normal-open_ortools-individual-v1
- matrix-cost: checked · probe-local-time-normal-open_ortools-individual-v1
- exact-sequence: checked · probe-local-time-normal-open_ortools-individual-v1
- delivery-coverage: checked · probe-local-time-normal-open_ortools-grouped-v1
- leg-continuity: checked · probe-local-time-normal-open_ortools-grouped-v1
- operational-parcels: checked · probe-local-time-normal-open_ortools-grouped-v1
- matrix-cost: inconclusive · probe-local-time-normal-open_ortools-grouped-v1

## Achados

- measurement-limit · legacy-manifest: Manifesto legado: somente os campos disponíveis foram aferidos.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_imported-order-individual: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_imported-order-individual: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_imported-order-individual: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_spike003-individual-reference: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_spike003-individual-reference: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_spike003-individual-reference: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_spike003-individual-lab-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_spike003-individual-lab-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_spike003-individual-lab-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_nearest-neighbor-road-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_nearest-neighbor-road-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_nearest-neighbor-road-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_cheapest-insertion-road-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_cheapest-insertion-road-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_cheapest-insertion-road-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_two-opt-directed-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_two-opt-directed-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_two-opt-directed-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_relocate-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_relocate-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_relocate-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- insufficient-evidence · matrix-domain-missing · probe-local-time-normal-open_imported-order-grouped: Matriz não cobre as âncoras/extremos desta tentativa; não substituir custo agrupado pelo custo de entrega individual.
- insufficient-evidence · matrix-domain-missing · probe-local-time-normal-open_nearest-neighbor-grouped-v1: Matriz não cobre as âncoras/extremos desta tentativa; não substituir custo agrupado pelo custo de entrega individual.
- insufficient-evidence · matrix-domain-missing · probe-local-time-normal-open_cheapest-insertion-grouped-v1: Matriz não cobre as âncoras/extremos desta tentativa; não substituir custo agrupado pelo custo de entrega individual.
- insufficient-evidence · matrix-domain-missing · probe-local-time-normal-open_two-opt-grouped-v1: Matriz não cobre as âncoras/extremos desta tentativa; não substituir custo agrupado pelo custo de entrega individual.
- insufficient-evidence · matrix-domain-missing · probe-local-time-normal-open_relocate-grouped-v1: Matriz não cobre as âncoras/extremos desta tentativa; não substituir custo agrupado pelo custo de entrega individual.
- insufficient-evidence · matrix-domain-missing · probe-local-time-normal-open_spike-grouped-lab-v1: Matriz não cobre as âncoras/extremos desta tentativa; não substituir custo agrupado pelo custo de entrega individual.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_ortools-individual-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_ortools-individual-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- contract-violation · time-breakdown-missing · probe-local-time-normal-open_ortools-individual-v1: Parcelas temporais presentes na matriz do mesmo perfil desapareceram na perna.
- insufficient-evidence · matrix-domain-missing · probe-local-time-normal-open_ortools-grouped-v1: Matriz não cobre as âncoras/extremos desta tentativa; não substituir custo agrupado pelo custo de entrega individual.

## Limites

- Enumeração limitada a oito entregas; certifica apenas tempo veicular da matriz fornecida.
- Sem evidência geográfica independente, não certifica legalidade do OSM, map matching, atendimento real ou desempenho.
- Identidade entre formatos usa multiconjunto de rastreios estáveis; quantidade de pontos não precisa coincidir com quantidade de pacotes.
- Somas conferem conservação e custos por par; não recalculam serviço/caminhada a partir de regras de campo.
- Tolerâncias: 0,001 s e 0,02 m. Código 0 indica ausência de violação somente nos escopos aferidos.
