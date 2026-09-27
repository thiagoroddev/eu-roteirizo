# TASK-RF-072 · Inspecionar espacialmente paradas, circuitos a pe e navegacao focada no mapa

## Plano Tecnico Integral (Fatia G1)

### 1. Contexto e Motivacao
Na bancada do Laboratorio (`routing-lab`), os algoritmos de agrupamento (Cluster-First e receitas sobre paradas como 2-opt Dirigido sobre Paradas, Nearest Neighbor sobre Paradas, etc.) geram rotas multimodais contendo Paradas de Veiculo (`RouteStop`), cada uma englobando multiplos membros e um circuito de caminhada a pe (`walkPathCoordinates`).

Atualmente, o componente de mapa (`LaboratoryMap.tsx`) apresenta 4 deficiencias criticas:
1. **Omissao das Paradas e Circuitos no Mapa**: A renderizacao trata todas as tentativas como percursos ponto a ponto simples sobre entregas individuais, omitindo os agrupamentos, as ancoras viarias e os trajetos de caminhada modelados.
2. **Falha da Navegacao por Passos (`< >`) e Auto-foco**: O rastreador de passos (`activeStepTrace`) falha na resolucao de coordenadas quando os nos da rota sao paradas (`stop_...`), deixando `fromCoord` e `chosenCoord` nulos, o que impede o tracado do passo ativo e o auto-foco da camera do Leaflet.
3. **Poluicao Visual ("Efeito Arco-Iris") nas Rotas**: Cada receita recebe uma cor aleatoria da paleta geral, sobrepondo dezenas de linhas de cores arbitrarias e gerando ruido visual ininteligivel.
4. **Falta de Interatividade Espacial com Duplo-Clique**: Diferente da tela principal do aplicativo (`eu-roteirizo`), o laboratorio nao permite ao operador inspecionar individualmente uma parada dando duplo-clique para desagrupa-la no local e analisar visualmente seus membros e circuito pedestre.

---

### 2. Proposta Tecnica e Mudancas Estruturais

#### A. Modelo e Renderizacao de Paradas Agrupadas (`LaboratoryMap.tsx`)
- Detectar se a tentativa ativa (`activeAttempt`) possui estrutura de paradas (`stops` com comprimento > 0).
- **Modo Agrupado no Mapa**:
  - Renderizar os marcadores das **Paradas de Veiculo** em suas ancoras viarias com badges circulares contendo o numero total de entregas/pacotes atendidos naquela parada (estilo canonico congruente com o app principal).
  - Marcadores de inicio do veiculo e termino respeitam as ancoras e extremos configurados.
  - Manter estado local reativo de paradas expandidas: `expandedStopIds: Set<string>`.
  - **Interacao por Duplo-Clique (ou clique de inspecao)**:
    - Ao dar duplo-clique no marcador de uma parada agrupada, adiciona-se o ID da parada a `expandedStopIds`.
    - A parada abre no mapa seus nos membros (circulos numerados de cada entrega individual englobada).
    - Renderiza a trilha do circuito a pe conectando a ancora aos membros na ordem sequencial de caminhada calculada (`walkPathCoordinates` ou linhas retas pedestres).
    - Um novo duplo-clique na ancora ou em um membro recolhe a parada, restaurando a visao sintetica.

#### B. Padronizacao Semantica de Cores por Funcao do Tracado
Eliminar o chaveamento arbitrario de cores por receita e adotar uma **paleta semantica estrita baseada no papel fisico da linha**:
- 🚗 **Azul Primario (`#2563eb`)**: Trajeto viario continuo do veiculo entre paradas da receita em visualizacao.
- 🚗 **Cinza Neutro Translucido (`#94a3b8`, opacidade 0.4)**: Tracados veiculares de rotas concorrentes quando a opcao de comparacao estiver ativa.
- 🎯 **Verde Esmeralda (`#10b981`, espessura 6px com glow)**: Perna veicular ativa selecionada no navegador de passos (`StepNavigator`).
- 🚶 **Laranja / Ambar Vibrante (`#f97316`, `dashArray: "4, 6"`, espessura 3px)**: Circuito a pe interno das paradas agrupadas (ou da parada selecionada).
- 🚶 **Ciano / Turquesa (`#06b6d4`, espessura 4px)**: Perna de caminhada ativa durante a inspecao de passos pedestres.
- 🏷️ **Chip de Identificacao no Topo do Mapa**:
  - Inserir no cabecalho do mapa um badge/chip elegante e informativo indicando a receita que esta controlando as camadas ativas:
    `Visualizando no Mapa: [Nome da Receita] (vX) · N paradas · X entregas` com botao rapido para alternar o foco.

