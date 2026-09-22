# TASK-RF-058 · Exportacao estruturada de logs dos calculos e explicabilidade para analise por IA

# Plano de Implementacao · TASK-RF-058: Exportacao Estruturada de Logs dos Calculos, Explicabilidade para Analise por IA e Refinamento de Enquadramento

Atende a solicitacao do usuario para:
1. Gerar logs estruturados e sintetizados com todas as variaveis usadas nos calculos do Laboratorio de Roteirizacao (`routing-lab`), permitindo que modelos de IA analisem integralmente o comportamento dos algoritmos, formulas de custo, ranking de tentativas, sequencia de paradas e inspecao de trechos sem necessidade de capturas de tela (prints).
2. Identificar e exibir o Codigo AT do romaneio bruto tanto no cabecalho do dossie Markdown quanto na interface do laboratorio.
3. Destacar com absoluta clareza no topo do log (Metadados do Experimento) e na interface se o calculo foi executado com ponto de partida independente (veiculo posicionado) e se a modalidade foi rota aberta ou circuito circular fechado.
4. Corrigir o enquadramento de zoom automatico no mapa (`LaboratoryMap.tsx`): eliminar a distorcao provocada pelos raios de candidatos descartados, mantendo o enquadramento estritamente focado no endereco de destino escolhido e no ponto de origem.

---

## User Review Required

> [!IMPORTANT]
> - **Formato Principal (Dossie Analitico em Markdown estruturado `.md`)**: O formato padrao do log sintetizado e Markdown estruturado enriquecido com tabelas GitHub Flavored Markdown e metadados organizados. E o formato canonico com maior taxa de assimilacao e acuracia de raciocinio por LLMs.
> - **Botao Mestre Unificado + Botoes Contextuais por Card**:
>   - **Acao Global (Painel de Resultados)**: Um botao proeminente de acao unificada com duas opcoes: **"📥 Baixar Dossie Completo (.md)"** (salva o arquivo na pasta de downloads) e **"📋 Copiar Dossie Completo"** (copia o conteudo diretamente para a area de transferencia para colar no chat da IA sem precisar abrir pastas).
>   - **Acoes Contextuais nos Cards**: Botoes dedicados e discretos em cada card (*"Resultados da Rodada"*, *"Explicabilidade Algoritmica"*, *"Sequencia Completa"* e *"Inspecao do Trecho"*), permitindo ao operador copiar especificamente os dados de uma unica secao quando quiser discutir apenas um trecho ou algoritmo isolado.
> - **Codigo AT Identificado no Romaneio e Exportado**:
>   - Todo romaneio bruto (seja rota unica ou multi-rotas) contem identificadores do manifesto ("Planned AT", "AT ID", "Manifest Number", ou codigos no formato padrao `AT...`).
>   - O sistema extraira os codigos AT unicos encontrados nas linhas do arquivo ou na rota selecionada e os salvara na estrutura do cenario (`Scenario.atCodes: readonly string[]`).
>   - O(s) codigo(s) AT sera(ao) exibido(s) na UI (`ScenarioEditor` e `ExperimentHeader`) e na linha de Metadados do Dossie (`- **Codigo(s) AT / Manifesto**: AT...`).
> - **Identificacao Imediata de Extremos e Circuito no Topo do Log e na UI**:
>   - Na **Secao 1 (Metadados do Experimento)** do dossie analitico, aparecerao com destaque direto:
>     - `- **Ponto de Partida**: Veiculo Independente no Mapa 🚗 (-22.987654, -43.201234)` (ou `Neutro / Primeira Parada Livre`)
>     - `- **Modalidade do Circuito**: Rota Circular Fechada 🔄 (retorno a base do veiculo)` (ou `Rota Aberta`)
>   - Na interface de resultados, badges visuais reforcaram a configuracao de partida e circuito.
> - **Correcao Definitiva do Zoom no Mapa (`LaboratoryMap.tsx`)**:
>   - Os candidatos concorrentes descartados (linhas tracejadas amarelas e roxas) desenham raios informativos no mapa, mas NAO DEVEM expandir o `stepBounds`.
>   - O enquadramento de zoom automatico sera calculado estritamente sobre a origem, o destino escolhido e as vias intermediarias reais (`winnerRoadCoords`), garantindo que o endereco de destino esteja sempre nitido e centralizado na tela.

