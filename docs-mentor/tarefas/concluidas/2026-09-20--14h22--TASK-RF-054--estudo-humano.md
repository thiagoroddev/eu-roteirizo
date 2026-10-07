# TASK-RF-054 · Fatia F: Explicabilidade algoritmica, navegacao passo a passo e trilha de decisoes no laboratorio

--
Plano de Implementação · Fatia F: Explicabilidade Algorítmica, Navegação Passo a Passo e Trilha de Decisões no Laboratório (TASK-RF-054)
Este documento detalha o planejamento técnico e arquitetural da Fatia F do Laboratório de Roteirização Experimental (routing-lab), formalizada na tarefa aberta TASK-RF-054.

IMPORTANT

Regra de Execução: Nenhum código desta fatia será implementado antes da autorização expressa deste plano pelo usuário (Portão 1), mantendo o rigor técnico por fatia, integridade UTF-8 e isolamento do código de produção em src/.

1. Escopo e Objetivos da Fatia F
A Fatia F transforma o laboratório em uma ferramenta de explicabilidade transparente e interativa, permitindo que tanto o humano quanto uma IA compreendam o processo decisório de cada algoritmo, passo a passo:

Trilha Estruturada de Decisão (StepDecisionTrace):
Registro detalhado de cada escolha do algoritmo:
Qual era o ponto de partida do passo?
Quais candidatos foram avaliados?
Quais os custos de cada um (distância, tempo, delta de inserção ou troca)?
Qual candidato foi escolhido e qual a justificativa clara (ex: "Menor distância viária de 61m vs 2ª opção de 220m" ou "Inversão 2-opt reduziu 450m no percurso").
Quais foram descartados e por qual diferença de custo?
Camadas Visuais Configuráveis no Mapa (LaboratoryMap.tsx):
Checkbox / alternador de depuração: [ ] Mostrar alternativas descartadas no mapa.
Quando ativado para o passo atual, traça linhas pontilhadas/translúcidas em cor âmbar ligando a parada atual aos principais candidatos descartados, tornando visível a área de busca do algoritmo.
Destaque da perna ativa (stroke mais espesso) e rótulo de distância visível sobre o trecho.
Navegação Passo a Passo e Inspeção (StepNavigator.tsx e RouteDetailsList.tsx):
Controles [< Anterior] e [Próximo >] com seletor deslizante ou dropdown para percorrer a rota perna por perna.
Lista completa ordenada de paradas com endereço, notas, pacotes, distância do trecho e distância acumulada.
Clicar em qualquer parada da lista foca a câmera do mapa e o passo correspondente.
Interface Programática para IA e CLI (node/explain.ts e manifest.ts):
Inclusão do decisionTrace no payload exportável eu-roteirizo/lab-experiment/v1.
Script CLI npm run lab:explain para que qualquer IA ou script consulte programaticamente as decisões de uma rodada sem depender da interface gráfica.
Documentação Operacional e Protocolo (routing-lab/README.md):
Documentação de arquitetura, contratos de explicabilidade e guia passo a passo para adicionar novos algoritmos com rastreamento de decisões.
2. Arquitetura e Modelos de Dados
A. Modelo Canônico de Trilha de Decisão (core/trace.ts)
typescript

export interface CandidateEvaluation {
  readonly deliveryId: string;
  readonly distanceMeters: number;
  readonly durationSeconds?: number;
  readonly cost: number;
  readonly chosen: boolean;
  readonly rank: number;
  readonly discardReason?: string;
}
export interface StepDecisionTrace {
  readonly stepIndex: number;
  readonly fromDeliveryId: string | null;
  readonly chosenDeliveryId: string;
  readonly candidatesEvaluated: readonly CandidateEvaluation[];
  readonly rationale: string;
  readonly cumulativeDistanceMeters?: number;
  readonly cumulativeDurationSeconds?: number;
}
B. Integração nos Construtores Heurísticos
Em RecipeExecutionContext, adiciona-se o campo opcional captureDecisionTrace?: boolean.
No nearestNeighbor.ts: a cada iteração do laço while (unvisited.size > 0), captura-se o ranking dos candidatos vizinhos avaliados.
No cheapestInsertion.ts: captura-se as melhores posições de inserção avaliadas e a vencedora.
No twoOptDirected.ts e relocate.ts: captura-se os movimentos de melhoria local testados e aplicados.
No importedOrder.ts: registra-se a preservação da rota do usuário como baseline humano.
3. Arquivos Propostos para Criação / Modificação
text