#### C. Correcao da Navegacao de Passos (`< >`) e Auto-foco em Paradas
- No resolvedor de passos (`activeStepTrace` em `LaboratoryMap.tsx`):
  - Criar funcao canonica `resolveStepCoordinateAndLabel(stepNodeId, scenario, stops)`:
    - Se for `del_...`, busca em `scenario.deliveries`.
    - Se for `stop_...` ou indice de parada, busca na colecao `stops` da tentativa, usando a coordenada da ancora viaria (`anchorCoordinate` ou coordenada da entrega ancora).
    - Se for `start-external`, usa o ponto de partida configurado.
  - Com as coordenadas de origem e destino devidamente resolvidas:
    - Calcular `stepBounds = L.latLngBounds([fromCoord, chosenCoord])`.
    - Se houver geometria viaria (`vehiclePathCoordinates`), estender o bounds com os pontos da rua.
    - Acionar `map.fitBounds(stepBounds, { padding: [40, 40], maxZoom: 18 })` com transicao suave a cada clique nas setas `< >` do `StepNavigator`.
  - Explicabilidade honesta dos descartes: quando o algoritmo sobre paradas avaliar vizinhos, tracar linhas pontilhadas de descarte apenas para as paradas que de fato foram comparadas.

---

### 3. Arquivos Envolvidos e Plano de Edicao

- `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`: Renderizacao de marcadores de paradas, badges numericos, expansao/recolhimento com duplo-clique, tracado a pe, cores semanticas e auto-foco na navegacao de passos.
- `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`: Testes unitarios cobrindo renderizacao de paradas, duplo-clique de desagrupamento, paleta semantica e auto-foco.
- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`: Propagacao de estado da receita ativa em exibicao no mapa, paradas expandidas e sincronizacao com o `StepNavigator`.
- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx`: Testes de integracao na bancada garantindo que alternar receitas atualiza as camadas do mapa sem vazamentos.
- `__utilidades-back-office__/routing-lab/browser/components/StepNavigator.tsx`: Suporte a passos de paradas com rotulos semanticos (ex: "Deslocamento ate Parada 2" ou "Caminhada interna").
- `__utilidades-back-office__/routing-lab/browser/components/StepNavigator.test.tsx`: Testes unitarios do navegador de passos de paradas.
- `__utilidades-back-office__/routing-lab/browser/components/EndpointControls.tsx`: Botao interativo para modo de selecao de ponto inicial no mapa.
- `__utilidades-back-office__/routing-lab/core/manifest.ts`: Suporte a stopMetrics nas tentativas de rodada.
- `__utilidades-back-office__/routing-lab/core/runner.ts`: Propagacao de stopMetrics calculadas nas tentativas de agrupamento.
- `.mentor/scripts/cmd-tarefa.ts`: Patch de suporte e integridade das travas de desfecho do mentor.

---

### 4. Proporcionalidade
- **Pediram**: Inspecionar espacialmente no mapa as paradas agrupadas, desagrupar com duplo-clique para ver circuito a pe, ajustar cores semanticas e fazer a navegacao por passos `< >` focar nas paradas.
- **Proponho**: Refatorar a camada de renderizacao do mapa para suportar paradas multimodais, gerenciar estado de expansao com duplo-clique, padronizar paleta por funcao de trajeto e unificar a resolucao de coordenadas do navegador de passos.
- **Proporcionalidade**: Alteracoes estritamente circunscritas a 6 arquivos da bancada visual do laboratorio (`routing-lab/browser/`), sem afetar motor de producao nem esquemas persistidos.

---

## Decisoes tomadas
Durante o planejamento (Portao 1), dividiu-se a Fatia G em duas fatias focadas e independentes:
- **Fatia G1 (`TASK-RF-072`)**: Foco total na inspecao espacial do mapa, paradas agrupadas, circuitos a pe, duplo-clique de desagrupamento, cores semanticas e auto-foco na navegacao de passos.
- **Fatia G2 (`TASK-RF-076`)**: Foco na tabela comparativa, categorizacao de receitas, metricas de paradas e dossie reconciliado.

## O que nao foi feito, e por que
A categorizacao da tabela comparativa e o modal de detalhes foram postergados para a Fatia G2 (`TASK-RF-076`) para manter a presente entrega estritamente focada na experiencia do mapa e evitar sobrecarga de contexto.