---

## Proposed Changes

### 1. Tipos e Normalizacao de Cenario (`core/types.ts` e `core/scenario.ts`)

#### [MODIFY] `__utilidades-back-office__/routing-lab/core/types.ts`
- Adicionar o campo opcional `atCodes?: readonly string[]` a interface `Scenario`.

#### [MODIFY] `__utilidades-back-office__/routing-lab/core/scenario.ts`
- Permitir passagem de `atCodes?: readonly string[]` em `CreateScenarioOptions` e no retorno de `createIndividualScenario`.

---

### 2. Extracao de Codigos AT e Adaptacao de Romaneios (`browser/scenarioImport.ts`)

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts`
- Adicionar funcao utilitaria pura `extractAtCodesFromRows(rows: Array<Record<string, unknown>>): string[]`:
  - Varre colunas conhecidas (`COLUMN_NAMES.PLANNED_AT`, "Planned AT", "AT ID", "Manifest Number", etc.) e qualquer coluna com valor que case com `/^AT[A-Z0-9_-]+/i`.
  - Coleta codigos unicos e normalizados.
- Integrar a extracao nos fluxos de `parseScenarioFile`, `parseRawSpreadsheet`, `parseRawRows` e `parseScenarioJson`.

---

### 3. Modulo de Geracao do Dossie Analitico (`core/exportReport.ts`)

#### [MODIFY] `__utilidades-back-office__/routing-lab/core/exportReport.ts`
- Na **Secao 1 (Metadados do Experimento)** de `generateFullLabReport`:
  - Incluir linha com `- **Codigo(s) AT / Manifesto**: ...`.
  - Incluir linha com `- **Ponto de Partida**: ...` (Veiculo Independente no Mapa 🚗 com coordenadas ou Neutro).
  - Incluir linha com `- **Modalidade do Circuito**: ...` (Rota Circular Fechada 🔄 ou Rota Aberta).
- Preservar o detalhamento de formulas, malha viaria OSM, ranking comparativo, sequencia e explicabilidade.

---

### 4. Correcao do Zoom no Mapa Leaflet (`browser/components/LaboratoryMap.tsx`)

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`
- Remover as chamadas `stepBounds.extend(...)` nos lacos de candidatos descartados (`candRoadPath` e `toCoord`).
- Manter o `stepBounds` focado exclusivamente em `fromCoord`, `chosenCoord` e os vertices de vias `winnerRoadCoords`.
- Garantir enquadramento e centralizacao confortaveis com padding sem perda do endereco de destino.

---

