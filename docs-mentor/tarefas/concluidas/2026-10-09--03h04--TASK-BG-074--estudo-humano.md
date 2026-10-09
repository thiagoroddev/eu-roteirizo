# TASK-BG-074 · Laboratório: versão de receitas no card de resultados, seletor de rotas no mapa e altura fixa no LegInspector

<!-- mentor:plano:inicio -->
## Plano Técnico de Engenharia (Portão 1)

### 1. Contexto e Problema de Fundo
Na condução de experimentos comparativos no Laboratório de Roteirização (`routing-lab`), três deficiências de usabilidade, ergonomia e rastreabilidade visual foram identificadas:
1. **Omissão de Versão de Receita no Card de Resultados:** Uma mesma família de algoritmos pode possuir múltiplas revisões/versões sucessivas (ex: `v1`, `v2`, `v3` de heurísticas como 2-opt, Relocate, SPIKE ou OR-Tools). No card de "Resultados da Rodada" (`ComparisonTable.tsx`), os cabeçalhos das colunas exibem apenas o nome resumido/truncado da receita (`shortName`), e os cards superiores de "Melhor Individual" e "Melhor Agrupada" exibem apenas `recipeName` sem a versão. Isso impossibilita ao operador distinguir qual versão específica do algoritmo alcançou determinada colocação ou score na tabela comparativa.
2. **Fadiga de Rolagem na Inspeção do Mapa:** Quando a rodada é executada, o mapa exibe a rota ativa com um chip informativo flutuante no canto superior esquerdo (`Visualizando no Mapa: ...`). No entanto, esse chip é estático. Para alternar a rota visualizada no mapa entre os concorrentes da rodada, o usuário precisa rolar a página até a tabela comparativa no final da tela e clicar no ícone de visualização. Essa navegação vertical repetida interrompe o fluxo de análise espacial.
3. **Instabilidade Dimensional (Layout Shift) no Card de Inspeção do Trecho (`LegInspector.tsx`):** Ao navegar entre trechos viários sobre o mapa com os botões `<` e `>`, o painel inferior esquerdo de inspeção altera sua altura vertical continuamente porque os textos de endereços variam em extensão e quebram em 1, 2 ou 3 linhas (`break-words`). Esse salto vertical contínuo move os botões sob o cursor do mouse e gera layout shift (CLS). O operador solicitou que a altura do card seja mantida estritamente fixa tanto no modo compacto quanto no modo estendido, variando apenas a largura horizontalmente.

#### Formulação Canônica
Trata-se de **Cumulative Layout Shift (CLS) mitigation in floating HUD overlays & contextual master-detail synchronized controls**:
- Prover metadados discriminatórios de versão em todas as instâncias de exibição de candidatos no painel de ranking.
- Elevar a ação de seleção de contexto (troca de detalhe ativo) diretamente para o cabeçalho do viewport principal (mapa Leaflet), mantendo a sincronização bidirecional com a tabela mestre inferior.
- Estabilizar a geometria vertical do HUD flutuante de inspeção viária com altura fixa e truncamento horizontal com tooltip, permitindo apenas variação de largura.

### 2. O que muda (Arquivo por Arquivo)
1. `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx`:
   - No cabeçalho de cada coluna (`renderColumnHead`), exibir uma tag/badge de versão `v${attempt.recipeVersion}` para qualquer receita que possua versão declarada (ao lado do nome ou junto à indicação de categoria).
   - Nos cards de destaque do topo ("Melhor Individual" e "Melhor Agrupada"), incluir a versão da receita ao lado do nome (`(v${recipeVersion})`).
   - Nas menções textuais de vencedores de coorte e baseline de comparação, incluir a versão quando aplicável.
