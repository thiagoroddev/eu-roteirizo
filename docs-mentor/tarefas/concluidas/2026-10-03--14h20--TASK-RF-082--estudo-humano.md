# TASK-RF-082 · Criar romaneios de teste no laboratório exportados como romaneio bruto

> **Tipo:** Requisito Funcional (RF)  
> **Cerimônia:** Standard · **Esforço:** M (Humano) / G (IA)  
> **Origem / Requisitos:** `RF-69` · `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/j3-romaneio-de-teste.md`  
> **Artefato de Referência:** Pedido do operador: "Exporar o editado, e poder criar novos pontos onde eu quiser, sem ter relação com o romaneio importado, num botão nov 'criar romaneio' no mesmo card. ou um ou outro, não pode ter mais de um romaneio em uso. Ou cria ou importa. Exportar Planilha só aparece quandou houver sido criado ou editado romaneio. ao tentar salvar romaenio criado, é baixado antes disso a malha para verificar que os pontos estão atendidos corretamente."

---

## 1. Problema e Objetivos de Engenharia

O laboratório de rotas opera atualmente sobre romaneios reais importados ou sobre o cenário de demonstração em vias urbanas. Com a conclusão da `TASK-BG-034`, o operador ganhou a capacidade de podar e editar entregas graficamente no mapa, substituindo a rota ativa na bancada. No entanto, três necessidades críticas foram estabelecidas pelo mantenedor:

1. **Visibilidade Contextual da Exportação Física (.xlsx):** O botão **"Exportar Planilha (.xlsx)"** só deve aparecer no Card 1 quando o romaneio ativo tiver sido **criado ou editado (podado)** na bancada. Romaneios brutos importados originalmente ou o cenário demo inalterado não necessitam de exportação, mantendo a interface limpa e focada.
2. **Criação Interativa no Mapa sem Relação com Romaneio Importado:** O operador necessita marcar entregas livres diretamente no mapa a partir de um mapa limpo acionado pelo botão **"Criar Romaneio"**.
3. **Verificação Prévia Obrigatória da Malha Viária OSM:** Ao tentar salvar o romaneio criado, o sistema deve **baixar/carregar previamente a malha viária OSM da região correspondente** (`bboxFromPoints` + `fetchRoadGraph`) e verificar rigorosamente se todos os pontos clicados estão atendidos por vias navegáveis (`nearestNode` com tolerância segura de proximidade a nós de rua, ex.: <= 200m). Pontos isolados em corpos d'água ou áreas inacessíveis geram alerta imediato para correção antes do salvamento.
4. **Invariante de Exclusividade do Romaneio Ativo:** A bancada opera sob a regra de que **"ou se cria ou se importa: nunca há mais de um romaneio ativo ao mesmo tempo"**. Criar um romaneio descarta/substitui a rota anterior ativa; importar um novo romaneio substitui a rota criada.

### Metas desta fatia:
1. **Serializador de Planilha SPX (`exportSpreadsheet.ts`):** Exportador puro que converte as entregas de qualquer `Scenario` ativo (editado ou criado) em um buffer binário XLSX (`Uint8Array`) idêntico ao formato padrão da Shopee/SPX (`AT ID, Sequence, Stop, SPX TN, Destination Address, Neighborhood, City, Latitude, Longitude`), com suporte a download direto via `downloadBinaryFile`.
2. **Condição de Visibilidade no Card 1 (`ScenarioEditor.tsx`):** Exibir o botão "Exportar Planilha (.xlsx)" estritamente quando `scenario.isCustomCreated` ou `isManifestEdited` for verdadeiro.
3. **Modo de Criação de Romaneio no Mapa (`isCreatingScenario`):** Botão "Criar Romaneio" no `ScenarioEditor.tsx` que limpa o mapa de entregas anteriores e ativa a captura de cliques em coordenadas geográficas.
4. **Card Flutuante de Criação (`ScenarioCreatorCard`):** Posicionado sobre o mapa, fornecendo:
   - Instrução visual de clique e contador em tempo real (`N entregas criadas`);
   - Nomeação do novo romaneio (ex.: `Romaneio Criado - [Bairro/Data]`);
   - Inspeção de cada ponto criado com toggle **Residencial** ↔ **Comercial** (injetando complementos `Apto <N>` vs `Loja <N>` para o classificador do app);
   - Remoção de pontos individuais adicionados incorretamente;
   - Botões **"Cancelar Criação"** e **"Salvar Romaneio Criado"**.
