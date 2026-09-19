# TASK-RF-049 · Recuperar referencia individual da SPIKE-003 e modelos canonicos do cenario

## Decisoes tomadas

- Criação da pasta isolada `__utilidades-back-office__/routing-lab/` contendo `core/`, `references/spike003/` e `node/`, com contratos puros de dados sem dependência de React, DOM ou persistência do produto.
- Foco estrito no modo individual puro (1 parada por endereço normalizado). Múltiplos pacotes com o mesmo `pointId` são consolidados no array `packages` daquela entrega, preservando a contagem total de pacotes e a ordem original de importação (`importedOrder`).
- Implementação da referência individual da SPIKE-003 (`individualReference.ts`) suportando início fixo único e busca multi-start exaustiva sobre todas as $N$ entregas, com desempate determinístico (menor distância veicular e ordem alfabética do ID do ponto).
- Criação do manifesto da referência (`manifest.json`) registrando parâmetros de execução da spike (`r60/c120`, velocidade 25 km/h, commit base e métricas históricas dos Casos 1 e 2).
- Implementação do leitor de relatórios legados (`legacyReportImport.ts`) permitindo carregar manifestos e métricas de `.mentor-saidas/auto-fundamentals/` em modo somente-leitura.

## O que nao foi feito, e por que

- Não foram implementadas novas receitas de heurísticas nem editor de fórmulas (escopo da Fatia C).
- Não foi construída a interface gráfica da aba Laboratório nem o mapa visual (escopo da Fatia E).
- Não foi implementado agrupamento espacial nem âncoras móveis (extensões futuras reservadas).

## Testes de descoberta

- O leitor de relatórios legados identificou que o `summary.md` histórico registra o título `# Otimização multi-início — roteiro 1` (em vez de `auto-fundamentals`), ajustando o teste para validar os campos exatos de status (`completed`), validade (`complete-within-model`) e métricas do vencedor individual (`11.514,8 m`).
- O normalizador de cenário garante que se uma planilha tiver linhas duplicadas para o mesmo ponto geográfico, os pacotes são agregados na mesma parada veicular sem gerar entregas redundantes com distância zero.

## Aprendizados

- A execução do multi-start determinístico em instâncias sintéticas roda em menos de 1 ms no Vitest. Para instâncias reais de 50+ entregas, a complexidade cresce quadraticamente ($O(N^2)$ por início), reforçando a necessidade da futura heurística de extremos (_convex hull_) para execuções no navegador.

## Desfecho e Validacao Real

- **Comportamento Observado**: Todos os 12 testes unitários do laboratório passaram com sucesso em 1,46s no Vitest:
  - `scenario.test.ts`: normalização de entregas, consolidação de múltiplos pacotes, validação de invariantes e validação de endpoints (livre, fixo, conflito de mesmo ID em início/fim).
  - `individualReference.test.ts`: cálculo Haversine (~700m entre Praça General Osório e Posto 9), resolução em linha reta respeitando início fixo, seleção multi-start do início ótimo nas pontas e geração de pernas com métricas canônicas.
  - `legacyReportImport.test.ts`: listagem de diretórios de relatórios legados e extração das métricas históricas da rodada final do Caso 1 (`11.514,8 m` de veículo e `8.923,4 s` modelados).
- **Armadilhas de Ambiente / Tipos**: O compilador TypeScript (`tsc -b`) passou com zero erros após limpeza de importação não utilizada.
- **Conclusão dos Gates**: A suíte de tipos, lint e testes automatizados foi executada e validada.
