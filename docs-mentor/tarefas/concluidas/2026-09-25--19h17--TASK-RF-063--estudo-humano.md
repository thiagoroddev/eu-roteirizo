# TASK-RF-063 · Avaliar caminhada atendimento e custos das paradas agrupadas

## 1. Identificação e Metadados
- **ID da Tarefa:** `TASK-RF-063`
- **Fatia de:** `TASK-RF-059` (Fatia 7 de 19 / Código Editorial C2)
- **Título:** Avaliar caminhada atendimento e custos das paradas agrupadas
- **Tipo:** RF | **Cerimônia:** Strict | **Perfil:** enxuto
- **Esforço:** Humano M / IA G
- **Origem / Requisito:** `RF-64`
- **Depende de:** `TASK-RF-061` (Fatia C1 — concluída), `TASK-BG-025`
- **Commit Base:** `2382688f0dc8f27a8fa1c06824ab422c92e106c6`

---

## 2. Contexto, Problema e Objetivos
### Contexto
Na Fatia C1 (`TASK-RF-061`), introduzimos o modelo de paradas (`LabStop`) e a importação do roteiro exportado do app (`eu-roteirizo/roteiro/v1`) como receita de referência imutável (`ExportedRouteReference`), com suas paradas e ponto de partida do veículo. Na Fatia H1 (`TASK-RF-062`), habilitamos a derivação de recortes comparáveis para isolar as entregas configuradas.

Contudo, até este momento o laboratório não possui um motor de avaliação física para paradas agrupadas:
- O avaliador legado (`core/evaluate.ts`) foi concebido apenas para percursos individuais onde cada entrega era uma parada separada.
- Não há cálculo de circuitos pedestres fechados dentro de um grupo (o entregador sai do veículo na âncora, visita os membros a pé e retorna ao veículo).
- Não há distinção entre o percurso a pé na malha viária/calçadas e o acesso fora da rede (do pino até o eixo viário, em ida e volta).
- Não há diferenciação entre tempo base por ponto de atendimento e tempo adicional por pacote extra (ex.: 2 pacotes na mesma casa adicionam tempo, mas não criam nova parada de carro).
- O roteiro exportado de referência humana não exibe suas métricas físicas completas (quilômetros de carro, quilômetros a pé, tempo de trânsito, tempo a pé e tempo total modelado).

### O Problema
1. O laboratório precisa de uma **régua física unificada** para avaliar tanto soluções individuais (onde cada parada é uma entrega / singleton) quanto soluções agrupadas (como o roteiro humano exportado ou heurísticas agrupadoras futuras), calculando as 5 parcelas canônicas:
   - Distância e tempo de veículo
   - Distância e tempo de caminhada
   - Tempo de atendimento no destinatário
   - Overhead por parada veicular (estacionamento/manobra)
   - Tempo total modelado da jornada
2. A ausência de um provedor local de caminhada (`localWalkingProvider`) que distinga percursos na rede viária, caminhos estimados e desconexões físicas gera imprecisão ou atalhos falsos.
3. Não há caracterização exata do perfil operacional de atendimento (tempo base por ponto + tempo adicional por pacote adicional).

### Objetivos
1. **Provedor Local de Caminhada (`providers/localWalkingProvider.ts`):**
   - Calcular circuitos e percursos a pé utilizando a malha viária/pedestre local.
   - Fornecer acesso fora da rede (distância do ponto até o nó de projeção viária) com semântica explícita de ida e volta.
   - Classificar proveniência e qualidade do caminho (`network`, `estimated`, `unavailable`).
2. **Avaliador Físico de Paradas Agrupadas (`core/evaluateGrouped.ts`):**
   - Avaliar uma partição de `LabStop` preservando todas as entregas do cenário.
   - Calcular percurso veicular entre âncoras de paradas consecutivas.
   - Calcular circuito pedestre fechado da âncora até cada membro e de volta à âncora (inclusive na última parada da rota veicular aberta).
   - Computar tempo de atendimento: base por ponto + adicional por pacote além do primeiro.
   - Computar overhead por parada veicular (estacionamento/manobra).
3. **Adaptador de Compatibilidade Individual (`core/evaluate.ts`):**
   - Garantir que as receitas individuais existentes passem pelo mesmo crivo físico (como partições de paradas unitárias / singletons), produzindo métricas comparáveis sob a mesma régua.
4. **Suporte a Extremos e Validação (`core/endpoints.ts`, `core/validation.ts`):**
   - Garantir que retornos ao veículo ou bases externas não dupliquem atendimento de entrega.
   - Sinalizar rotas com percursos indisponíveis como inválidas ou incompletas, sem atribuir distância zero a caminhos inexistentes.

---

## 3. Arquivos Envolvidos (`plano.muda`)

1. `__utilidades-back-office__/routing-lab/providers/localWalkingProvider.ts` (NOVO)
   - Motor de cálculo de percursos pedestres e acessos com proveniência e métricas físicas.