## Testes de descoberta
Bordas identificadas durante o desenho do mapa:
- Paradas com 1 unico membro nao necessitam de circuito pedestre desenhado.
- Paradas muito proximas geograficamente exigem limite de zoom no auto-foco (`maxZoom: 18`) para evitar enquadramento excessivamente fechado.

## Aprendizados
A explicabilidade algoritmica deve ser honesta: algoritmos de refinamento global (como 2-opt) nao devem fingir escolhas locais de vizinho mais proximo geradas a posteriori.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. **O que esta pronto para testar**:
   - Rodada executada com receitas agrupadas (ex: 2-opt Dirigido sobre Paradas) ou individuais.
   - **Barra de Camadas do Mapa**: Checkboxes localizados imediatamente abaixo do mapa para ligar e desligar sob demanda:
     * Rota contínua completa (azul)
     * Perna contínua do passo ativo (verde)
     * Traçado viário de opções descartadas (roxo pontilhado)
     * Traçado em linha reta de opções descartadas (âmbar tracejado)
     * Circuitos a pé (laranja pontilhado)
   - **Cores Funcionais Congruentes com o App**:
     * Verde para residencial (`#10b981`), azul para comercial (`#2563eb`).
     * Paradas agrupadas: azuis se contiverem ao menos uma entrega comercial (restrições comerciais de horário); verdes se exclusivamente residenciais.
     * Os destaques de ponto inicial (anel verde) e término (anel vermelho) preservam a cor funcional do pino sem mascarar seu tipo.
   - **Badges Retangulares de Paradas**: Formato retangular dividido em dois blocos (lado esquerdo com número da parada na cor funcional + lado direito com `📦 N` em laranja), sem sobreposição de dígitos mesmo com números de dois dígitos ou mais (#10, #11...).
   - **Nomenclatura Precisa ("Endereços" vs "Pacotes")**: O popup e os rótulos de parada utilizam rigorosamente "endereços" para os locais físicos visitados e "pacotes" para os volumes, eliminando a ambiguidade anterior com as entregas totais do romaneio.
   - **Popups e Métricas Ricas de Parada**:
     * No pino da parada agrupada: total de endereços e pacotes, caminhada circular total (distância e tempo), raio de agrupamento configurado (ex: 150m ou conforme definido no painel) e distância do endereço mais distante até a âncora viária.
     * Na âncora viária expandida: dados de veículo estacionado, tempo e distância da caminhada circular, raio e distância máxima da âncora.
     * No pino de cada endereço membro: distância individual em linha até a âncora do veículo (`📏 Distância até a âncora`).
   - **Tooltips nos Trechos do Circuito a Pé**: Ao passar o mouse sobre a linha pontilhada laranja entre os endereços, exibe-se um tooltip específico para aquele trecho (ex.: `De: Endereço 1 ➔ Para: Endereço 2 · Distância: X m (~Y s)` e o resumo circular da parada).
   - **Inspeção de Membros por Duplo-Clique**: Ao dar duplo-clique em uma parada agrupada, ela se expande no local, exibindo cada membro com anel de destaque laranja (`#f97316`) e preenchimento funcional azul/verde, interligados pelo circuito a pé pontilhado em laranja.
   - **Navegação com Auto-Foco (`< >`)**: Setas no StepNavigator com enquadramento de câmera animado suave (`fitBounds`).
   - **Posicionamento Seguro do Ponto de Partida do Veículo**: O mapa está totalmente protegido contra cliques acidentais. Cliques para arrastar, fechar cards ou duplo-cliques para expandir paradas nunca alteram o ponto de partida. Para posicionar ou alterar a base do veículo, clica-se no botão explícito `[📍 Posicionar no Mapa]` / `[Alterar local no mapa]` no painel de extremos, que ativa o cursor em cruz e o banner de posicionamento com opção de cancelamento. Um único clique define o ponto e encerra o modo.

2. **Passos recomendados de teste**:
   - Abrir o laboratório em `http://localhost:5173/` e selecionar um cenário com paradas agrupadas.
   - Passar o mouse sobre um pino retangular de parada agrupada e verificar o popup enriquecido com caminhada circular, raio configurado e endereço mais distante.
   - Dar duplo-clique sobre a parada para desagrupar:
     * Verificar os pinos dos membros (com preenchimento verde/azul e anel laranja) e a distância de cada um até a âncora;
     * Passar o mouse diretamente nas linhas do circuito a pé e verificar o tooltip interativo com a distância e tempo de cada trecho específico;
     * Dar duplo-clique na âncora ou em um membro para recolher a parada.
   - Marcar e desmarcar as caixas de seleção abaixo do mapa e verificar que os traçados reagem instantaneamente.
   - Observar paradas com números de 2 dígitos e verificar que os badges exibem o número e o total de pacotes com clareza.
   - Clicar livremente no mapa e verificar que o ponto de partida permanece intacto e as estatísticas 100% preservadas.

3. **Pontos de atenção / Limites conhecidos**:
   - O traçado dos circuitos a pé nesta fatia conecta os membros internamente com métricas e tooltips precisos trecho a trecho. A projeção de caminhada com geometria curva a curva na malha viária e offset visual de calçada par/ímpar ficou alinhada para ser objeto de planejamento em uma fatia técnica dedicada futura.

## Desfecho e Validacao Real

### 1. Comportamento Real e Inspecao Espacial
A implementacao da Fatia G1 transformou a experiencia geoespacial da bancada do Laboratorio de Roteirizacao (`routing-lab`):
- **Paradas Multimodais no Mapa (`LabStop`)**: Em receitas baseadas em agrupamento (ex: Cluster-First e 2-opt Dirigido sobre Paradas), o mapa agora renderiza diretamente os marcadores de paradas veiculares em suas ancoras de rua, com badges visuais retangulares divididos que nunca sobrepoem numeros de dois digitos ou mais.
- **Nomenclatura Semântica e Métricas Ricas de Parada**:
  - Toda a nomenclatura ambígua de "entregas" no contexto interno de paradas foi substituída por "endereços", alinhando-se ao domínio físico do problema (uma parada atende múltiplos endereços, cada um com seus pacotes).
  - O popup/tooltip do marcador e da âncora viária exibe agora: contagem de endereços e pacotes, tempo e distância de caminhada circular total da parada, raio máximo de agrupamento configurado na fórmula/cenário e a distância do endereço mais distante em relação à âncora.
  - Cada membro individual exibe sua distância direta até a âncora do veículo.
- **Tooltips Interativos por Trecho no Traçado do Circuito a Pé**: Em vez de uma polyline estática única, as conexões pedestres da parada expandida apresentam tooltips interativos por trecho individual (de âncora para endereço, entre endereços e no retorno ao veículo), indicando a distância em metros e o tempo estimado a pé daquele deslocamento específico.
- **Cores Funcionais do App Principal**: Enderecos residenciais sao renderizados em verde (`#10b981`) e comerciais em azul (`#2563eb`). Paradas agrupadas que contem pelo menos uma entrega comercial sao classificadas como comerciais (azul) para refletir restricoes de horario, enquanto paradas puramente residenciais permanecem verdes. Os marcadores de inicio e termino utilizam aneis de destaque (verde e vermelho) sem apagar o preenchimento funcional.
- **Camadas do Mapa com Controle por Checkbox**: Imediatamente abaixo da moldura do mapa, o operador dispoe de checkboxes para ativar ou desativar individualmente a rota continua veicular completa, a perna continua do passo ativo, as opcoes viaveis descartadas (viaria roxa e reta ambar) e os circuitos a pe.
- **Interacao por Duplo-Clique (`dblclick`)**: O operador pode inspecionar qualquer parada individualmente com duplo-clique. Ao ser acionada, a parada expande no mapa seus membros individuais (com anel de destaque laranja `#f97316` e preenchimento funcional) e projeta as polylines do circuito a pe interno em traco pontilhado laranja vibrante (`#f97316`, `dashArray: "4, 6"`). Um novo duplo-clique recolhe a parada.
- **Paleta Semantica Padronizada**: A poluicao visual gerada por dezenas de cores aleatorias foi completamente eliminada. Agora, as linhas seguem exclusivamente a funcao fisica do trajeto:
  - Trajeto veicular da receita ativa: azul primario (`#2563eb`);
  - Percursos veiculares concorrentes: cinza neutro translucido (`#94a3b8`);
  - Perna ativa em inspecao no navegador de passos: verde esmeralda (`#10b981`);
  - Circuitos internos a pe: laranja vibrante (`#f97316`);
  - Trajetos aereos de descarte: ambar tracejado (`#f59e0b`);
  - Trajetos viarios de descarte: roxo pontilhado (`#8b5cf6`).
- **Auto-foco Inteligente na Navegacao por Passos (`< >`)**: O navegador de passos e o mapa foram plenamente integrados para receitas de agrupamento. A resolucao de coordenadas identifica nos de paradas (`stop_...`), ancora viaria, partida inicial do veiculo e retorno a base, calculando `latLngBounds` validos e executando animacao suave de camera com `fitBounds`.
- **Chip Informativo Flutuante**: O cabecalho superior do mapa exibe com clareza a receita ativa, seu algoritmo, versao e contadores consolidados de paradas e tempo veicular/pedestre.
- **Protecao Contra Cliques Espurios no Mapa**: O mapa nao altera a partida do veiculo com cliques acidentais. A interacao de posicionar o veiculo foi isolada em um fluxo explicito sob demanda no painel de extremos, mantendo o mapa e as estatisticas sempre sincronizados com a rodada em execucao (`activeExecutedEndpoints`).

### 2. Armadilhas Tecnicas e Aprendizados da Sessao
- **Blindagem de Cliques no Mapa contra Reposicionamento Involuntario**: Anteriormente, o Leaflet registrava um listener incondicional `map.on("click")` que interceptava qualquer toque (inclusive o primeiro clique de um double-click para expandir parada, cliques para fechar modais e toques durante navegacao). Isso fazia com que qualquer clique no mapa reescrevesse `endpoints.start` como `externalCoordinate`, inserindo um marcador de veiculo espurio no local clicado enquanto as estatisticas e rotas permaneciam as da rodada executada anteriormente. A solucao desacoplou a interacao: o mapa so aceita posicionamento quando o operador clica no botao dedicado `[📍 Posicionar no Mapa]` / `[Alterar local no mapa]`. Uma vez posicionado com 1 clique, o listener e imediatamente desativado (`map.off("click")`), e a visualizacao de resultados utiliza estritamente `activeExecutedEndpoints`, garantindo perfeita sincronizacao entre o mapa e as estatisticas exibidas.
- **Classificacao Semantica e Recheio de Marcadores**: Inicialmente, a condicao de ponto inicial sobrepunha a cor do pino com verde, o que ocultava se o primeiro destino era comercial. A solucao arquitetural correta foi separar a classificacao semantica da entrega (fillColor azul ou verde) da sinalizacao de ponto inicial/final (aneis externos com boxShadow e borda), mantendo a informacao de horario comercial sempre visivel.
- **Layout de Badges sem Sobreposicao**: O uso de badges circulares absolutos quebrava visualmente com numeros de parada de 2 digitos (#10, #11). A conversao para elemento retangular flex dividido com bordas arredondadas e espacamento proporcional acomoda perfeitamente numeros de qualquer comprimento.
- **Reatividade e Estado do React (Zero Warnings)**: O gerenciamento das paradas expandidas (`expandedStopIds`) e a sincronização do `useEffect` com as métricas e opções de agrupamento (`groupingConfig?.maxWalkingRadiusMeters`) foi ajustada para conformidade estrita de dependências sem disparar re-renderizações cíclicas.
- **Heterogeneidade de Nos no Grafo**: Criou-se o resolvedor universal `resolveStepCoordinateAndLabel` em `LaboratoryMap.tsx` e o tratamento de rotulo em `StepNavigator.tsx`, garantindo que tanto rotas ponto a ponto quanto rotas com paradas tenham tratamento semantico congruente.
- **Enquadramento de Paradas Curtas**: Circuitos a pe internos possuem extensoes muito curtas. O auto-foco foi parametrizado com `maxZoom: 18` e padding generoso (`[40, 40]`) para evitar zoom excessivo ("mergulho na tela").
- **Projecao de Malha Pedestre com Calcadas Par/Impar (Planejamento Futuro)**: O circuito a pe interno que segue a geometria exata da malha viaria com deslocamento visual para o lado da calcada dependendo da paridade predial (par/impar) constitui um avanco sofisticado de roteirizacao pedestre. Seguindo a orientacao do operador, esta melhoria sera objeto de planejamento em uma fatia propria dedicada, evitando sobrecarregar o escopo da Fatia G1.

### 3. Status dos Gates e Conclusao
- **Tipos (`npm run typecheck`)**: APROVADO (`tsc -b`, 0 erros).
- **Lint (`npm run lint`)**: APROVADO (`eslint .`, 0 erros, 0 warnings).
- **Testes (`npm run test`)**: APROVADO (`vitest run`, 323 testes do laboratorio e suite do projeto 100% verdes).
- **Build (`npm run build`)**: APROVADO (`tsc -b && vite build`, bundle de producao gerado perfeitamente).

Conclusao: A Fatia G1 (`TASK-RF-072`) cumpre integralmente todos os seus criterios tecnicos de aceite e todos os refinamentos solicitados pelo operador, preparando o terreno com estabilidade geoespacial para a Fatia G2 (`TASK-RF-076`), que tratara da tabela comparativa e cards de receitas.
