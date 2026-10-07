# TASK-BG-034 · Controle e Edição Interativa de Romaneio no Mapa com Poda de Entregas e Substituição de Sintéticos

> **Tipo:** Bug / Melhoria Estrutural de Usabilidade (BG)  
> **Cerimônia:** Standard · **Esforço:** M (Humano) / G (IA)  
> **Origem / Rascunhos:** `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/j1-limite-de-entregas.md`  
> **Artefato de Referência:** Captura de tela do operador evidenciando o seletor sintético atual e direcionamento explícito para edição visual no mapa.

---

## 1. Problema e Objetivos de Engenharia

O card 1 do laboratório ("1. Cenário e Entregas") possui atualmente um seletor `<select>` que oferece cenários sintéticos senoidais matemáticos (`syntheticScenarios.ts`) que ignoram a linha de costa e a topologia urbana, gerando pontos no mar ou na Lagoa. Além disso, uma lista textual de entregas é inútil para o operador decidir o que podar ou simular: para experimentos científicos e operacionais de rotas, é imperativo **ver onde o ponto está geograficamente no mapa**.

Conforme o direcionamento estratégico do mantenedor, a tarefa foi evoluída para fornecer **controle total e edição visual interativa do romaneio diretamente sobre o mapa**, permitindo navegar ponto a ponto, inspecionar cada endereço em sua posição geográfica real, podar/remover entregas indesejadas (ou reintegrá-las) e salvar automaticamente uma cópia editada do romaneio que passa a ser a base ativa de todas as rodadas da bancada.

### Metas desta fatia:
1. **Modo de Edição Interativa no Mapa (`isEditingScenario`):** Botão "Editar Romaneio no Mapa" no `ScenarioEditor.tsx` que redireciona o operador para a visualização cartográfica com ferramentas ativas de poda e navegação.
2. **Card Flutuante de Edição no Mapa (`ScenarioMapEditor`):** Componente posicionado estrategicamente na mesma área nobre do `LegInspector` (canto inferior esquerdo sobreposto ao mapa), oferecendo:
   - Navegação sequencial `<` e `>` entre as entregas (`#X de Y`) com centralização suave automática (`panTo`) no mapa;
   - Seleção interativa por toque/clique direto em qualquer pino do mapa;
   - Botão de alternância **"Remover da Rota"** ↔ **"Reintegrar na Rota"** para cada entrega;
   - Atalhos rápidos de poda ("Manter apenas as primeiras 5, 10, 15, 30 entregas");
   - Resumo em tempo real: `N ativas de T (X removidas)`.
3. **Destaque Visual Cartográfico em Tempo Real:** No modo de edição, os pinos removidos/podados ganham destaque visual imediato em **vermelho** (ícone/marcador com cor vermelha e opacidade reduzida), permitindo ao operador ver a distribuição espacial do corte na cidade com total clareza.
4. **Geração e Substituição Automática de Cópia Editada:**
   - Botão **"Salvar Romaneio Editado"**: deriva um novo `Scenario` com as entregas ativas, salvando-o com nome descritivo (ex.: `${nome} (Editado - ${N} paradas)`).
   - O novo romaneio **substitui o anterior automaticamente** no estado ativo da bancada, pronto para rodar todas as heurísticas e matrizes imediatamente sem necessidade de exportar ou reimportar.
   - O romaneio editado é persistido no armazenamento local (`storage.ts` / IndexedDB).
   - Botão **"Cancelar Edição"** que descarta alterações e retorna ao romaneio original intacto.
5. **Eliminação dos Cenários Sintéticos Senoidais da Interface:** O dropdown sintético do `ScenarioEditor.tsx` é removido e o estado inicial da página adota um romaneio realista em vias de Copacabana/Ipanema (`demoScenario.ts`) caso não haja sessão salva.
6. **Correção de Defeitos Vizinhos:**
   - Interpolação dinâmica de variáveis `${plannedDeliveryCount}` e `${universeDeliveryCount}` em `ComparisonScopeControls.tsx` (eliminando os números fixos "29" e "43").
   - Limpeza de contagens duplicadas no título de cenário ativo.
   - Reversão defensiva para partida livre (`free`) caso um ponto fixado anteriormente seja removido na edição.

---

## 2. Mérito Técnico e Alternativas Consideradas