2. `__utilidades-back-office__/routing-lab/providers/localWalkingProvider.test.ts` (NOVO)
   - Testes unitários para cálculo na rede, desconexão, fallback estimado e qualidade.
3. `__utilidades-back-office__/routing-lab/core/evaluateGrouped.ts` (NOVO)
   - Avaliador canônico de paradas agrupadas (`LabStop`), circuitos fechados, atendimento e overhead.
4. `__utilidades-back-office__/routing-lab/core/evaluateGrouped.test.ts` (NOVO)
   - Testes unitários para fechamento de circuitos na âncora, contabilidade de pacotes, tempos de serviço e equivalência singleton.
5. `__utilidades-back-office__/routing-lab/core/evaluate.ts`
   - Atualização para compor com o avaliador unificado, mantendo retrocompatibilidade com receitas individuais.
6. `__utilidades-back-office__/routing-lab/core/evaluate.test.ts`
   - Testes de compatibilidade do avaliador individual com as 5 parcelas canônicas.
7. `__utilidades-back-office__/routing-lab/core/endpoints.ts`
   - Integração de extremos fixos e coordenadas externas com o modelo de paradas e pernas.
8. `__utilidades-back-office__/routing-lab/core/endpoints.test.ts`
   - Testes de extremos garantindo contagem única de serviço no retorno.
9. `__utilidades-back-office__/routing-lab/core/validation.ts`
   - Validação de integridade de paradas, circuitos pedestres e viabilidade física.
10. `__utilidades-back-office__/routing-lab/core/validation.test.ts`
    - Testes de validação de restrições rígidas de caminhada e percursos indisponíveis.
11. `__utilidades-back-office__/routing-lab/core/types.ts`
    - Tipos de pressupostos operacionais (`OperationalAssumptions`), detalhamento de parcelas de métricas e qualidade pedestre.

---

## 4. Critérios de Aceite Formais

1. `evaluateGrouped.test.ts > circuito fecha na âncora sem duplicar acesso ou atendimento`
   - O percurso pedestre inicia na âncora da parada, visita os membros e retorna obrigatoriamente à mesma âncora, somando acessos fora da rede e serviço uma única vez.
2. `localWalkingProvider.test.ts > distingue rede pedestre derivada, desconexão e estimativa`
   - Caminhos calculados sobre o grafo OSM recebem classificação de rede; nós desconectados geram indisponibilidade declarada, sem distância zero oculta.
3. `endpoints.test.ts > uma entrega com retorno conta serviço uma única vez`
   - Em rotas fechadas com retorno à origem, o ponto de partida não recebe atendimento duplo.
4. `validation.test.ts > indisponibilidade de percurso não satisfaz restrição rígida`
   - Restrições operacionais rígidas de tempo ou distância rejeitam rotas onde trajetos não puderam ser comprovados.
5. `evaluateGrouped.test.ts > perfil do app preserva unidades e pacotes adicionais sem apagar atendimento`
   - Atendimento modela tempo base por ponto + tempo adicional por pacote além do primeiro (ex.: base 120s + adicional 30s: 2 pacotes residenciais = 150s; duas unidades comerciais separadas = 240s).

---

## 5. Mérito Técnico e Alternativas Profissionais

- **Problema Canônico:** *Unified Vehicle-Pedestrian Cost Accounting and Stop Evaluation in Clustered Vehicle Routing Problems (Clustered VRP Evaluation Engine)*.
- **Alternativas Profissionais Consideradas:**
  1. **Prática 1: Avaliação por Distância Euclidiana Pura (Haversine-only Evaluation)**
     - *Pegaria o caso concreto?* Calcularia distâncias rápidas em linha reta para pedestres, mas ignoraria a malha real de ruas, barreiras físicas e acessos reais, gerando scores irreais.
     - *Custo:* Baixo em código, mas inaceitável para tomada de decisão operacional em rua.
  2. **Prática 2: Incorporação de Solvers Externos com Runtimes C++/Python (OR-Tools / VROOM / PyVRP)**
     - *Pegaria o caso concreto?* Solvers externos resolvem VRP com matrizes prontas, mas exigem serviços backend dedicados ou binários WebAssembly pesados, além de não modelarem nativamente circuitos de entrega pedestre porta-a-porta e entrega por unidade/pacote.
     - *Custo:* 3 a 4 semanas de arquitetura de wrappers, inviabilizando execução leve no navegador.
  3. **Prática Adotada: Régua Física Unificada em TypeScript Puro com Provedores Locais Desacoplados**
     - *Por que vence:* Mantém o laboratório 100% autônomo no navegador (Web Workers e PWA), garante integridade matemática e reprodutibilidade perfeita sem dependências externas.

---

## 6. Proporcionalidade e Riscos
- **Proporcionalidade:** Funções puras em TypeScript e testes automatizados detalhados. Zero dependências externas adicionadas.
- **Riscos e Mitigações:**
  - *Risco:* Inconsistência de métricas entre receitas individuais legadas e agrupadas.
  - *Mitigação:* `core/evaluate.ts` delega a medição para o mesmo motor físico tratando singletons como paradas unitárias.
  - *Risco:* Duplicação de tempo de acesso fora da rede.
  - *Mitigação:* Contabilidade explícita de ida e volta do pino ao eixo viário com asserções numéricas estritas nos testes.

