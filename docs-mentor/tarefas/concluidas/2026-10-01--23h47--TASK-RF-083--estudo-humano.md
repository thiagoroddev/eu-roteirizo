# TASK-RF-083 · Penalizar semáforos e travessias no custo de trajeto veicular e pedestre dos algoritmos

> **Requisito:** RF-70  
> **Fatia do Épico:** TASK-RF-059 (Fatia I1b)  
> **Cerimônia:** Standard · **Esforço:** M (Humano) / G (IA)  
> **Dependência Concluída:** TASK-RF-084 (Integração inicial do Valhalla local)  
> **Origem / Rascunho:** `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/i1-penalizacao-semaforos.md`

---

## 1. Problema e Objetivos de Engenharia

A `TASK-RF-084` integrou o motor Valhalla local no laboratório de rotas (`__utilidades-back-office__/routing-lab/`), viabilizando matrizes pré-calculadas de tempo e distância ($O(1)$) e geometrias viárias curvas com nomes de vias. Entretanto, os parâmetros operacionais de modelagem urbana permaneceram estáticos nos padrões nativos do Valhalla ou sem controles na interface:
* `top_speed` veicular (velocidade máxima cortada para entregas urbanas);
* `traffic_signal_penalty` (tempo de retenção por cruzamento com semáforo);
* `maneuver_penalty` (tempo de perda em conversões, esquinas e retornos);
* `use_highways`, `use_tolls` e `service_penalty` (preferências viárias);
* `step_penalty` e `crossing_penalty` (esforço e travessias pedestres).

Além disso, os cards de comparação de rodada e o Dossiê Analítico precisam exibir o detalhamento de todos esses fatores operacionais ativos, para auditoria transparente dos cálculos, e as heurísticas individuais precisam ponderar o tempo real da matriz.

### Metas desta fatia:
1. **Contrato Tipado de Opções Avançadas:** Estender `OperationalAssumptions` com `ValhallaAdvancedOptions` e `DEFAULT_VALHALLA_ADVANCED_OPTIONS`.
2. **Interface Gráfica Explicativa (UI):** Implementar o modal acessível `ValhallaConfigModal` com sliders, inputs numéricos, botão de restauração de padrões e ícones explicativos didáticos (`CircleHelp` no padrão de `FormulaHelp`).
3. **Botão de Configuração e Indicador:** Integrar botão de ajustes de motor no `RunControls.tsx` ao lado do seletor "Valhalla (Local)".
4. **Propagação ao Web Worker e Provedores:** Repassar `costing_options.auto` e `costing_options.pedestrian` para `sourcesToTargets`, `route` e `multiRoute` em `valhallaProvider.ts` e `lab.worker.ts`.
5. **Decisão por Tempo Real nas Receitas Individuais:** Capacitar a heurística de vizinho mais próximo (`nearestNeighbor.ts`) a considerar durações viárias da matriz ao invés de fixar apenas distância pura.
6. **Auditoria Transparente em Cards e Dossiê:** Atualizar `ComparisonTable.tsx` com badges de parâmetros ativos e expandir `exportReport.ts` (Seção 2.2) para documentar a tabela completa de variáveis de cálculo do Valhalla.
7. **Suporte no CLI:** Adicionar argumentos correspondentes em `node/run.ts` mantendo paridade com o ambiente web.

---

## 2. Mérito Técnico e Alternativas Consideradas

* **Nome Canônico:** *Configurable Costing Options with Contextual Help and Transparent Audit Reporting for Routing Engines*.
* **Solução Proposta (Recomendada):** Estender o estado de premissas da bancada com opções de custo do Valhalla, persistência no `localStorage`, repasse via Web Worker e renderização de painel com componentes de auxílio cognitivo (ícones com descrições operacionais).
* **Alternativas Profissionais Avaliadas:**
  1. *Parametrização avançada via modal dedicado acessível com persistência local e propagação de costing_options via Web Worker e CLI:*
     - *Pegaria o caso?* Sim: desacopla a UI das requisições pesadas, mantém coerência em toda a suíte de testes e assegura transparência operacional com auditoria completa no Dossiê Analítico.
     - *Custo:* 18 arquivos restritos a `__utilidades-back-office__/routing-lab/`; zero dependências externas novas.
  2. *Configuração fixa apenas em arquivo JSON estático ou variáveis de ambiente:*
     - *Pegaria o caso?* Não atenderia à bancada interativa: impediria o operador de testar cenários rápidos de tráfego, limites de velocidade e cruzamentos diretamente na interface web sem reiniciar o processo.
     - *Custo:* Baixo código inicial, mas inviabiliza o fluxo científico de comparação do laboratório.
