# Auditoria offline · probe-local-multi-package

Código de saída: 1. 0: sem violação aferida; 1: contrato violado; 2: evidência/ambiente insuficiente.

## Escopo

- source-identity: checked
- export-package-identity: checked
- delivery-coverage: checked · probe-local-multi-package_imported-order-individual
- leg-continuity: checked · probe-local-multi-package_imported-order-individual
- operational-parcels: checked · probe-local-multi-package_imported-order-individual
- matrix-cost: checked · probe-local-multi-package_imported-order-individual
- exact-sequence: checked · probe-local-multi-package_imported-order-individual

## Achados

- measurement-limit · legacy-manifest: Manifesto legado: somente os campos disponíveis foram aferidos.
- contract-violation · export-package-identity-mismatch: A exportação não preserva o multiconjunto dos rastreios; agrupar pontos não permite eliminar pacotes.

## Limites

- Enumeração limitada a oito entregas; certifica apenas tempo veicular da matriz fornecida.
- Sem evidência geográfica independente, não certifica legalidade do OSM, map matching, atendimento real ou desempenho.
- Identidade entre formatos usa multiconjunto de rastreios estáveis; quantidade de pontos não precisa coincidir com quantidade de pacotes.
- Somas conferem conservação e custos por par; não recalculam serviço/caminhada a partir de regras de campo.
- Tolerâncias: 0,001 s e 0,02 m. Código 0 indica ausência de violação somente nos escopos aferidos.