__utilidades-back-office__/routing-lab/
├── core/
│   ├── trace.ts                          [NEW: tipos e utilitarios canônicos de StepDecisionTrace]
│   ├── trace.test.ts                     [NEW: testes unitarios de estruturação e formatação de trilhas]
│   ├── recipe.ts                         [MODIFY: adiciona captureDecisionTrace no contexto]
│   └── manifest.ts                       [MODIFY: adiciona decisionTrace opcional em LabRunAttempt]
├── algorithms/
│   ├── nearestNeighbor.ts                [MODIFY: captura trilha de candidatos avaliados por passo]
│   ├── cheapestInsertion.ts              [MODIFY: captura trilha de inserções avaliadas]
│   ├── twoOptDirected.ts                 [MODIFY: captura trilha de trocas e refinamentos]
│   ├── importedOrder.ts                  [MODIFY: registra justificativa da sequência humana]
│   └── algorithms.test.ts                [MODIFY: asserções de integridade da trilha de decisão]
├── browser/
│   ├── components/
│   │   ├── StepNavigator.tsx             [NEW: controlador passo a passo com resumo explicativo]
│   │   ├── RouteDetailsList.tsx          [NEW: lista completa ordenada de paradas e métricas acumuladas]
│   │   ├── LaboratoryMap.tsx             [MODIFY: camadas de candidatos descartados e perna ativa]
│   │   └── LegInspector.tsx              [MODIFY: integra candidatos avaliados no trecho selecionado]
│   ├── LaboratoryPage.tsx                [MODIFY: integra StepNavigator e RouteDetailsList na bancada]
│   └── LaboratoryPage.test.tsx           [MODIFY: testes de interação dos novos componentes]
├── node/
│   ├── explain.ts                        [NEW: CLI de explicabilidade programática para IA]
│   └── explain.test.ts                   [NEW: testes do CLI de explicabilidade]
├── README.md                             [NEW: documentação operacional e arquitetura do laboratório]
└── package.json                          [MODIFY: adiciona script lab:explain]
4. Plano de Verificação e Critérios de Aceite da Fatia F
Critérios de Aceite Automatizados
Rastreamento Estruturado de Decisão (core/trace.test.ts):
StepDecisionTrace serializa e desserializa perfeitamente no JSON do experimento sem corromper o checksum SHA-256.
Quando captureDecisionTrace está desligado, o algoritmo roda com custo de operações idêntico.
Explicabilidade dos Algoritmos (algorithms/algorithms.test.ts):
Nearest Neighbor gera trilha com cada parada, listando os candidatos avaliados e marcando o vencedor como chosen: true.
A justificativa (rationale) contém números compreensíveis (distância comparada com o 2º colocado).
CLI de Explicabilidade para IA (node/explain.test.ts):
O comando node explain.ts <experimento.json> --passo 1 emite a árvore decisória em JSON e texto puro legível para outra IA.
Bancada Visual e Mapa (browser/LaboratoryPage.test.tsx):
O navegador passo a passo avança e retrocede pernas.
O alternador de alternativas descartadas liga e desliga as linhas visuais no mapa.
A lista de paradas reflete a ordem exata da receita selecionada com distâncias parciais e totais.
Critérios de Aceite Manuais (Validação pelo Usuário)
Abrir a rota de 59 entregas na bancada visual.
Navegar pelos passos e ver:
A perna ativa destacada no mapa.
As opções que o algoritmo considerou e descartou desenhadas como raios tracejados na tela.
A lista completa de paradas com endereços e quilometragem acumulada.
5. Questões para Confirmação do Usuário (Portão 1)
Você aprova a arquitetura de Trilha de Decisão (StepDecisionTrace) registrando tanto a opção escolhida quanto as opções descartadas para cada parada?
A inclusão do Navegador Passo a Passo, da Lista Completa de Paradas e do CLI lab:explain (para IAs) atende perfeitamente ao que você e outras IAs precisam para entender e auditar as decisões?

--

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-09-19--planejamento-laboratorio-roteirizacao

## Planejamento e Escopo
A Fatia F entrega a explicabilidade estruturada e interativa do laboratorio:
1. **Trilha de Decisao (`StepDecisionTrace`)**: registro canonico de candidatos avaliados, custos relativos e justificativa clara por passo.
2. **Navegador Passo a Passo (`StepNavigator.tsx`)**: controles para navegar perna a perna, inspecionando paradas e candidatos avaliados.
3. **Lista Completa de Paradas (`RouteDetailsList.tsx`)**: tabela sequencial com distancias parciais e acumuladas.
4. **Camadas Visuais no Mapa (`LaboratoryMap.tsx`)**: alternador para desenhar candidatos descartados e destacar perna ativa.
5. **Interface Programatica para IA (`node/explain.ts`)**: CLI para consultas e auditoria de decisoes algoritmicas por agentes.
6. **Documentacao Operacional (`routing-lab/README.md`)**: guia completo de operacao e inclusao de receitas.