---

## 7. Desfecho e Validação Real

### 7.1. Comportamento Real Observado
- **Provedor Pedestre Local (`LocalWalkingProvider`):** Opera sobre o grafo bidirecional derivado do OSM (RN-18), com distinção explícita de evidência de percurso: `network` (percurso comprovado na rede com nota `"derived-from-vehicle-not-certified"`), `unavailable` (desconexão viária/pedestre resultando em perna `missing` e distância/duração infinitas) e `estimated` (quando `fallbackOnUnreachable: true`).
- **Avaliador Canônico de Paradas Agrupadas (`evaluateGroupedSolution`):**
  - Calcula com rigor matemático as 5 parcelas físicas canônicas: (1) deslocamento veicular entre âncoras; (2) circuitos pedestres fechados dentro de cada parada (âncora $\rightarrow$ membros $\rightarrow$ âncora), inclusive na última parada da jornada; (3) acessos fora da rede (ida e volta entre pino e eixo viário); (4) atendimento detalhado por unidade de entrega e pacotes adicionais; (5) overhead operacional por parada veicular (estacionamento, manobra e desembarque).
  - Oráculo numérico do contrato validado em teste: 4 entregas e 6 pacotes totalizam rigorosamente 300s de atendimento tanto em 4 singletons quanto particionados em 2 paradas agrupadas, isolando a economia real no overhead de paradas (120s vs 60s) e na caminhada no circuito (59m / 59s a 1.0 m/s com 45m de rede e 14m de acesso fora da rede).
  - Equivalência singleton comprovada: parada com entrega única na âncora gera circuito viário nulo e contabiliza exatamente 16m / 16s de acesso fora da rede (8m de ida e 8m de volta).
  - Atendimento no perfil do app (`"app_profile"`) validado: preserva distinção entre múltiplos pacotes na mesma unidade residencial (base 120s + 1 extra de 30s = 150s) versus entregas em salas comerciais distintas (2 unidades de 120s = 240s).
- **Validação de Restrições Operacionais Rígidas (`validateOperationalConstraints`):**
  - Bloqueia e invalida rotas com percursos não comprovados na malha viária ou pedestre (`requireNetworkProven`) ou com pernas desconectadas (`unavailable`), impedindo que métricas aproximadas satisfaçam limites contratuais rígidos de distância a pé ou tempo total modelado.
- **Compatibilidade Retrógrada de `evaluateRoute`:**
  - Adaptador estendido com suporte a `OperationalAssumptions`, preservando 100% de compatibilidade com os parâmetros legados e passando ileso por toda a suíte de 220 testes do routing-lab.

### 7.2. Armadilhas Técnicas e Peculiaridades de Ambiente
- **Projeção no Grafo vs Desconexão Real:** O algoritmo `matchToGraph` busca a aresta viária mais próxima no plano cartesiano. Se um nó for isolado sem arestas próprias, ele é projetado para uma aresta de outro componente. Para certificar desconexão física genuína nos testes unitários, foi necessário criar um componente isolado contendo uma aresta própria desprovida de conexão com o restante da malha viária.
- **Fechamento de Circuito na Âncora:** O circuito pedestre sempre fecha na âncora veicular da parada, mesmo na última parada de uma rota veicular aberta, pois o entregador precisa retornar ao veículo após a entrega. Isso é desacoplado do retorno veicular do veículo à origem (controlado por `endpoints.end.kind === "returnToOrigin"`).
- **Padronização de Tipagem e Métricas:** `CanonicalRouteMetrics` expõe métricas consolidadas globais em segundos (`vehicleDistanceMeters`, `vehicleTravelSeconds`, `walkStreetMeters`, `estimatedAccessMeters`, `walkingSeconds`, `serviceSeconds`, `stopOverheadSeconds`, `totalModeledTimeSeconds`), enquanto `StopMetrics` preserva a visão interna de cada parada (`stopId`, `totalWalkMeters`, `totalStopSeconds`, `deliveryUnitCount`), evitando duplicidade conceitual.

### 7.3. Desfecho dos Gates e Conclusão
- **Critérios de Aceite:** Todos os 5 critérios foram executados com código de saída 0 e registrados no CLI do Mentor via `node mentor.mjs task criterio TASK-RF-063 <n>`.
- **Gates do Produto (`node mentor.mjs task gates TASK-RF-063`):**
  - `tipos` (`npm run typecheck`): APROVADO (10.2s)
  - `lint` (`npm run lint`): APROVADO (19.0s)
  - `testes` (`npm run test`): APROVADO (180.3s)
  - `build` (`npm run build`): APROVADO (34.6s)
- **Integridade Referencial (`node mentor.mjs verificar`):** APROVADO sem nenhuma quebra de marcadores, tetos de texto ou links.
- **Status:** Execução técnica concluída com êxito, pronta para submissão ao Portão 2.
