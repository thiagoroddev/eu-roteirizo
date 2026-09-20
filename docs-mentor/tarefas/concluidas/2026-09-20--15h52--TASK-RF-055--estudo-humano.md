# TASK-RF-055 · Numeracao dinamica de paradas por rota e navegacao resiliente no laboratorio

## Planejamento e Escopo
A tarefa resolve os seguintes pontos fundamentais de usabilidade do laboratório:
1. **Numeração Dinâmica dos Pinos no Mapa**: Cada pino no Leaflet reflete a ordem sequencial ordinal (1..N) da receita ativa em foco (`focusedAttempt?.routeSequence`). Quando o Vizinho Mais Próximo percorre uma entrega, ela recebe o número daquela visita (ex.: 5 em vez de 17), com equivalência original acessível no tooltip.
2. **Navegação Passo a Passo Resiliente e Fallback**: Caso uma receita não possua log exaustivo de candidatos (como o 2-opt, histórico ou SPIKE-003 histórica), a bancada sintetiza uma trilha válida a partir dos trechos (`legs`), permitindo avançar, recuar e inspecionar os trechos no mapa sem bloqueio.
3. **Emissão de Trilha Garantida no Registro**: As receitas `two-opt-directed-v1`, `relocate-v1` e `spike003-individual-reference` passam a propagar `decisionTrace` de forma robusta e determinística.

## Decisoes tomadas
- A ordenação do mapa adapta-se automaticamente à receita ativa selecionada na tabela ou na legenda.
- A legenda inclui opção de alternar entre "Ordem da Rota Ativa" e "Ordem Original de Importação".

## O que nao foi feito, e por que
- Apenas funcionalidades individuais de visualização; agrupamento de múltiplos veículos pertence a outro épico.

## Testes de descoberta
- A registrar durante a execução.

## Aprendizados
- **Reatividade de Marcadores no Leaflet:** O Leaflet gerencia o DOM dos marcadores (`L.divIcon`) fora da reconciliação virtual do React. Para que a troca de receita atualize a numeração dos pinos instantaneamente sem desencaixes visuais, `sequenceIndexMap` e `effectivePinMode` foram introduzidos nas dependências do efeito de ciclo de vida dos marcadores, forçando a re-renderização precisa com a paleta semântica (Verde #1, Azul #2..N-1, Vermelho #N).
- **Trilhas Sintetizadas para Heurísticas Exaustivas:** Algoritmos combinatórios intensivos como SPIKE-003 executam mais de 1,37 milhão de avaliações em 51 paradas. Armazenar todos os candidatos em memória ou transferi-los via Web Worker sobrecarregaria a thread e estouraria o storage do navegador. A síntese pontual de passos a partir dos `legs` da solução final permite navegabilidade completa na UI sem custo de memória.
- **Tipagem de Endpoints Abertos:** Em cenários com ponto final livre (`endpoints.end.kind === "free"`), a última perna pode não ter `toDeliveryId` definido no modelo de percursos, exigindo resolução resiliente no sintetizador.

## Desfecho e Validacao Real
1. **Comportamento Real Observado:**
   - A numeração dos pinos no mapa do laboratório agora é estritamente vinculada à ordem de visita da rota em foco (`focusedAttempt`). O salto visual (ex.: visitar entrega #17 logo após a #4) foi completamente eliminado, exibindo pinos ordenados de 1 a N de forma intuitiva.
   - A tooltip de cada pino apresenta a dupla referência: a posição na rota ativa e a posição no romaneio original de importação.
   - O seletor de modo na legenda permite alternar a qualquer momento entre "Ordem da Rota" e "Original Bruta".
   - A navegação passo a passo do laboratório agora funciona uniformemente para todas as receitas do catálogo, incluindo o 2-opt Dirigido e o SPIKE-003 de referência histórica, sintetizando perna a perna as distâncias e durações reais e em linha reta.
2. **Armadilhas Técnicas e Peculiaridades de Ambiente:**
   - Foi necessário compatibilizar os tipos de `NormalizedDelivery` e `FormulaDefinition` nos testes unitários para garantir conformidade estrita com o compilador TypeScript sob a flag `-b`.
   - A formatação via Prettier/ESLint foi normalizada em todos os novos componentes de UI do laboratório.
3. **Desfecho dos Gates:**
   - `tipos`: APROVADO (`tsc -b` executado em 8.4s sem erros).
   - `lint`: APROVADO (`eslint .` executado em 15.9s sem erros).
   - `testes`: APROVADO (27 arquivos de teste e 119 testes do routing-lab executados em 106.2s com 100% de aprovação).
   - `build`: APROVADO (`vite build` executado em 25.2s com geração limpa dos artefatos).
   - `verificar`: APROVADO (todas as regras de integridade do mentor-agent verificadas).