* **Nome Canônico:** *Interactive Map-Based Dataset Pruning and Route Editing for Routing Benchmarks*.
* **Solução Proposta (Recomendada):** Implementar o card flutuante `ScenarioMapEditor` sobre o mapa ocupando o slot de overlay do `LegInspector`, integrando navegação sequencial `< >`, seleção direta por clique nos pinos, marcação em vermelho para pontos podados e geração de subcenário imutável salvo automaticamente via `deriveScenarioSubset`.
* **Alternativas Profissionais Avaliadas:**
  1. *Editor Cartográfico Interativo Flutuante no Mapa (Recomendada):*
     - *Pegaria o caso?* Sim: atende perfeitamente à necessidade do operador de ver a localização geográfica do ponto antes de podá-lo, reaproveita o espaço de tela já consagrado pelo `LegInspector` e substitui o cenário em tempo de execução sem fricção de export/import.
     - *Custo:* ~11 arquivos restritos a `__utilidades-back-office__/routing-lab/`; zero dependências novas.
  2. *Editor Modal ou Tabela Textual com Checkboxes:*
     - *Pegaria o caso?* Não: conforme salientado pelo usuário, uma lista textual é inútil para saber quais pontos devem ser removidos sem a referência visual do mapa urbano.
     - *Custo:* Baixo código, mas rejeitado pelo mantenedor por falhar na usabilidade essencial.
* **O que eu faria diferente (Dever de contrariar):**
  - Manter o romaneio base original sempre acessível (botão "Restaurar Romaneio Original" ou histórico de cenários) para que edições agressivas possam ser revertidas a qualquer momento sem perder o arquivo bruto carregado.
* **O que me preocupa:**
  - Se um ponto removido for justamente o ponto de partida fixado pelo operador. **Mitigação:** Ao salvar a edição, o sistema valida os extremos; se o início fixado estiver entre os excluídos, reverte suavemente para partida livre (`free`), registrando aviso não bloqueante.
* **O que existe pronto (80% da solução):**
  - O Leaflet e o `LaboratoryMap` já possuem renderização de pinos e suporte a clique (`onPinClick`); `core/comparisonScope.ts` já implementa `deriveScenarioSubset` com validação de subconjunto imutável.

---

## 3. O que muda, arquivo por arquivo

Todos os arquivos estão restritos a `__utilidades-back-office__/routing-lab/`. **Nenhum arquivo de produção em `src/` é tocado.**

| # | Arquivo | Ação | Descrição |
|---|---|---|---|
| 1 | `browser/components/ScenarioMapEditor.tsx` | **NOVO** | Card flutuante sobre o mapa para o modo de edição: navegação `< >`, botão Remover/Reintegrar, atalhos rápidos de poda, botões Cancelar e Salvar Romaneio Editado. |
| 2 | `browser/components/ScenarioMapEditor.test.tsx` | **NOVO** | Testes de unidade do editor cartográfico: alternância de status, navegação entre pontos, atalhos e callbacks de salvamento/cancelamento. |
| 3 | `browser/components/LaboratoryMap.tsx` | **ALTERAR** | Suporte a pinos no modo de edição: renderizar pontos excluídos em vermelho com opacidade reduzida e emitir seleção do ponto clicado para o editor. |
| 4 | `browser/components/LaboratoryMap.test.tsx` | **ALTERAR** | Testes cobrindo renderização de pinos podados em vermelho e seleção de pontos no modo de edição. |
| 5 | `browser/components/ScenarioEditor.tsx` | **ALTERAR** | Substituir o `<select>` de sintéticos pelo botão de ação "Editar Romaneio no Mapa", limpar rótulos duplicados e exibir resumo de entregas ativas. |
| 6 | `browser/components/ScenarioEditor.test.tsx` | **ALTERAR** | Testes unitários do ScenarioEditor sem presets sintéticos e com disparo do modo de edição. |
| 7 | `browser/components/ComparisonScopeControls.tsx` | **ALTERAR** | Interpolar variáveis dinâmicas `${plannedDeliveryCount}` e `${universeDeliveryCount}` eliminando os números estáticos "29" e "43". |
| 8 | `browser/components/ComparisonScopeControls.test.tsx` | **ALTERAR** | Teste de unidade para contagens dinâmicas interpoladas. |
| 9 | `browser/labels.ts` | **ALTERAR** | Rótulos centralizados em português para o editor cartográfico de romaneios. |
| 10 | `browser/demoScenario.ts` | **NOVO** | Romaneio realista padrão em Copacabana/Ipanema com 15 entregas em vias públicas. |
| 11 | `browser/LaboratoryPage.tsx` | **ALTERAR** | Gerenciamento do estado de edição (`isEditingScenario`, `excludedDeliveryIds`, `editingDeliveryIndex`), salvamento do romaneio editado, substituição automática na bancada e proteção de extremos. |
| 12 | `browser/LaboratoryPage.test.tsx` | **ALTERAR** | Testes de integração cobrindo fluxo completo de edição no mapa, remoção de pontos, salvamento de novo romaneio e substituição automática. |
| 13 | `browser/storage.ts` | **ALTERAR** | Suporte a persistência de cenários editados no histórico da bancada. |
| 14 | `browser/storage.test.ts` | **ALTERAR** | Teste unitário para persistência de cenários editados. |