2. `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`:
   - No chip superior esquerdo (`Visualizando no Mapa:`), quando houver tentativas executadas (`attempts.length > 0`), substituir o elemento estático de texto por um controle interativo `<select>` acessível (`aria-label="Selecionar rota no mapa"` ou `<label>` associado).
   - Cada `<option>` exibe o nome da receita, sua versão `(v${att.recipeVersion})`, quantidade de paradas agrupadas e métricas resumidas.
   - Inclui a opção `"Nenhum roteiro · endereços livres"` (`value=""`) para permitir alternar de volta para a visualização pura de endereços sem percurso.
   - Ao alterar o `<select>`, invoca a prop `onSelectAttempt(e.target.value)`.
   - Isolar a propagação de eventos (`e.stopPropagation()`) para cliques e mudanças no `<select>`.
   - Mantém o fallback estático textual quando não houver tentativas executadas (`attempts.length === 0`) ou quando estiver em modo de criação de cenário (`isCreatingScenario`).
3. `__utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx`:
   - No modo compacto (`!isExpanded`), aplicar altura fixa ao container (ex.: `h-14` ou `h-[52px]`), garantindo que os endereços de origem e destino fiquem cada um em uma única linha com `truncate whitespace-nowrap` e `title={...}`, sem quebrar verticalmente nem alterar a altura do card.
   - No modo estendido (`isExpanded`), aplicar altura consistente/fixa (com scroll interno `overflow-y-auto` quando necessário) e manter os endereços com largura adaptável e altura previsível, eliminando a alteração de altura entre trechos.
4. `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx`:
   - Teste unitário verificando a renderização da versão `v1`, `v2` nos cabeçalhos das colunas de receitas.
   - Teste unitário verificando a presença da versão nos cards de destaque de "Melhor Individual" e "Melhor Agrupada".
5. `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx`:
   - Teste unitário verificando a renderização do `<select>` com as opções de rota e versões correspondentes quando há tentativas.
   - Teste unitário verificando que a mudança no `<select>` dispara `onSelectAttempt` com o `attemptId` correto.
   - Teste unitário verificando que o chip mantém o texto informativo padrão quando não há tentativas.
6. `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx`:
   - Testes unitários verificando a estabilidade de classes de altura fixa e truncamento nos modos compacto e estendido.

### 3. Critérios de Aceite e Comandos de Teste
1. **Versão nas Colunas da Tabela:**
   - Critério: O card de resultados da rodada (`ComparisonTable`) exibe a versão de cada receita executada (ex.: `v1`) no cabeçalho de sua coluna.
   - Teste: `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx > exibe a versao da receita no cabecalho da coluna`
2. **Versão nos Cards de Destaque:**
   - Critério: Os cards de destaque "Melhor Individual" e "Melhor Agrupada" em `ComparisonTable` exibem a versão da receita vencedora.
   - Teste: `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx > exibe a versao nos cards de destaque de melhor receita`
3. **Seletor de Rotas no Topo do Mapa:**
   - Critério: O chip informativo no topo do mapa (`LaboratoryMap`) vira um elemento `<select>` interativo quando há tentativas executadas, permitindo alternar a rota sem rolar a página.
   - Teste: `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx > renderiza select de rotas no topo do mapa quando ha tentativas disponiveis`
4. **Disparo do Evento de Seleção:**
   - Critério: Alterar a opção no `<select>` do mapa dispara `onSelectAttempt` com o identificador correspondente da tentativa.
   - Teste: `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx > dispara onSelectAttempt ao alterar a rota selecionada no select do mapa`
5. **Estabilidade Dimensional do LegInspector:**
   - Critério: O painel `LegInspector` possui altura estritamente fixa nos modos compacto e estendido, acomodando endereços em linha com truncamento e tooltip semântico, eliminando a variação de altura ao avançar ou retroceder trechos.
   - Teste: `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx > mantem altura fixa e classes de estabilidade dimensional nos modos compacto e estendido`

### 4. Riscos e Mitigações
- **Risco:** Texto de endereço longo ficar excessivamente truncado.
  - **Mitigação:** Atribuir `title={label}` nos elementos de texto para permitir leitura completa via tooltip nativo, e flexibilizar a largura do card (`max-w-md` ou similar).
