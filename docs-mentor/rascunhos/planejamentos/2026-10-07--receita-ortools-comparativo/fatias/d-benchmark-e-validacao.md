# D · Benchmark e validação da comparação

## Objetivo

Demonstrar com casos repetíveis quando a receita OR-Tools melhora a qualidade das soluções simples e qual o custo de tempo/runtime, sem generalizar além da amostra.

## Protocolo comparativo

- Fixar cenário, partição/âncoras, matriz dirigida do motor de rotas selecionado (Local A*, A* por tempo ou Valhalla), endpoints, perfil, fórmula, limites e avaliação física para todas as receitas concorrentes de cada rodada.
- Incluir cenários sintéticos dirigidos com ótimo de referência pequeno conhecido e cenários anonimizados adequados do laboratório; remover identificadores e coordenadas pessoais desnecessárias.
- Comparar baseline simples existente, como nearest-neighbor e/ou inserção, além de OR-Tools. Não misturar comparações com diferentes agrupamentos ou provedores de estrada.
- Registrar validade/cobertura, distância/tempo do veículo, demais métricas já calculadas, objetivo comum, duração, limite, estratégia, versão do solver e status. Identificar explicitamente a fronteira entre “melhor que os baselines nestes casos” e “ótimo global”.
- Comparar qualidade sob orçamento equivalente ou mostrar o orçamento de cada método ao lado do ganho. Repetir seeds/configurações quando o solver for estocástico.

## Critérios de aceite e validação manual consultiva

- Relatório ou saída reproduzível permite conferir dados de entrada, configurações e validade de cada resultado.
- Casos sem solução, limite atingido e resultado ótimo comprovado ficam distintos.
- Não se promove automaticamente OR-Tools como padrão do app; recomendação exige evidência em mais de um tipo de caso.
- Roteiro manual sugerido: abrir o laboratório, escolher mesma receita/base e mesmos endpoints, executar baselines e OR-Tools, comparar validade, tempo e métricas, interromper uma busca longa e simular executor indisponível. Conferir que a UI não rotula solução viável como ótima.
- Pontos de atenção: cache da matriz pode esconder custo de obtenção da rua; separar esse tempo do tempo do solver; validar que toda entrega aparece uma vez; resultados diferentes não significam regressão se orçamento/seed mudaram.

## Habilidades e avaliação

Carregar `test-design` e `ui-design` se o relatório ou estados visuais forem alterados. Carga M, complexidade alta, dimensão dominante `validacao_discriminatoria`, perfil avançado, effort alto. A validação manual é sugestão de uso no protótipo; a tarefa formal seguirá os gates declarados e as regras de cálculo do projeto.