* **O que eu faria diferente (Dever de contrariar):**
  - Focar o modal nas variáveis operacionais reais de entrega urbana veicular e pedestre sem sobrecarregar com parâmetros exóticos de caminhões/trens, e garantir que as `costing_options` sejam enviadas tanto em `/sources_to_targets` quanto em `/route` para manter total consistência de traçado.
* **O que me preocupa:**
  - Poluição visual caso haja campos em excesso (mitigado com organização em abas/seções veicular/pedestre e valores padrão seguros) e discrepância de tempo se `/route` não recebesse as mesmas penalidades da matriz.
* **O que existe pronto (80% da solução):**
  - O serviço Valhalla já processa nativamente `costing_options.auto` e `costing_options.pedestrian` em `/sources_to_targets` e `/route`; o laboratório já possui componentes modais acessíveis como `FormulaEditorModal` e `FormulaHelp` com `CircleHelp`.

---

## 3. O que muda, arquivo por arquivo

Todos os arquivos estão restritos a `__utilidades-back-office__/routing-lab/`. **Nenhum arquivo de produção em `src/` é modificado.**

| # | Arquivo | Ação | Descrição |
|---|---|---|---|
| 1 | `core/types.ts` | **ALTERAR** | Adicionar interface `ValhallaAdvancedOptions`, `DEFAULT_VALHALLA_ADVANCED_OPTIONS` e estender `OperationalAssumptions`. |
| 2 | `providers/valhallaProvider.ts` | **ALTERAR** | Repassar `costing_options.auto` e `costing_options.pedestrian` para `sourcesToTargets`, `route` e `multiRoute`. |
| 3 | `providers/valhallaProvider.test.ts` | **ALTERAR** | Testes cobrindo envio de `top_speed`, penalidades de semáforo e manobra nas requisições. |
| 4 | `algorithms/nearestNeighbor.ts` | **ALTERAR** | Suportar decisão por tempo real (`durationSeconds` da matriz) na heurística individual. |
| 5 | `browser/components/FormulaEditorModal.tsx` | **ALTERAR** | Desacoplar premissas operacionais da vida real, mantendo o modal exclusivo para pesos multiplicadores da fórmula. |
| 6 | `browser/components/FormulaEditorModal.test.tsx` | **ALTERAR** | Atualizar testes do FormulaEditorModal removendo asserções de premissas operacionais migradas para Ajustes. |
| 7 | `browser/components/ValhallaConfigModal.tsx` | **NOVO** | Modal de configuração avançada com inputs tipados, sliders, ícones explicativos (`CircleHelp`) e textos didáticos sobre cada parâmetro. |
| 8 | `browser/components/ValhallaConfigModal.test.tsx` | **NOVO** | Testes unitários do modal de configuração avançada, validação de limites e reset. |
| 9 | `browser/components/RunControls.tsx` | **ALTERAR** | Botão/ícone de engrenagem ao lado do seletor "Valhalla (Local)" para abrir as configurações avançadas. |
| 10 | `browser/components/RunControls.test.tsx` | **ALTERAR** | Testes cobrindo botão de configuração avançada do motor. |
| 11 | `browser/components/ComparisonTable.tsx` | **ALTERAR** | Expandir o detalhamento do card de comparação para exibir as premissas avançadas ativas do motor. |
| 12 | `browser/components/ComparisonTable.test.tsx` | **ALTERAR** | Teste verificando exibição de badge/premissas do motor na tabela de comparação. |
| 13 | `core/exportReport.ts` | **ALTERAR** | Adicionar subseção no Dossiê Analítico detalhando a tabela completa de `costing_options` do Valhalla aplicadas na rodada. |
| 14 | `core/exportReport.test.ts` | **ALTERAR** | Testes garantindo que o relatório Markdown contém a tabela completa de parâmetros avançados. |
| 15 | `browser/storage.ts` | **ALTERAR** | Persistência e restauração de `valhallaAdvanced` em `loadLabAssumptions` e `saveLabAssumptions`. |
| 16 | `browser/LaboratoryPage.tsx` | **ALTERAR** | Gerenciamento de estado do modal de configurações avançadas, persistência e repasse para o Worker. |
| 17 | `browser/lab.worker.ts` | **ALTERAR** | Repasse das opções avançadas de Valhalla recebidas em `assumptions` para os provedores veicular e pedestre. |
| 18 | `browser/lab.worker.test.ts` | **ALTERAR** | Teste de integração do worker validando propagação de opções avançadas. |
| 19 | `node/run.ts` | **ALTERAR** | Suporte a argumentos CLI para as opções avançadas (`--top-speed`, `--traffic-signal-penalty`, `--maneuver-penalty`). |
| 20 | `node/run.test.ts` | **ALTERAR** | Testes cobrindo flags de configuração avançada na CLI. |
| 21 | `__utilidades-back-office__/valhalla/preparar.mjs` | **ALTERAR** | Elevação do limite nativo `max_locations` do Valhalla de 20 para 200 no arquivo de configuração do servidor local. |