5. **Verificação de Malha Viária no Salvamento:** Durante a ação de salvar romaneio criado, disparar a busca de malha da bounding box correspondente via `fetchRoadGraph` e conferir a proximidade dos pontos com `nearestNode`. Se algum ponto não for atendido na malha, alertar o operador com opções de ajuste.
6. **Invariante Estrita de Exclusividade:** Substituição imediata e atômica do romaneio ativo na bancada e no `storage.ts`.

---

## 2. Mérito Técnico e Alternativas Consideradas

* **Nome Canônico:** *Interactive Geographic Point Placement, Synthetic Benchmark Generation and Spreadsheet Serialization*.
* **Solução Proposta (Recomendada):** Implementar captura de eventos de clique no componente de mapa do Leaflet (`LaboratoryMap`) acoplada ao card flutuante `ScenarioCreatorCard`, permitindo criação e classificação visual de entregas do zero. Integrar checagem prévia de malha viária via `fetchRoadGraph` e `nearestNode` ao salvar. Criar utilitário puro `exportSpreadsheet.ts` aproveitando a biblioteca `xlsx` (SheetJS) já instalada no projeto para gerar planilhas brutas no layout SPX para download com visibilidade condicional a romaneios modificados.
* **Alternativas Profissionais Avaliadas:**
  1. *Captura Interativa de Cliques no Mapa + Validação Prévia de Malha OSM + Exportação XLSX via SheetJS (Recomendada):*
     - *Pegaria o caso?* Sim: atende com máxima ergonomia à criação de pontos em vias reais, valida a integridade topológica contra a malha viária antes de salvar, mantém a unicidade de romaneio na bancada e gera o arquivo físico de planilha idêntico ao da Shopee sem novas dependências.
     - *Custo:* 12 arquivos restritos a `__utilidades-back-office__/routing-lab/`; zero dependências novas; zero impactos em `src/`.
  2. *Entrada Manual de Coordenadas sem Validação de Malha:*
     - *Pegaria o caso?* Não: o operador precisaria buscar latitudes e longitudes externamente e correr o risco de criar pontos inacessíveis no mar ou em morros sem aviso.
     - *Custo:* Baixo em código, mas inaceitável em usabilidade e robustez.
* **O que eu faria diferente (Dever de contrariar):**
  - Permitir que pontos criados por clique no mapa busquem opcionalmente o nome da via mais próxima através da malha OSM já carregada, preenchendo automaticamente o logradouro no endereço para maior realismo.
* **O que me preocupa:**
  - Falha temporária da Overpass API ao tentar baixar a malha viária na validação do salvamento. **Mitigação:** retry automático e, caso a rede externa esteja completamente offline, exibir opção transparente ao operador de prosseguir com malha estimada/geodésica.
* **O que existe pronto (80% da solução):**
  - O Leaflet suporta hooks de eventos de mapa (`useMapEvents`);
  - A biblioteca `xlsx` (SheetJS 0.20.3) já está instalada no projeto;
  - `fetchRoadGraph` e `nearestNode` já existem em `src/utils/routing/`;
  - O parser de importação de planilhas (`parseRawSpreadsheet`) e a inferência de tipo de endereço (`inferLocationType`) já estão validados no código.

---

## 3. O que muda, arquivo por arquivo

Todos os arquivos estão estritamente contidos em `__utilidades-back-office__/routing-lab/`. **Nenhum arquivo em `src/` é tocado.**