## Decisoes tomadas
- A explicabilidade algoritmica e' ativavel via flag de contexto (`captureDecisionTrace`) para evitar overhead de memoria em execucoes em lote.
- O mapeador Leaflet utiliza raios tracejados na cor ambar para representar os candidatos descartados quando o modo de inspecao detalhada estiver ativo.

## O que nao foi feito, e por que
- Agrupamento de veiculos (clustering k-means / sweep multi-veiculo) permanece como etapa de epico futuro.

## Testes de descoberta
- A definir durante a execucao.

## Aprendizados
- A registrar no desfecho da tarefa.

## Desfecho e Validacao Real

### 1. Comportamento Real Observado nos Testes e na Bancada
- **Explicabilidade Algorítmica Funcional**: O CLI `npm run lab:explain` foi testado e validado em rodadas reais do laboratório. O comando extrai resumos completos em Markdown estruturado e detalhes minuciosos de cada passo (`--step 1`, `--step 5`), expondo todas as alternativas concorrentes avaliadas, ordenadas por mérito viário, com as distâncias reais, deltas ($\Delta$) em metros e percentuais, e justificativas claras de descarte.
- **Navegador Passo a Passo e Camadas Visuais**: Implementado o componente `StepNavigator.tsx` com slider, botões de anterior/próximo e alternador de exibição de opções descartadas. No mapa Leaflet (`LaboratoryMap.tsx`), a perna ativa é renderizada em destaque ciano vibrante (espessura 6) e as opções concorrentes descartadas pelo algoritmo são desenhadas como raios tracejados em âmbar, com tooltips informativos indicando a distância e o motivo do descarte.
- **Sequência Completa e Sincronizada**: O componente `RouteDetailsList.tsx` exibe a lista completa de paradas em ordem de atendimento, detalhando ordinais, endereços, notas, pacotes, distância do trecho, distância acumulada e logradouros percorridos. A seleção de qualquer linha atualiza imediatamente o mapa e o navegador passo a passo.
- **Linha de Base do Romaneio Humano**: O algoritmo `importedOrder.ts` foi instrumentado para comparar a decisão humana com as opções da rede viária a cada passo, tornando visível e quantificável em metros onde e por quanto uma escolha humana se desviou da alternativa mais próxima.
- **Persistência Reativa da Sessão Ativa contra Troca de Telas**: Ao alternar entre abas do aplicativo (`/laboratorio` ⇄ `/roteiro` ⇄ `/`), o estado da bancada (cenário importado com 50+ entregas, extremos, fórmula ativa e rodada em inspeção) é preservado integralmente através de persistência isomorfa com fallback em memória, impedindo que o laboratório reverta silenciosamente ao cenário sintético padrão de 15 entregas. Ao carregar rodadas do histórico, o cenário e os pontos de entrega correspondentes são restaurados no mapa e na bancada.
- **Layout Desktop Otimizado para PC (Remoção da Limitação de Largura)**: A casca móvel do aplicativo (`.app-frame`) restringia o layout a 900px. A bancada do laboratório agora desengata a restrição na tela do desenvolvedor (`max-inline-size: 100% !important`), operando em grade ampla (até 1920px). O catálogo de receitas foi organizado em grade de 2 colunas com controle de execução (`RunControls`) posicionado imediatamente abaixo, equalizando o peso visual com os painéis de cenário e extremos.
- **Mapa em Largura Total e Inspeção Flutuante Desacoplada**: Eliminada a divisão horizontal que forçava o mapa a dividir espaço com o card de inspeção de trecho. O mapa Leaflet agora ocupa 100% da largura útil da tela com 580px de altura. Ao clicar em qualquer trecho viário, o componente `LegInspector` aparece como painel flutuante suave ancorado no canto inferior do mapa, sem distorcer nem espremer o mapa em formato quadrado.
- **Propagação de Trilha em Receitas Compostas**: Corrigida a emissão de `decisionTrace` em receitas que combinam heurísticas construtoras e refinadores locais (`relocate-v1`, `two-opt-directed-v1` e `spike003-individual-reference`), garantindo que o navegador passo a passo e o mapa exibam a trilha completa de decisões em todas as heurísticas do laboratório.
- **Enquadramento Inteligente do Mapa e Zoom a Nível de Rua (4x Mais Próximo)**: Corrigido o comportamento em que avançar ou recuar paradas resetava o zoom para o enquadramento distante de todo o município. Ao selecionar um passo, o mapa agora foca suavemente na extensão do passo ativo (`stepBounds`, incluindo nós intermediários de rua) a nível de chão (`maxZoom: 17`, padding confortável). O re-enquadramento completo de todo o cenário foi desacoplado para a interação por duplo clique em qualquer parte do mapa (`map.on("dblclick")`).
- **Transparência Visual Total de Métricas (Malha Viária vs. Linha Reta Aérea)**:
  - **Tabela de Decisões**: A tabela de opções avaliadas exibe lado a lado as distâncias de "Malha Viária (Ruas)" e "Linha Reta (Aérea)", destacando com badge em verde (`✓`) a métrica que efetivamente governou o cálculo da heurística naquele passo.
  - **Destaque no Mapa Leaflet**: O trajeto vencedor é desenhado rigorosamente sobre a malha viária (ruas reais) em linha vermelha sólida de alta visibilidade (`#ef4444`, espessura 6), eliminando qualquer ambiguidade de que o algoritmo estaria tomando decisões em linha reta. Em paralelo, a linha reta aérea do trecho é representada em ciano pontilhado como vetor referencial.
  - **Camadas Independentes de Descarte**: Adicionados controles independentes para alternar os trajetos viários dos concorrentes descartados (pontilhado roxo) e seus vetores em linha reta aérea (pontilhado âmbar), com tooltips informativos de distâncias e deltas.