### 5. Exibicao na Interface Grafica (`ScenarioEditor.tsx` e `ExperimentHeader.tsx`)

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/ScenarioEditor.tsx`
- Exibir badge com o(s) Codigo(s) AT do romaneio ativo ao lado do nome do arquivo.

#### [MODIFY] `__utilidades-back-office__/routing-lab/browser/components/ExperimentHeader.tsx`
- Exibir Codigo AT e badges de Partida e Circuito no cabecalho de resumo da rodada.

---

### 6. Testes Automatizados

#### [MODIFY] `__utilidades-back-office__/routing-lab/core/exportReport.test.ts`
- Adicionar testes cobrindo a presenca de Codigos AT, Ponto de Partida Independente e Circuito na Secao 1 dos metadados.

#### [NEW] Testes de extracao de Codigo AT em `scenarioImport.test.ts` (ou similar)
- Validar extracao resiliente de ATs unicos com diferentes variacoes de cabecalho.

---

## Verification Plan

### Automated Tests
- `npm run test:lab`: validar a suite do laboratorio com os novos testes de relatorio e importacao.
- `npm run typecheck` (`tsc -b`).
- `npm run lint` (`eslint .`).
- `node mentor.mjs task gates TASK-RF-058`.

### Manual Verification
1. Carregar romaneio real no laboratorio e verificar a presenca do Codigo AT no `ScenarioEditor` e no cabecalho da rodada.
2. Ativar ponto de partida no veiculo e rota circular:
   - Baixar/copiar o dossie e verificar que a Secao 1 (Metadados do Experimento) informa o Codigo AT, o Ponto de Partida e a Modalidade Circular Fechada.
3. No painel de explicabilidade passo a passo:
   - Avancar pelas paradas onde ha candidatos descartados distantes (linhas amarelas longas).
   - Constatar que o mapa centraliza nitidamente no endereco do passo, sem que ele saia da tela ou seja deslocado para longe.

## Decisoes tomadas
- Formato primario em Markdown rico e estruturado (`.md`) com tabelas GFM, secoes hierarquicas e blocos de definicoes, por ser o formato com maxima capacidade de interpretacao, sintese e analise sem erros por modelos de linguagem (IAs).
- Fornecimento simultaneo de exportacao global consolidada (dossie completo em 1 clique) e exportacoes pontuais contextuais por card para maxima versatilidade operacional sem redundancia visual prejudicial.
- Inclusao completa das variaveis de calculo (formulas, pesos, termos constantes, bbox da malha viaria, contagem de nos, status viario OSM e candidatos concorrentes descartados).
- Ponto de Partida e Modalidade de Circuito integrados tanto nos Metadados de Topo (Secao 1) quanto no Detalhamento Matematico (Secao 2.3).
- Expurgacao total de candidatos descartados da caixa de zoom do passo (`stepBounds`), eliminando a causa raiz da perda de enquadramento do endereco.

## O que nao foi feito, e por que
- Modificacao dos algoritmos de roteirizacao em si: o foco e na extracao de metadados operacionais, consistencia analitica e refinamento de enquadramento de camera no mapa.

## Testes de descoberta
- Identificação da tipagem de `NormalizedDelivery` (`packages: readonly NormalizedPackage[]`), garantindo que o cálculo de pacotes transportados acesse `packages.length` com segurança.
- Identificação da estrutura formal de `FormulaEvaluationResult` (`score`, `unit`, `terms: TermContribution[]`), permitindo a decomposição exata de termos ponderados e do termo constante.
- Regra do React Hooks (`rules-of-hooks`): os estados `isCopied` em `RouteDetailsList` e `StepNavigator` foram posicionados estritamente antes dos `if (earlyReturn)` para garantir estabilidade da árvore de renderização.
- Identificação da causa raiz do bug de zoom no mapa: linhas 620 e 637 de `LaboratoryMap.tsx` chamavam `stepBounds.extend(...)` para cada candidato descartado, deslocando o centro geométrico em direção aos raios amarelos mais distantes.

## Aprendizados
1. **Eficiência do Markdown Estruturado para Análise por IA**: Modelos de linguagem (LLMs) processam tabelas GFM, seções hierárquicas e blocos de código com significativamente maior fidelidade do que arquivos JSON brutos com milhares de coordenadas de polilinhas. A síntese dos trechos preserva as métricas-chave (distâncias, tempos, vias, desvios e motivos de descarte) sem inflar a janela de contexto.
2. **Resiliência de Clipboard na Web**: A combinação da API assíncrona `navigator.clipboard.writeText` com fallback síncrono para elemento `textarea` oculto (`document.execCommand('copy')`) assegura compatibilidade universal no navegador, inclusive quando permissões de sistema estiverem restritas.
3. **Desacoplamento e Pureza Funcional**: Manter o sintetizador em `core/exportReport.ts` livre de acoplamento com DOM ou React viabilizou uma suíte de testes unitários ultrarrápida (8ms) e permite exportar dossiês idênticos a partir de qualquer contexto (CLI Node ou interface gráfica).
4. **Isolamento de Camadas de Apresentação e Enquadramento Cartográfico**: No Leaflet, geometrias contextuais de apoio (como raios e hipóteses descartadas) devem ser renderizadas como camadas puramente visuais, sem poluir a delimitação espacial (`LatLngBounds`) do objeto focado.

## Desfecho e Validação Real
1. **Comportamento Observado**:
   - Cabeçalho do Laboratório e Editor: renderizam imediatamente o nome do arquivo de romaneio importado (`📁 arquivo.xlsx`) e os códigos AT únicos identificados (`🏷️ AT: AT...`), além de badges de partida do veículo e circuito fechado quando ativos.
   - Dossiê Markdown Exportado para IA: contém na Seção 1 (Metadados do Experimento) em destaque inequívoco o arquivo de origem, o(s) código(s) AT do manifesto, o ponto de partida (veículo georreferenciado ou neutro) e a modalidade de circuito (circular fechado 🔄 ou rota aberta).
   - Enquadramento de Câmera e Zoom no Mapa (`LaboratoryMap.tsx`): o zoom foca rigorosamente no endereço de destino ativo e na origem do passo atual, expurgando o deslocamento indevido antes causado pelos raios de candidatos descartados distantes.
2. **Armadilhas Técnicas e Peculiaridades de Ambiente**:
   - Tokenização de Código AT: valores em colunas genéricas (como notas ou descrições) podem conter textos mistos (ex: "pacote AT2025999"). A tokenização por delimitadores antes da checagem regex garante a captura do identificador sem falso-negativo.
   - Preservação do Centro Espacial de Trecho: ao calcular o `boundsZoom + 1`, manter o `stepBounds` estritamente contido no par de endereços em trânsito garante que o usuário visualize a rua de destino mesmo quando o algoritmo avaliou dezenas de alternativas longas em outros bairros.
   - Variação legítima entre dossiês: a comparação manual confirmou que o formato permanece estável, enquanto os dados de execução mudam conforme o romaneio e as opções selecionadas. Foram observadas diferenças reais de arquivo, código AT, quantidade de paradas/pacotes, ponto de partida, modalidade aberta/fechada, fórmula/unidade de score, grafo OSM, fingerprint, sequência, distâncias, tempos e rankings.
   - Circuito fechado: quando ativado, o relatório acrescenta o retorno à base, aumenta a contagem de passos e recalcula as métricas dependentes da distância. Em rota aberta, o itinerário termina na última entrega.
   - Cenário neutro: quando não há veículo posicionado, o dossiê informa `Neutro / Primeira Parada Livre` e a interface não apresenta o badge de partida independente; isso é comportamento esperado, não perda de metadado.
3. **Desfecho dos Gates e Conclusão**:
   - `node mentor.mjs task gates TASK-RF-058` executado e 100% aprovado:
     - tipos: APROVADO (`tsc -b`, 8.4s)
     - lint: APROVADO (`eslint .`, 16.0s)
     - testes: APROVADO (suíte completa com 147 testes do laboratório, 113.6s)
     - build: APROVADO (Vite production build, 40.1s)
   - `node mentor.mjs verificar`: APROVADO.
   - Validação manual humana aprovada: zoom, cabeçalho e badges foram conferidos visualmente no navegador; o dossiê foi exportado/copied e comparado em cenários aberto, fechado e neutro.
   - A comparação dos dossiês confirmou que as diferenças são determinadas por variáveis reais de entrada e configuração, mantendo invariantes a estrutura do relatório, a fórmula declarada em cada execução e os metadados correspondentes.
   - Tarefa implementada, testada, validada e autorizada para finalização e commit no Portão 2. Push não autorizado e não executado.