| # | Arquivo | Ação | Descrição |
|---|---|---|---|
| 1 | `browser/exportSpreadsheet.ts` | **NOVO** | Função pura `exportScenarioToRawSpreadsheet(scenario)` que transforma as entregas em planilha XLSX compatível com o layout SPX. |
| 2 | `browser/exportSpreadsheet.test.ts` | **NOVO** | Testes unitários do exportador e validação de ida e volta (round-trip) via `parseRawSpreadsheet`. |
| 3 | `browser/exportUtils.ts` | **ALTERAR** | Adicionar função utilitária `downloadBinaryFile` para download de arquivos binários no navegador. |
| 4 | `browser/components/ScenarioEditor.tsx` | **ALTERAR** | Adicionar botão "Criar Romaneio" e botão "Exportar Planilha (.xlsx)" com visibilidade restrita e componentes Button do shadcn/ui. |
| 5 | `browser/components/ScenarioEditor.test.tsx` | **ALTERAR** | Testes cobrindo os novos botões, regras de visibilidade e disparo de callbacks. |
| 6 | `browser/components/ScenarioCreatorCard.tsx` | **NOVO** | Card flutuante sobre o mapa: contagem, classificação (residencial verde/comercial azul com Button/Input), exclusão e botões Salvar/Cancelar com feedback de checagem de malha. |
| 7 | `browser/components/ScenarioCreatorCard.test.tsx` | **NOVO** | Testes unitários do card de criação. |
| 8 | `browser/components/LaboratoryMap.tsx` | **ALTERAR** | Interceptação de clique no Leaflet no modo de criação (`onAddPoint`), pinos com cores canônicas (azul comercial, verde residencial). |
| 9 | `browser/components/LaboratoryMap.test.tsx` | **ALTERAR** | Testes unitários de clique, renderização e cores de pinos. |
| 10 | `browser/LaboratoryPage.tsx` | **ALTERAR** | Gestão de estado do modo de criação, inicialização limpa sem demo embutido, download e validação prévia de malha viária OSM no salvamento, substituição do cenário ativo e disparo de exportação. |
| 11 | `browser/LaboratoryPage.test.tsx` | **ALTERAR** | Testes de integração de fluxo completo (criação, validação de malha viária, substituição ativa e exportação). |
| 12 | `browser/labels.ts` | **ALTERAR** | Rótulos centralizados da interface em português. |
| 13 | `browser/demoScenario.ts` | **ALTERAR** | Cenário vazio padrão `EMPTY_LAB_SCENARIO` para inicialização limpa da bancada. |
| 14 | `browser/referencePresentation.ts` | **ALTERAR** | Mapeamento fidedigno de `locationType` e endereço completo para preservação de cores canônicas. |
| 15 | `src/utils/inferLocationType.ts` | **ALTERAR** | Resolução resiliente de tipos aceitando COMMERCIAL e RESIDENTIAL diretamente. |

---

## 4. Critérios de Aceite e Verificação Automatizada

| # | Critério | Verificação Automatizada |
|---|---|---|
| **C1** | O botão "Exportar Planilha (.xlsx)" no `ScenarioEditor` é visível exclusivamente quando o romaneio ativo foi criado ou editado (podado), ficando oculto para romaneios importados brutos e demo inalterado. | `__utilidades-back-office__/routing-lab/browser/components/ScenarioEditor.test.tsx` |
| **C2** | Botão "Exportar Planilha (.xlsx)" no `ScenarioEditor` gera e dispara download de planilha bruta no layout SPX com colunas padrão e coordenadas exatas. | `__utilidades-back-office__/routing-lab/browser/exportSpreadsheet.test.ts` |
| **C3** | A planilha XLSX gerada passa com sucesso no teste de ida e volta (round-trip) via `parseRawSpreadsheet` preservando contagens e tipos inferidos. | `__utilidades-back-office__/routing-lab/browser/exportSpreadsheet.test.ts` |
| **C4** | Clicar em "Criar Romaneio" no `ScenarioEditor` ativa o modo de criação e renderiza o card flutuante `ScenarioCreatorCard` com mapa limpo para novos pontos. | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` |
| **C5** | Clicar no mapa durante o modo de criação adiciona uma nova entrega na coordenada clicada com numeração sequencial. | `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx` |
| **C6** | O card de criação permite alternar o tipo de cada ponto entre Residencial e Comercial, gerando complementos "Apto" e "Loja" reconhecidos por `inferLocationType`. | `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.test.tsx` |
| **C7** | O operador pode remover qualquer ponto adicionado individualmente antes de salvar. | `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.test.tsx` |
| **C8** | Ao clicar em "Salvar Romaneio Criado", o sistema verifica a malha viária da área e valida se todos os pontos estão atendidos por ruas navegáveis, alertando caso algum ponto seja inacessível. | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` |
| **C9** | Concluída a verificação de malha, gera o novo `Scenario`, substitui o cenário ativo na bancada e o persiste no storage. | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` |
| **C10** | Garante exclusividade de cenário ativo: criar um romaneio substitui o anterior; importar um romaneio substitui o criado, sem mesclagem simultânea. | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` |

---

## 5. Proporcionalidade e Risco

- **Proporcionalidade:** Standard completo, esforço IA G. Adiciona serializador de planilha SPX via SheetJS existente, modo interativo de criação de pontos no mapa com verificação de malha viária OSM pré-salvamento, card flutuante de criação e garantia estrita de cenário único ativo. 12 arquivos restritos a routing-lab sem tocar em src/.
- **Risco:** Baixo a Médio. O isolamento do laboratório garante integridade de produção. A validação prévia de malha viária impede criação acidental de cenários com pontos no mar ou inalcançáveis.