### 2. Armadilhas Técnicas e Aprendizados da Sessão
- **Armadilha do Enquadramento Global (`fitBounds`) no Leaflet**: Disparar `fitBounds` sobre todas as paradas do cenário a cada alteração de passo provocava zoom-out constante e perda do contexto de navegação. A segregação entre `stepBounds` (ativo a nível de rua) e `allBounds` (global via duplo-clique) estabilizou a ergonomia da bancada do desenvolvedor.
- **Distorção Cognitiva entre Representação Visual e Topologia de Busca**: Embora os algoritmos utilizem estritamente a matriz viária de distâncias e tempos reais do OSM, renderizar trechos como simples vetores de dois pontos gerava a falsa percepção de cálculo euclidiano em linha reta. A renderização simultânea da trajetória viária real do trecho e da linha reta aérea com indicação da métrica decisiva em verde conferiu total transparência ao raciocínio dos algoritmos.
- **Armadilha de Desmontagem no React Router**: Ao trocar de aba no shell, o componente `LaboratoryPage` é desmontado. Se o estado reside apenas no `useState`, o retorno à aba recria o cenário padrão sintético. A introdução de `ActiveLabSession` com persistência em armazenamento web resolveu a retenção sem introduzir acoplamento com o store global de produção.
- **Armadilha do Objeto `localStorage` no Node.js 22**: No Node 22+, `globalThis.localStorage` existe como objeto experimental, mas sem flags como `--localstorage-file`, métodos como `setItem` e `getItem` não são funções válidas. A verificação segura com `getSafeStorage` e fallback transparente em memória garantiu que tanto os testes automatizados quanto o navegador operem sem falhas silenciosas.
- **Auto-Contenção do Manifesto (`LabRunManifest`)**: Rodadas salvas no histórico precisam manter a referência ou o snapshot do cenário (`scenario?: Scenario`). Sem isso, ao reabrir um experimento antigo, o mapa e os cálculos ficariam desacoplados das coordenadas geográficas originais das entregas.
- **Provedor Viário em Ambientes CLI Headless**: Ao executar rodadas via terminal (`node/run.ts`) sem grafo OSM local, o uso de `LocalRoadProvider(null)` gerava métricas nulas (`null.toFixed`). A substituição pelo `SyntheticRoadProvider()` garantiu cálculo contínuo e determinístico de distâncias geodésicas corrigidas.
- **Contratos Canônicos de Distância (`RouteLeg`)**: Na interface canônica de tipos, a distância física é segregada em `vehicleDistanceMeters` e `walkDistanceMeters`. Na exibição acumulada, os dois campos foram agregados com segurança (`leg.vehicleDistanceMeters + (leg.walkDistanceMeters || 0)`).
- **Desempenho e Poluição Visual no Leaflet**: Em rotas com 50+ entregas, traçar raios para todas as opções não visitadas sobrecarregaria a interface. O algoritmo limita a trilha às top 10 opções concorrentes mais relevantes a cada passo, e o mapa mantém a camada ativável via toggle sob demanda.

### 3. Desfecho dos Gates e Conclusão
- Bateria completa de gates automatizados do Mentor (`node mentor.mjs task gates TASK-RF-054`) aprovada:
  - `tipos`: APROVADO (`tsc -b` sem nenhum erro)
  - `lint`: APROVADO (`eslint .` sem erros ou pendências)
  - `testes`: APROVADO (109 arquivos, 1.181 testes passando, incluindo 26 arquivos e 114 testes do routing-lab)
  - `build`: APROVADO (Vite build e bundles gerados com integridade)
- `node mentor.mjs verificar`: APROVADO (20 patches locais válidos, regras e integridade referencial consistentes).
- A Fatia F conclui integralmente os objetivos planejados para o Laboratório de Roteirização.