---

## 4. Critérios de Aceite e Verificação Automatizada

| # | Critério | Verificação Automatizada |
|---|---|---|
| **C1** | Clicar em "Editar Romaneio no Mapa" no `ScenarioEditor` ativa o modo de edição e renderiza o card flutuante `ScenarioMapEditor` sobre o mapa. | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` |
| **C2** | O card flutuante permite navegar sequencialmente com setas `< >` e selecionar pontos diretamente por clique no mapa. | `__utilidades-back-office__/routing-lab/browser/components/ScenarioMapEditor.test.tsx` |
| **C3** | Tocar em "Remover da Rota" marca a entrega como excluída, muda o botão para "Reintegrar" e estiliza o pino correspondente no mapa em vermelho com opacidade reduzida. | `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx` |
| **C4** | Clicar em "Reintegrar na Rota" reverte o status da entrega para ativa e restaura a cor normal do pino no mapa. | `__utilidades-back-office__/routing-lab/browser/components/ScenarioMapEditor.test.tsx` |
| **C5** | O editor disponibiliza atalhos rápidos para podar entregas além de 5, 10, 15 ou 30 pontos com um único clique. | `__utilidades-back-office__/routing-lab/browser/components/ScenarioMapEditor.test.tsx` |
| **C6** | Clicar em "Salvar Romaneio Editado" gera um novo `Scenario` com as entregas ativas, substitui automaticamente o cenário ativo na bancada e o persiste no storage sem exigir importação manual. | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` |
| **C7** | Clicar em "Cancelar Edição" descarta as exclusões pendentes e mantém o romaneio anterior inalterado. | `__utilidades-back-office__/routing-lab/browser/components/ScenarioMapEditor.test.tsx` |
| **C8** | `ComparisonScopeControls.tsx` exibe contagens reais interpoladas `${plannedDeliveryCount}` e `${universeDeliveryCount}` sem números fixos no texto. | `__utilidades-back-office__/routing-lab/browser/components/ComparisonScopeControls.test.tsx` |
| **C9** | A interface não exibe dropdown de cenários sintéticos senoidais, iniciando por padrão com um romaneio realista em malha viária urbana. | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` |

---

## 5. Proporcionalidade e Risco

- **Proporcionalidade:** O plano atende com precisão cirúrgica ao pedido do operador: fornece edição visual direta no mapa através de um card compacto sobreposto que reutiliza o slot do `LegInspector`, e alavanca `deriveScenarioSubset` existente para gerar o subcenário limpo. Nenhum framework pesado novo é adicionado; todo o escopo é restrito ao laboratório em `__utilidades-back-office__/routing-lab/`.
- **Risco:** Baixo a Médio. O isolamento do modo de edição garante que a rota só seja alterada quando o operador confirmar no botão "Salvar". O cancelamento preserva o estado anterior.

---

## 6. Roteiro de Validação Manual Sugerido (Protótipo)

1. Abrir o laboratório no navegador (`npm run dev`).
2. Carregar um romaneio real (ex.: `19-11-2025.xlsx` com 51 entregas).
3. No card 1 ("Cenário e Entregas"), clicar no botão "Editar Romaneio no Mapa".
4. Verificar que a tela foca no mapa e o card `ScenarioMapEditor` aparece no canto inferior esquerdo.
5. Clicar nas setas `<` e `>` para navegar entre os pontos, observando a centralização automática no pino.
6. Clicar no botão "Remover da Rota" para os pontos #2 e #5 e verificar que os pinos correspondentes no mapa ficam vermelhos.
7. Clicar diretamente no mapa sobre o pino #12 e verificar que o card atualiza para o endereço correspondente.
8. Clicar em "Remover da Rota" no pino #12.
9. Clicar em "Salvar Romaneio Editado".
10. Verificar que o cenário ativo na bancada é imediatamente atualizado com 48 entregas (as 3 removidas foram excluídas).
11. Executar uma rodada de teste com as receitas e verificar que o cálculo e o traçado cobrem exatamente as 48 entregas salvas.

---

## Desfecho e Validação Real

A implementação da **TASK-BG-034** concluiu a transformação do laboratório de roteirização, atendendo plenamente à demanda do mantenedor por controle total e edição interativa direta no mapa, eliminando definitivamente a dependência de listas textuais estáticas ou de cenários sintéticos matemáticos que caiam na água.

### 1. Comportamento Real e Arquitetura Entregue
- **Substituição de Sintéticos por Romaneio Realista:** Eliminado o dropdown `<select>` de sintéticos senoidais da interface (`ScenarioEditor.tsx`). A bancada agora inicia por padrão com o cenário realista `DEFAULT_DEMO_SCENARIO` (15 entregas em vias públicas de Copacabana e Ipanema) ou com a sessão recuperada do `localStorage`.
- **Card Flutuante Cartográfico (`ScenarioMapEditor`):** Componente integrado no mesmo slot sobreposto ao mapa anteriormente utilizado pelo `LegInspector` (canto inferior esquerdo). Apresenta:
  - Navegação ponto a ponto `<` e `>` com contador `#X/Y` e centralização automática suave (`map.panTo`) nas coordenadas da entrega ativa;
  - Seleção por toque/clique direto em qualquer pino de entrega do Leaflet;
  - Alternância imediata entre "Remover da Rota" e "Reintegrar na Rota" com contador de entregas ativas vs. podadas;
  - Atalhos de corte em lote ("Podar além de 5, 10, 15 ou 30 entregas");
  - Botão "Restaurar Todas" quando há entregas podadas;
  - Botões "Cancelar Edição" (que descarta o rascunho sem tocar no cenário original) e "Salvar Romaneio Editado".
