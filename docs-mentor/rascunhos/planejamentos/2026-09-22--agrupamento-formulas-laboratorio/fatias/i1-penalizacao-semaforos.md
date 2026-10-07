# I1b · Configuração Avançada do Valhalla, Semáforos, UI Explicativa e Dossiê Completo — TASK-RF-083

> **Requisito:** RF-70  
> **Fatia do Épico:** TASK-RF-059 (Fatia I1b)  
> **Cerimônia:** Standard · **Esforço:** M (Humano) / G (IA)  
> **Dependência Concluída:** TASK-RF-084 (Integração inicial do Valhalla local)  
> **Status:** Plano técnico pronto para o Portão 1 (aguardando priorização e início formal).

---

## 1. Problema e Objetivos

A `TASK-RF-084` integrou com sucesso o Valhalla local no laboratório de rotas (`__utilidades-back-office__/routing-lab/`), viabilizando matrizes de alta performance ($O(1)$) e geometrias viárias reais nas curvas do mapa. Contudo, parâmetros cruciais de modelagem viária e urbana permanecem fixos nos padrões nativos do Valhalla ou desprovidos de controles gráficos na bancada:
* `top_speed` veicular (velocidade máxima cortada para entregas urbanas);
* `traffic_signal_penalty` (tempo de retenção por cruzamento com semáforo);
* `maneuver_penalty` (tempo de perda em conversões, esquinas e retornos);
* `use_highways`, `use_tolls` e `service_penalty` (preferências viárias);
* `step_penalty` e `crossing_penalty` (esforço e travessias pedestres).

Além disso, os cards de comparação de rodada e o Dossiê Analítico precisam exibir o detalhamento de todos esses fatores operacionais ativos, para auditoria transparente dos cálculos.

**Objetivo desta fatia (TASK-RF-083 / I1b):**
1. **Modelagem de Parâmetros Avançados:** Estender `OperationalAssumptions` com o contrato tipado `ValhallaAdvancedOptions`.
2. **Interface Gráfica Explicativa (UI):** Criar modal/painel de configuração avançada no padrão dos componentes existentes (`FormulaHelp` / `FormulaEditorModal`), com ícones descritivos e textos de ajuda contextual para cada opção.
3. **Propagação aos Provedores:** Repassar as opções para as chamadas `/sources_to_targets` e `/route` nos provedores veicular e pedestre do Valhalla.
4. **Transparência em Cards e Dossiês:** Atualizar `ComparisonTable.tsx` e `exportReport.ts` para documentar cada parâmetro efetivo, penalidades de semáforo e premissas aplicadas.
5. **Decisão por Tempo nas Receitas Individuais:** Alinhar receitas individuais para ponderar os custos reais de tempo viário.

---

## 2. Nome Canônico e Alternativas

* **Problema Canônico:** *Configurable Costing Options with Contextual Help and Transparent Audit Reporting for Routing Engines*.
* **Solução Proposta (Recomendada):** Estender o estado de premissas da bancada com opções de custo do Valhalla, persistência no `localStorage`, repasse via Web Worker e renderização de painel com componentes de auxílio cognitivo (ícones com descrições operacionais).
* **Alternativas Avaliadas:**
  * *Configuração apenas via arquivo JSON ou CLI:* Descartada, pois o usuário opera e compara as receitas interativamente na interface web do laboratório.
  * *Campos livres sem validação ou ajuda:* Descartada, pois opções do Valhalla exigem limites numéricos seguros (ex.: `top_speed` entre 10 e 120 km/h, fatores entre 0.0 e 1.0) e demandam explicação clara do impacto no score.

---

## 3. O que muda, arquivo por arquivo

Todos os arquivos estão restritos a `__utilidades-back-office__/routing-lab/`. **Nenhum arquivo de produção em `src/` é modificado.**

| # | Arquivo | Ação | Descrição |
|---|---|---|---|
| 1 | `core/types.ts` | **ALTERAR** | Adicionar interface `ValhallaAdvancedOptions` e integrá-la a `OperationalAssumptions`. |
| 2 | `providers/valhallaProvider.ts` | **ALTERAR** | Repassar `costing_options.auto` e `costing_options.pedestrian` para `sourcesToTargets`, `route` e `multiRoute`. |
| 3 | `providers/valhallaProvider.test.ts` | **ALTERAR** | Testes cobrindo envio de `top_speed`, penalidades de semáforo e manobra nas requisições. |
| 4 | `browser/components/ValhallaConfigModal.tsx` | **NOVO** | Modal de configuração avançada com inputs tipados, sliders, ícones explicativos (`CircleHelp`) e textos didáticos sobre cada parâmetro. |
| 5 | `browser/components/RunControls.tsx` | **ALTERAR** | Botão/ícone de engrenagem ao lado do seletor "Valhalla (Local)" para abrir as configurações avançadas. |
| 6 | `browser/components/ComparisonTable.tsx` | **ALTERAR** | Expandir o detalhamento do card de comparação para exibir as premissas avançadas ativas do motor. |
| 7 | `core/exportReport.ts` | **ALTERAR** | Adicionar subseção no Dossiê Analítico detalhando a tabela completa de `costing_options` do Valhalla aplicadas na rodada. |
| 8 | `core/exportReport.test.ts` | **ALTERAR** | Testes garantindo que o relatório Markdown e JSON contém os parâmetros avançados. |
| 9 | `browser/LaboratoryPage.tsx` | **ALTERAR** | Gerenciamento de estado das opções avançadas, persistência e repasse para o Worker. |
| 10 | `node/run.ts` | **ALTERAR** | Suporte a argumentos CLI para as opções avançadas (ex.: `--top-speed`, `--traffic-signal-penalty`). |

---

## 4. Critérios de Aceite Propostos

| # | Critério | Verificação Automatizada |
|---|---|---|
| **C1** | Provedor repassa `top_speed`, `maneuver_penalty` e `traffic_signal_penalty` no payload HTTP de `sources_to_targets` e `/route`. | `providers/valhallaProvider.test.ts` |
| **C2** | Modal de configuração renderiza todos os campos de veículo e pedestre com ícones de ajuda explicativos e validação de limites. | `browser/components/ValhallaConfigModal.test.tsx` |
| **C3** | Alteração de premissas avançadas na UI reflete nas requisições do Web Worker sem necessidade de recarregar a página. | `browser/lab.worker.test.ts` |
| **C4** | Dossiê Analítico exportado documenta todos os parâmetros do Valhalla na Seção 2 de variáveis de cálculo. | `core/exportReport.test.ts` |
| **C5** | Card de comparação na bancada exibe badge e tooltip com as opções ativas do motor na tentativa selecionada. | `browser/components/ComparisonTable.test.tsx` |
| **C6** | CLI `node/run.ts` aceita flags de configuração avançada com paridade de comportamento em relação ao Worker. | `node/run.test.ts` |

---

## 5. Roteiro de Validação Manual Sugerido

1. Abrir o Laboratório com o Valhalla ativo e clicar no botão de configuração avançada do motor (ícone de engrenagem/ajustes).
2. Alterar o `top_speed` para 30 km/h e aumentar `traffic_signal_penalty` para 15s.
3. Passar o mouse / clicar nos ícones de interrogação/ajuda para verificar se a explicação de cada variável é clara e correta.
4. Executar uma rodada e verificar no card de comparação se as opções aparecem documentadas.
5. Exportar o Dossiê Analítico e conferir a tabela completa de variáveis de cálculo do Valhalla.