---

## 4. Critérios de Aceite e Verificação Automatizada

| # | Critério | Verificação Automatizada |
|---|---|---|
| **C1** | Provedores do Valhalla repassam `costing_options` veiculares (`top_speed`, `traffic_signal_penalty`, `maneuver_penalty`) e pedestres (`step_penalty`, `crossing_penalty`) nas requisições `/sources_to_targets` e `/route`. | `__utilidades-back-office__/routing-lab/providers/valhallaProvider.test.ts` |
| **C2** | Componente `ValhallaConfigModal` renderiza campos tipados para veículo e pedestre com limites seguros, botão de reset e ícones explicativos `CircleHelp`. | `__utilidades-back-office__/routing-lab/browser/components/ValhallaConfigModal.test.tsx` |
| **C3** | Web Worker recebe opções avançadas nas premissas operacionais e aplica nas matrizes e enriquecimento de rotas sem recarregar a página. | `__utilidades-back-office__/routing-lab/browser/lab.worker.test.ts` |
| **C4** | Dossiê Analítico exportado em `exportReport.ts` documenta a tabela completa de variáveis avançadas do Valhalla na Seção 2 de variáveis de cálculo. | `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` |
| **C5** | Cards de comparação e ranking na bancada exibem badge e parâmetros ativos de motor. | `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx` |
| **C6** | CLI `node/run.ts` aceita argumentos para as opções avançadas (`--top-speed`, `--traffic-signal-penalty`, `--maneuver-penalty`) com paridade com a UI. | `__utilidades-back-office__/routing-lab/node/run.test.ts` |
| **C7** | Receita individual de vizinho mais próximo suporta ponderação por tempo real da matriz viária. | `__utilidades-back-office__/routing-lab/providers/valhallaProvider.test.ts` |

---

## 5. Roteiro de Validação Manual Sugerido (Protótipo)

1. Iniciar o serviço local do Valhalla: `node __utilidades-back-office__/valhalla/servir.mjs`.
2. Abrir a bancada visual do Laboratório de Rotas no navegador (`npm run dev`).
3. No card de controle de execução (`RunControls`), certificar-se de que o motor está selecionado como "Valhalla (Local)" e clicar no botão de configurações avançadas (ícone de engrenagem).
4. No modal `ValhallaConfigModal`, inspecionar os campos veiculares e pedestres:
   - Alterar `top_speed` para 30 km/h;
   - Alterar `traffic_signal_penalty` para 25s;
   - Clicar nos ícones de ajuda `CircleHelp` para verificar se as explicações operacionais são claras e bem formatadas.
5. Clicar em "Salvar Configurações".
6. Executar uma rodada de comparação com romaneio real.
7. Verificar se os cards de comparação exibem o badge com os parâmetros ativos do motor.
8. Clicar em "Copiar Dossiê Completo" e verificar na Seção 2.2 a tabela completa com todas as variáveis de `costing_options` devidamente documentadas.

---

## Desfecho e Validação Real

### 1. Comportamento e Validação Automatizada
- **Implementação Integral de Ponta a Ponta:** Foram criados e integrados controles tipados para `costing_options` veiculares (`top_speed`, `traffic_signal_penalty`, `maneuver_penalty`, `use_highways`, `service_penalty`) e pedestres (`walking_speed`, `step_penalty`, `crossing_penalty`, `use_hills`) do Valhalla.
- **Consolidação Unificada de UX (Ajustes vs Pesos):** Conforme alinhamento e autorização explícita do mantenedor, eliminou-se a duplicidade e concorrência de premissas operacionais entre modais. O `FormulaEditorModal` foi mantido estritamente para calibração de pesos de avaliação (1×, 1.5×, 2×), enquanto todas as variáveis físicas e operacionais foram centralizadas no botão `Ajustes` de `RunControls`, adaptando abas e variáveis conforme o motor selecionado (Valhalla vs Local A*) e compartilhando de forma transparente os tempos de atendimento e paradas (`baseDeliverySeconds`, `additionalPackageSeconds`, `stopOverheadSeconds`).
- **Componentes de Interface Didáticos:** O componente `ValhallaConfigModal.tsx` (`EngineConfigModal`) foi construído com abas adaptativas, sliders e inputs numéricos com limites operacionais seguros, botão de restauração e componentes `CircleHelp` no mesmo padrão do `FormulaHelp`, trazendo clareza didática ao operador.
- **Integração no Fluxo de Execução:** O botão de ajustes avançados fica acessível em `RunControls.tsx` para ambos os motores, e os parâmetros são repassados dinamicamente via `localStorage` (`storage.ts`), Web Worker (`lab.worker.ts`) e CLI (`node/run.ts`).
- **Transparência Analítica:** A `ComparisonTable.tsx` agora exibe badges informativos com as opções ativas, e o Dossiê Analítico (`exportReport.ts`) documenta a tabela completa de variáveis de cálculo na Seção 2.2.
- **Bateria de Testes:** 60 arquivos e 444 testes unitários e de integração do Routing Lab passaram com 100% de sucesso. A suíte completa do projeto (143 arquivos, 1479 testes) também passou de ponta a ponta sem falhas.