- **Auto-Avanço Inteligente e Controle Explícito de Sentido (Crescente vs. Decrescente):**
  - Ao clicar em "Remover da Rota", o card salta instantaneamente para a próxima entrega ativa (não excluída), acelerando drasticamente podas contínuas sem exigir cliques manuais adicionais nas setas.
  - **Barra Dedicada de Controle de Sentido:**
    - **`Descendo` (Decrescente):** botões dedicados com realce em âmbar (`data-testid="advance-backward-btn"`) e ícone `ArrowLeft`, indicando dinamicamente o salto para o endereço ativo anterior (ex.: `Descendo (#3➔#2)`).
    - **`Subindo` (Crescente):** botões dedicados com realce em azul (`data-testid="advance-forward-btn"`) e ícone `ArrowRight`, indicando dinamicamente o salto para o próximo endereço ativo (ex.: `Subindo (#3➔#4)`).
  - **Feedback Prévio no Botão de Ação:** O próprio botão "Remover da Rota" exibe em tempo real o destino do salto: `Remover da Rota (➔ pula #2)` no modo descendo ou `Remover da Rota (➔ pula #4)` no modo subindo. Quando chega ao limite da rota, sinaliza `(início da rota)` ou `(fim da rota)`.
  - **Desacoplamento entre Navegação e Sentido:** As setas de navegação `< >` no cabeçalho navegam livremente entre as entregas sem sobrescrever silenciosamente o sentido de auto-avanço configurado pelo operador.