- **Risco:** Sobreposição de eventos do Leaflet com o elemento `<select>`.
  - **Mitigação:** Adicionar `pointer-events-auto` e stopPropagation no container do chip/select (`e.stopPropagation()`).
<!-- mentor:plano:fim -->

## Desfecho e Validação Real

### 1. Comportamento Real Observado
- **Versão de Receitas no Card de Resultados (`ComparisonTable.tsx`):**
  - Cada coluna de receita agora renderiza uma pílula/badge semântico `v${recipeVersion}` (ou formatado de acordo com a versão registrada no motor de tentativa).
  - Os cards de destaque de "Melhor Individual" e "Melhor Agrupada" exibem a versão explicitamente entre parênteses ao lado do nome do algoritmo.
  - Verificado em teste unitário com renderização precisa e validação de acessibilidade.
- **Seletor de Rotas Rápido no Topo do Mapa (`LaboratoryMap.tsx`):**
  - O chip flutuante superior esquerdo foi transformado em um controle nativo `<select id="map-route-selector">` com `aria-label="Selecionar rota no mapa"` e classe `pointer-events-auto`.
  - Ao alternar a rota diretamente pelo `<select>`, a prop `onSelectAttempt` é acionada imediatamente, sincronizando o traçado, as âncoras e a telemetria do mapa sem a necessidade de rolar a página até o card inferior de resultados.
  - Mantém suporte para alternar para a opção de "Endereços livres · sem roteiro" (`value=""`) e preserva fallback textual limpo quando nenhuma tentativa foi executada ainda.
- **Estabilidade Dimensional no Card de Inspeção de Trecho (`LegInspector.tsx`):**
  - O modo compacto contraído agora possui altura estritamente fixa (`h-14`) com controles de navegação `< Trecho X/Y >` e botões de ação fixos (`shrink-0`). O resumo dos endereços de origem e destino utiliza `truncate whitespace-nowrap` e tooltip nativo `title={...}`, eliminando a quebra de linha variável e os saltos verticais sob o cursor do mouse ao navegar pelos trechos.
  - O modo expandido possui altura fixa previsível (`h-[460px]`) com cabeçalho fixo (`shrink-0`) e corpo com rolagem suave vertical (`overflow-y-auto`), além de truncamento nas linhas de endereços para manter consistência milimétrica em qualquer trecho viário ou de caminhada.

### 2. Armadilhas Técnicas e Aprendizados da Sessão
- **Reatividade de Props Semi-Controladas em Componentes React:**
  - O componente `LegInspector` recebia `initialExpanded` para iniciar o estado interno `useState(initialExpanded)`. Quando as props mudavam em rerenders sucessivos (ou alternâncias programáticas externas), o estado interno de abertura não acompanhava. Adicionou-se `useEffect(() => { setIsExpanded(initialExpanded); }, [initialExpanded]);` para garantir sincronização bidirecional e previsibilidade tanto em tempo de execução quanto em testes unitários.
- **Interação de Controles de Formulário Sobre o Mapa Leaflet:**
  - Controles como `<select>` posicionados sobre a camada interativa do Leaflet exigem `pointer-events-auto` e parada de propagação (`e.stopPropagation()`) para que cliques, seleções de menu suspenso e teclas de seta não sejam capturados pelo canvas/SVG do mapa abaixo.

### 3. Desfecho dos Gates Automatizados
- **Tipos:** Aprovado (`tsc --noEmit` código de saída 0).
- **Lint:** Aprovado (`eslint .` código de saída 0, formatado com Prettier).
- **Testes:** Aprovado (104 testes passando nas suítes afetadas, suíte geral 100% verde, código de saída 0).
- **Build:** Aprovado (`vite build` gerado sem erros, código de saída 0).

<!-- mentor:memoria:inicio -->
- **Componentes:** `ComparisonTable.tsx`, `LaboratoryMap.tsx`, `LegInspector.tsx`
- **Padrões Adotados:** Seleção sincronizada mapa/tabela, altura fixa e truncamento com tooltip para eliminação de Layout Shift (CLS), badges de versão canônica.
<!-- mentor:memoria:fim -->