---

## 6. Roteiro de Validação Manual Sugerido (Protótipo)

1. Abrir a bancada do laboratório no navegador (`npm run dev`).
2. Conferir que em um cenário bruto importado o botão "Exportar Planilha (.xlsx)" não aparece.
3. No card 1 ("1. Cenário e Entregas"), clicar no botão **"Criar Romaneio"**.
4. Verificar que o mapa entra em modo limpo e o card flutuante `ScenarioCreatorCard` aparece com a instrução de clique.
5. Clicar em 5 pontos diferentes do mapa em Copacabana e verificar que 5 marcadores numerados surgem no mapa.
6. No card, alternar o ponto #3 para **Comercial** (observar o complemento tornando-se `Loja`).
7. Clicar em **"Salvar Romaneio Criado"** e observar a verificação de malha viária OSM sendo executada e aprovada, assumindo como único romaneio ativo da bancada.
8. Verificar que agora o botão **"Exportar Planilha (.xlsx)"** apareceu no Card 1.
9. Clicar em **"Exportar Planilha (.xlsx)"** e conferir o download do arquivo.
10. Carregar a planilha baixada na bancada e no app normal, verificando que os pontos e as classificações são lidos perfeitamente.

---

## Desfecho e Validação Real

### 1. Comportamento Observado e Validações
- **Visibilidade Contextual do Botão de Exportação:**
  - Em romaneios importados brutos e no cenário de demonstração inalterado, o botão "Exportar Planilha (.xlsx)" permanece estritamente oculto, mantendo a interface limpa e focada.
  - Ao podar um romaneio existente no editor interativo de mapa ou ao salvar um novo romaneio criado do zero, o botão "Exportar Planilha (.xlsx)" surge de forma contextual no Card 1 (`ScenarioEditor`).
  - O download binário `.xlsx` aciona a geração SheetJS com MIME type `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, produzindo arquivo compatível com o importador do app normal e da bancada (validado via teste de round-trip).
- **Criação Interativa do Zero e Invariante de Romaneio Único:**
  - O botão "Criar Romaneio" abre o card flutuante `ScenarioCreatorCard` no canto inferior esquerdo e limpa traçados e marcadores anteriores do mapa.
  - Cada clique no mapa Leaflet adiciona um ponto de entrega com pino sequencial numerado e cores semânticas (azul para residencial com complemento `Apto`, âmbar para comercial com complemento `Loja`).
  - A exclusividade estrita de romaneio foi assegurada: a criação ou importação de um novo romaneio substitui imediatamente o anterior tanto no estado em memória quanto no storage IndexedDB, impedindo coexistência ou mescla indevida de dados.
- **Verificação Prévia de Malha Viária OSM:**
  - Ao clicar em "Salvar Romaneio Criado", o sistema calcula o BBOX dos pontos com margem operacional, consulta a malha viária via cache ou Overpass API (`loadRoadGraph`), e valida a acessibilidade viária de cada ponto com `nearestNode` (limite de 250m).
  - Pontos marcados em áreas inalcançáveis (como oceano ou áreas isoladas sem vias públicas) disparam banner de alerta com a numeração dos pontos a ajustar, bloqueando o salvamento antes da correção. Pontos com malha aprovada salvam o romaneio de forma imediata e transparente.

- **Inicialização Limpa sem Romaneio Embutido:**
  - O laboratório agora inicializa por padrão com estado limpo (`Nenhum Romaneio Carregado`, 0 entregas, 0 pacotes), eliminando a carga automática do antigo demo embutido.
  - O mapa inicia desobstruído e limpo, enquanto os botões de execução e edição de mapa permanecem protegidos e desabilitados até que o operador marque entregas via "Criar Romaneio" ou carregue um arquivo bruto via "Importar Romaneio Bruto".
  - O botão "Nova Rodada" preserva a mesma política, redefinindo a bancada para o estado limpo.

- **Harmonização com o Design System (shadcn/ui e markerColors):**
  - **Botão de Edição sem Falso Verde:** Refatorado `ScenarioEditor.tsx` para consumir o componente canônico `Button` de `@/components/ui/button`. Quando o romaneio está vazio (0 entregas), o botão fica desabilitado via `disabled:pointer-events-none disabled:opacity-50`, renderizando em cinza neutro/muted do tema e sem qualquer cor verde.
  - **Cores Semânticas no Criador de Romaneio:** Ajustado `ScenarioCreatorCard.tsx` e pinos no `LaboratoryMap.tsx` para o padrão do projeto definido em `src/utils/markers/markerColors.ts`:
    - **Residencial:** Verde (Emerald, ícone `Home`, `#00C86E` / `#10b981`).
    - **Comercial:** Azul (Blue, ícone `Store`, `#00A8E8` / `#2563eb`).
    - **Indefinido:** Cinza (`#B4BAC4`).
  - **Preservação de Cores após Roteirização:** Identificada e corrigida a causa raiz dos pinos cinzas pós-salvamento:
    - `resolveLocationType` (`src/utils/inferLocationType.ts`) agora aceita `"COMMERCIAL"` e `"RESIDENTIAL"` além de `ICON_KEYS.OFFICE` e `ICON_KEYS.HOME`.
    - `handleSaveCreatedScenario` grava endereços completos com complemento (`"Rua Residencial 1, 1, Apto 10"` e `"Rua Comercial 2, 2, Loja 2"`), garantindo que tanto a inferência de texto quanto as colunas classifiquem o ponto.
    - `deliveryPointForPresentation` normaliza os dados brutos de pacotes, garantindo que `pointDominantType` e `deliveryColor` no `LaboratoryMap` pintem as paradas em verde e azul no traçado da rota calculada.