- **Destaque Visual Cartográfico em Tempo Real (`LaboratoryMap`):** Entregas marcadas para exclusão ganham cor vermelha (`#ef4444`), opacidade reduzida (0.65), marcador com badge riscado (`✕`) e classe `routing-lab-excluded-pin`. O ponto selecionado para inspeção ganha anel pulsante azul (`#3b82f6`) com zIndex elevado.
- **Geração e Substituição Automática do Romaneio:** Ao clicar em "Salvar Romaneio Editado", o sistema utiliza a função pura `deriveScenarioSubset` para gerar uma nova instância imutável de `Scenario` preservando notas, pacotes e sequenciamento original, persistindo-a no IndexedDB do laboratório via `saveScenario()` e atualizando o estado `baseScenario` imediatamente. A bancada fica pronta para rodar qualquer algoritmo ou motor (Local / Valhalla) sobre o romaneio podado sem exigir download, exportação ou reimportação de planilha.
- **Proteção de Extremos de Circuito:** Se o operador fixou anteriormente um extremo de partida (`fixedDelivery`) e essa entrega foi podada na edição, o sistema higieniza os extremos e reverte suavemente para partida livre (`free`), prevenindo erros de validação e quebras de integridade.
- **Identificação Rica no Histórico de Experimentos (`ExperimentHistoryModal`):**
  - **Expurgo de Contagens Obsoletas no Título:** O nome do cenário é higienizado (`formatScenarioDisplayName`), removendo contagens de paradas herdadas do romaneio original (ex.: `(51 paradas, 65 pacotes)`) para que romaneios podados não misturem o total original com o novo tamanho.
  - **Badge de Editado:** Romaneios podados ganham destaque visual com badge `[ ✂️ EDITADO ]` em âmbar com borda e ícone.
  - **Código AT:** Exibe os últimos 4 caracteres do código AT da rota em badge mono estilizado (ex.: `AT: ES9Q` ou `AT: 9D6V`), alinhado com o padrão da tela de rotas do aplicativo.
  - **Bairro Predominante:** Identifica e exibe o bairro correspondente das entregas com ícone de pin (ex.: `📍 Ipanema`, `📍 Copacabana`).
  - **Métricas Ativas Reais:** Exibe em destaque a quantidade exata de entregas ativas da rodada (ex.: `17 paradas ativas`, `23 pacotes`), eliminando qualquer confusão com o total original.
  - **Filtro de Busca em Tempo Real:** Campo de busca integrado para filtrar experimentos salvos por nome, código AT, bairro ou fórmula de avaliação.
- **Correção de Textos Estáticos no Escopo Comparável:** O componente `ComparisonScopeControls.tsx` agora interpola dinamicamente `${plannedDeliveryCount}` e `${universeDeliveryCount}`, eliminando os números fixos legados "29" e "43".

### 2. Armadilhas Técnicas e Aprendizados de Engenharia
- **Correção do Bug "Só funciona crescendo, não decrescendo":** Identificada e eliminada a causa raiz em `findNextActiveIndex`: a função realizava um fallback secundário silencioso no sentido oposto quando não encontrava pontos ativos no sentido configurado. Quando o operador começava a podar pelo início ou quando pontos anteriores já haviam sido removidos, a busca para trás falhava e saltava imediatamente para a frente, simulando um comportamento exclusivo crescente. Adicionalmente, as setas de navegação sobrescreviam o sentido toda vez que o operador avançava para selecionar um ponto. A solução desacoplou os seletores, eliminou o fallback invertido e forneceu feedback prévio e explícito no botão de remoção.
- **Sincronização de Nomes de Props entre Componente e Página:** Identificado durante a fase de testes unitários que `ScenarioMapEditor` declarava `selectedIndex` e `onSelectIndex`, enquanto `LaboratoryPage` tentava passar `currentDeliveryIndex`. A harmonização das propriedades foi resolvida e validada pelo `tsc -b`.
- **Mock de Leaflet nos Testes Unitários:** A introdução do método `map.panTo(...)` para centralização suave exigiu a adição do mock correspondente na suíte de testes de integração (`LaboratoryPage.test.tsx`), garantindo testes determinísticos e sem falhas de runtime.
- **Elegibilidade de Queries do Testing Library:** A verificação de contagem de entregas no DOM após a edição exigiu o uso de `getAllByText(/14 entregas/i)` em vez de `getByText`, uma vez que a contagem atualizada aparece simultaneamente no cabeçalho geral da bancada e no rodapé do editor de cenários.

### 3. Resultado dos Gates Automatizados
- **Tipos (`npm run typecheck`):** Compilação TypeScript 100% verde (0 erros).
- **Lint (`npm run lint`):** ESLint e Prettier 100% aprovados sem erros nem warnings residuais.
- **Testes Unitários e de Integração (`npm run test`):** 144 suítes e 1490 testes aprovados com sucesso absoluto (incluindo 455 testes dedicados ao `routing-lab`).
- **Build de Produção (`npm run build`):** Artefato gerado com sucesso via Vite em ~9 segundos.
- **Mentor CLI (`node mentor.mjs verificar`):** Aprovado com saída 0 em todas as 4 famílias de verificação de integridade do projeto.

### 4. Conclusão
Tarefa pronta para homologação, commit e entrega. Todas as alterações permaneceram estritamente contidas no diretório experimental `__utilidades-back-office__/routing-lab/`, preservando a estabilidade de produção da aplicação.

