# Auditoria offline · probe-local-normal-open

Código de saída: 2. 0: sem violação aferida; 1: contrato violado; 2: evidência/ambiente insuficiente.

## Escopo

- source-identity: checked
- delivery-coverage: checked · probe-local-normal-open_imported-order-individual
- leg-continuity: checked · probe-local-normal-open_imported-order-individual
- operational-parcels: checked · probe-local-normal-open_imported-order-individual
- matrix-cost: inconclusive · probe-local-normal-open_imported-order-individual

## Achados

- measurement-limit · legacy-manifest: Manifesto legado: somente os campos disponíveis foram aferidos.
- insufficient-evidence · matrix-evidence-missing · probe-local-normal-open_imported-order-individual: Sem matriz de origem não é possível conferir custos por par nem qualidade de ordenação.

## Limites

- Enumeração limitada a oito entregas; certifica apenas tempo veicular da matriz fornecida.
- Sem evidência geográfica independente, não certifica legalidade do OSM, map matching, atendimento real ou desempenho.
- Identidade entre formatos usa multiconjunto de rastreios estáveis; quantidade de pontos não precisa coincidir com quantidade de pacotes.
- Somas conferem conservação e custos por par; não recalculam serviço/caminhada a partir de regras de campo.
- Tolerâncias: 0,001 s e 0,02 m. Código 0 indica ausência de violação somente nos escopos aferidos.