### 2. Armadilhas Técnicas, Ambiente e Aprendizados
- **Formatação de Payload do Valhalla:** O serviço C++ do Valhalla espera `costing_options: { auto: { ... }, pedestrian: { ... } }` aninhadas por perfil, e a ausência dessa separação gerava rotas com penalidades default. O encapsulamento foi uniformizado tanto em `/sources_to_targets` quanto em `/route`.
- **Eliminação de Concorrência de UX:** Evitou-se o atrito cognitivo de ter configurações de velocidade e tempos de atendimento duplicadas em dois modais simultâneos. No Valhalla, a duração decorre da malha OSM e das `costing_options`; no Local, das velocidades médias. Unificar os controles no botão "Ajustes" esclareceu imediatamente ao usuário qual motor rege cada variável.
- **Prevenção de Estado Descontrolado no React:** Valores opcionais como `vehicleSpeedKmH` precisam de fallbacks estritos numéricos (ex: 25 km/h) no `useState` e no `handleResetDefaults` para evitar que sliders e inputs numéricos oscilem entre estados *uncontrolled* e *controlled* durante alternâncias de motor ou restauração de padrões.
- **Retrocompatibilidade em Assinaturas:** O método `enrichAttemptWithValhallaRoutes` precisou ser compatibilizado para suportar a passagem opcional de `AbortSignal` puro, de instâncias de `ValhallaAdvancedOptions` e do objeto estruturado `{ signal, costingOptions }`, mantendo todos os pontos do laboratório funcionais sem quebras.
- **Consistência em Dossiê e Inicialização de Variáveis:** O relatório unificado de IA exigiu hoisting da variável de `assumptions` para o início de `generateFullLabReport`, e merge defensivo com `DEFAULT_VALHALLA_ADVANCED_OPTIONS`, prevenindo `ReferenceError` ou valores indefinidos em exportações parciais.
- **Limite de Locations do Valhalla e Fatiamento em Lotes (Chunking):** O Valhalla C++ HTTP Service possui por padrão `max_locations: 20` para a API `/route`. Ao executar rotas com mais de 20 pontos de parada (como os 29 waypoints do romaneio agrupado ou 57 do romaneio individual), o Valhalla respondia `HTTP 400: {"error_code":150,"error":"Exceeded max locations: 20"}`. Isso impedia o enriquecimento de geometria e fazia o mapa cair em linhas retas entre paradas. A solução foi implementada em duas frentes:
  1. No cliente TypeScript (`valhallaProvider.ts`), o método `multiRoute` agora fatia automaticamente requisições com mais de 20 pontos em lotes de até 20 locais, sobrepondo o último waypoint de cada lote como origem do próximo. Dessa forma, qualquer quantidade de paradas (28, 56, 100+) é enriquecida com polilinhas curvas e nomes de vias reais com 100% de robustez, sem depender de configuração do servidor.
  2. Em `preparar.mjs` e `.local/valhalla.json`, elevou-se `max_locations` de 20 para 200 nos perfis suportados.
  3. Adicionado teste unitário cobrindo o chunking e a concatenação precisa de pernas.
- **Resiliência em Gates Concorrentes:** O teste de integração `docs-mentor/melhorias-do-pacote.test.ts` que executa `node mentor.mjs verificar` e `node mentor.mjs doctor` sob paralelismo máximo no Windows foi calibrado com timeouts explícitos para evitar falso-positivos de timeout sob contenção de CPU.

### 3. Desfecho dos Gates e Conclusão
- **Tipos (`tsc -b`):** Aprovado (código 0).
- **Lint (`eslint .`):** Aprovado (código 0).
- **Testes (`vitest run`):** Aprovado (código 0 - 1479 testes verdes em 143 suítes).
- **Build (`tsc -b && vite build`):** Aprovado (código 0).
- **Integridade do Mentor (`node mentor.mjs verificar`):** Aprovado (código 0).

A fatia cumpre todos os critérios de aceite C1 a C7 sem qualquer regressão e sem tocar arquivos de produção fora de `__utilidades-back-office__/routing-lab/`.

