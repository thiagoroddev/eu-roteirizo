# TASK-RF-054 · Fatia F: Explicabilidade algoritmica, navegacao passo a passo e trilha de decisoes no laboratorio

Plano de referencia: docs-mentor/rascunhos/2026-09-19--planejamento-laboratorio-roteirizacao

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