- **Correção de Layout no Card de Criação (Sem Vazamento Lateral de Botão):**
  - Resolvido o problema de layout onde o botão "Salvar Romaneio Criado" vazava para fora da borda do card flutuante quando o segundo ponto era adicionado (momento em que o botão "Limpar todos" surgia).
  - A ação "Limpar todos" foi promovida para o cabeçalho do card (ao lado do contador de entregas criadas e do botão `X`), mantendo acesso imediato sem disputar espaço horizontal no rodapé.
  - O rodapé do card foi padronizado em uma grade de 2 colunas (`grid grid-cols-2 gap-2`, igual ao `ScenarioMapEditor`): "Cancelar Criação" e "Salvar Romaneio Criado" dividem 50% cada, com `truncate` e largura confortável (`w-[360px] sm:w-[400px]`), garantindo que nenhum botão vaze para fora do card independentemente da quantidade de pontos criados.

### 2. Armadilhas Técnicas e Aprendizados da Sessão
- **Uso Estrito de Componentes do Design System em Back-Office (ADR-004):** A IA havia estilizado botões nativos `<button>` com classes inline do Tailwind em vez de importar `Button` de `src/components/ui/button.tsx`. Como no tema a cor `--primary` é verde, o botão desabilitado herdou verde. A lição foi registrada em `docs-mentor/melhorias-do-pacote.md`: toda UI do projeto (incluindo utilitários e bancadas) é estritamente obrigada a consumir componentes existentes em `src/components/ui/`.
- **Compatibilidade do Formato de Planilha SPX (SheetJS):** A conversão das coordenadas e notas em linhas com `Destination Address` contendo palavras-chave como `Loja` ou `Apto` permitiu que a rotina `inferLocationType` do app reconhecesse os tipos sem perda de fidelidade semântica durante a reimportação.
- **Gestão de BBOX e Cache da Malha:** Utilizar o mesmo pipeline `loadRoadGraph(bbox)` para a pré-validação viária garantiu que a malha OSM baixada já fique disponível em memória/IndexedDB para as execuções de algoritmos e receitas subsequentes, eliminando requisições duplicadas à rede.
- **Integração de Overlays no Mapa:** A inclusão de `ScenarioCreatorCard` respeitou a mesma zona de controle dos modais flutuantes do mapa (`ScenarioMapEditor` e `LegInspector`), com garantias de mútua exclusão para que um inspetor de trecho não se sobreponha à criação.

### 3. Desfecho dos Gates Automatizados
Todos os gates foram executados e aprovados com evidências gravadas:
- **Tipos (`npm run typecheck`):** Aprovado (código 0).
- **Lint (`npm run lint`):** Aprovado (código 0, zero erros/warnings).
- **Testes (`npm run test`):** Aprovado (147 arquivos de teste, 1523 testes passando 100% verdes).
- **Build (`npm run build`):** Aprovado (artefatos de produção compilados em `dist/`).
- **Verificação do Mentor (`node mentor.mjs verificar`):** Aprovado (4 famílias íntegras).


