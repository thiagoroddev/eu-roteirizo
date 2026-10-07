# TASK-RF-088 · labMapPopups: módulo isolado de popups e marcadores unificados com dados completos e sem IDs crus

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-07--epico-ui-mapa-laboratorio.md
<!-- mentor:plano:inicio sha256="537ab68f8f68df4c86b8751f24f9856d9b5e7a495f8513996b22086592557363" -->

# Épico: Consistência visual, interação e componentes shadcn na UI do mapa do laboratório (TASK-RF-086)

> Rascunho e plano de épico estruturado em 07/10/26, fatiando os itens do mapa do laboratório levantados em `docs-mentor/rascunhos/planejamentos/2026-10-06--multirao-de-ui.md`.

## 1. Problema e Propósito

A interface do mapa do laboratório de roteirização (`__utilidades-back-office__/routing-lab/browser/components/`) possui acúmulo de elementos HTML nativos (`<button>`) fora do padrão do design system (shadcn/ui), cores soltas e diversas divergências de apresentação e interação:
- **Popups e Marcadores:** divergência de formato e informações entre paradas individuais e agrupadas (informações migram de lugar); ícones de âncora com estilos conflitantes (círculo laranja com carro vs. ponto escuro); ausência do desmembramento de tempo adicional de entrega; exibição de IDs brutos de endereços não confirmados (`addr?:...`).
- **Inspeção de Parada/Trecho:** estouro de layout do botão "Ver Trecho" no card de inspeção; dezenas de botões nativos sem variantes semânticas ou acessibilidade; setas de navegação "Endereço n/N" não sincronizam o enquadramento do mapa.
- **Camadas e Casca do Mapa:** botões sobrepostos com estilos nativos; camadas de ruído ligadas por padrão ("Malha viária descartada" e "Linhas retas aéreas").
- **Navegador de Passos:** botões de controle de algoritmo em HTML nativo.

## 2. Estratégia de Isolamento e Não Concorrência (Várias IAs)

Para evitar qualquer conflito com outras IAs trabalhando em paralelo no projeto (inclusive sessões ativas como a `TASK-SPIKE-006`):
1. **Fronteira Exclusiva:** O escopo do épico fica 100% restrito a `__utilidades-back-office__/routing-lab/browser/components/`. Nenhum arquivo de `src/`, `core/`, `docs/` ou `infra/` é modificado.
2. **Disjunção entre Fatias:** Cada fatia possui arquivos de produção mutuamente exclusivos (`plano.muda` disjunto):
   - **Fatia 1 (TASK-RF-087):** `LegInspector.tsx` e `LegInspector.test.tsx`.
   - **Fatia 2 (TASK-RF-088):** Módulo dedicado novo `labMapPopups.ts` e `labMapPopups.test.ts`.
   - **Fatia 3 (TASK-RF-089):** `LaboratoryMap.tsx` e `LaboratoryMap.test.tsx` (consome `labMapPopups.ts`).
   - **Fatia 4 (TASK-RF-090):** `StepNavigator.tsx` e `StepNavigator.test.tsx`.

---

## 3. Detalhamento das Fatias

### Fatia 1 · TASK-RF-087: Inspeção da Parada e Trecho (`LegInspector`)
- **Arquivos:** `LegInspector.tsx`, `LegInspector.test.tsx`.
- **Mudanças:**
  1. Substituir os 15 `<button>` nativos por `<Button>` (`src/components/ui/button.tsx`) com variantes semânticas (`ghost`, `outline`, `default`, tamanhos `sm` e `icon`).
  2. Ajustar classes Tailwind de layout no rodapé do card para eliminar o estouro do botão "Ver Trecho" (wrap, alinhamento flex e overflow controlado).
  3. Garantir que as setas de paginação interna de endereços ("Endereço n/N") notifiquem a seleção para o mapa atualizar o ponto em evidência.

### Fatia 2 · TASK-RF-088: Módulo de Popups e Marcadores (`labMapPopups`)
- **Arquivos:** `labMapPopups.ts`, `labMapPopups.test.ts`.
- **Mudanças:**
  1. Extrair e padronizar geradores de HTML dos popups de Leaflet:
     - Unificar apresentação entre parada individual e agrupada (a âncora da parada individual passa a receber os totais da parada com o mesmo nível de detalhe).
     - Exibir o tempo adicional de entrega discriminado (tempo base + adicionais por pacote).
     - Sanitizar e formatar endereços com fallback amigável quando o identificador for cru (`addr?:...`).
  2. Unificar geradores de ícones Leaflet para âncoras viárias, garantindo identidade visual consistente.

### Fatia 3 · TASK-RF-089: Casca do Mapa, Camadas e Zoom Automático (`LaboratoryMap`)
- **Arquivos:** `LaboratoryMap.tsx`, `LaboratoryMap.test.tsx`.
- **Mudanças:**
  1. Integrar as funções de `labMapPopups.ts` para renderizar marcadores e popups unificados.
  2. Substituir botões flutuantes nativos por `<Button>` do shadcn/ui.
  3. Configurar estado padrão das camadas do mapa: ligadas apenas *Rota contínua*, *Passo ativo* e *Circuitos a pé*; desligadas *Malha viária descartada* e *Linhas retas aéreas*.
  4. Implementar zoom automático / pan suave centralizando o endereço selecionado dentro de uma parada agrupada.

### Fatia 4 · TASK-RF-090: Navegação de Passos do Algoritmo (`StepNavigator`)
- **Arquivos:** `StepNavigator.tsx`, `StepNavigator.test.tsx`.
- **Mudanças:**
  1. Substituir tags `<button>` nativas por `<Button>` do shadcn/ui.
  2. Alinhar tipografia, espaçamentos e tokens com o design system do laboratório.

---

## 4. Reuso de Componentes Existentes
- Primitivas shadcn existentes em `src/components/ui/`: `Button`, `Badge`, `Card`.
- Ícones de `lucide-react`.
- Formatação de tempo e distância de `routing-lab/core/`.

<!-- mentor:plano:fim -->

## Plano Detalhado de Engenharia (Fatia 2 · TASK-RF-088)

### 1. Propósito e Arquitetura da Solução
Criar um módulo novo e desacoplado (`__utilidades-back-office__/routing-lab/browser/components/labMapPopups.ts`) acompanhado de sua suíte completa de testes unitários (`__utilidades-back-office__/routing-lab/browser/components/labMapPopups.test.ts`).

O objetivo é isolar e unificar a geração de HTML de popups, tooltips e marcadores Leaflet do laboratório de roteirização, resolvendo:
1. **IDs Crus de Endereço (`addr?:...`):** Função `formatFriendlyAddress` sanitiza identificadores gerados no romaneio (como `addr?:avenida epitacio pessoa s n...@-22.98...`, `addr:rua...|123` ou `addr!:12`), convertendo para nomes legíveis e amigáveis ao operador.
2. **Tempo de Atendimento Desmembrado:** Função `renderDeliveryServiceTimeHtml` calcula e formata explicitamente a discriminação entre o tempo de serviço base (unidades de entrega) e o tempo adicional decorrente de múltiplos pacotes, garantindo transparência operacional.
3. **Popup e Tooltip Unificado de Âncora Viária:** Função `buildAnchorTooltipHtml` unifica a estrutura de dados e métricas apresentadas na âncora do veículo, garantindo paridade de detalhe entre paradas individuais (singletons) e agrupadas (com total de endereços, pacotes, caminhada, atendimento discriminado, parada de veículo e tempo total).
4. **Ícone de Âncora Viária Padronizado:** Função `createAnchorIcon` gera instâncias padronizadas de `L.DivIcon` com estética consistente (`🚗` em círculo laranja `#ea580c`, borda e sombra uniformes), eliminando a disparidade anterior entre marcadores escuros e laranjas.
5. **Formatadores Auxiliares de Distância e Tempo:** Centralização de `formatDist`, `formatDuration` e `walkTotalsHtml` para uso consistente entre componentes do mapa.

### 2. Arquivos Modificados / Criados
- `__utilidades-back-office__/routing-lab/browser/components/labMapPopups.ts` (novo)
- `__utilidades-back-office__/routing-lab/browser/components/labMapPopups.test.ts` (novo)

### 3. Critérios de Aceite e Testes
- `formatFriendlyAddress`: sanitiza strings e IDs com prefixos `addr?:`, `stop_addr?:`, `addr:...|...` e `addr!:`, com fallback para o próprio texto quando limpo.
- `renderDeliveryServiceTimeHtml`: retorna HTML discriminando `(base: X + N pacotes adicionais: Y)`.
- `buildAnchorTooltipHtml`: gera tooltip rico com totais de caminhada, atendimento, overhead e tempo total tanto para modalidade agrupada quanto individual.
- `createAnchorIcon`: constrói `L.DivIcon` com classe `routing-lab-stop-anchor-pin` e dimensões consistentes.
- `npm run typecheck` e `npm run lint`: conformidade total sem erros.

## Desfecho e Validação Real

O módulo desacoplado `labMapPopups` e sua respectiva suíte de testes unitários foram criados e validados com êxito, entregando a infraestrutura que unifica a apresentação visual e informativa do mapa do laboratório.

### 1. Comportamento Observado e Entregas
- **Módulo `labMapPopups.ts` criado:**
  - `formatFriendlyAddress`: sanitiza identificadores crus de endereços (`addr?:...`, `stop_addr?:...`, `addr:...|...` e `addr!:...`), convertendo-os para nomes e logradouros em Title Case limpo e sem poluição de coordenadas `@...`.
  - `renderDeliveryServiceTimeHtml`: desmembra matematicamente o tempo de atendimento em tempo base e tempo adicional decorrente de múltiplos pacotes, exibindo-os com transparência (ex.: `(base: 3 min + 2 pacotes adicionais: 1 min)`).
  - `buildAnchorTooltipHtml`: unifica a estrutura de tooltips de âncoras viárias, oferecendo a paradas individuais o mesmo rigor de métricas antes restrito a paradas agrupadas (veículo estacionado, quantidade de endereços e pacotes, caminhada, atendimento, parada do veículo e tempo total).
  - `createAnchorIcon`: padroniza o ícone Leaflet `L.DivIcon` para âncoras viárias (`🚗` em círculo laranja `#ea580c` com borda branca e sombra destacada).
  - `formatDist`, `formatDuration` e `walkTotalsHtml`: utilitários reutilizáveis de tempo e distância.
- **Suíte de Testes `labMapPopups.test.ts` (20 testes passando):**
  - Cobertura completa de formatação de distâncias e durações.
  - Testes discriminatórios para sanitização de todos os formatos de IDs de endereços importados.
  - Verificação de decomposição de tempo de atendimento em cenários de 1 pacote, múltiplos pacotes e pacotes adicionais singulares/plurais.
  - Validação de paridade de conteúdo entre tooltips individuais e agrupados.
  - Testes de construção e propriedades do `L.DivIcon` de âncora viária.

### 2. Armadilhas e Aprendizados de Ambiente
- **Leaflet DivIcon em Vitest/JSDOM:** O construtor `L.divIcon` não depende de inicialização de canvas ou mapa Leaflet ativo no DOM, permitindo testes unitários ultrarrápidos e determinísticos sem mocks artificiais.
- **Estrutura de Modelos Operacionais:** O cálculo de tempo em `OperationalAssumptions` suporta modelos como `app_profile` e `per_point_and_package`. A função `renderDeliveryServiceTimeHtml` foi projetada para aceitar tanto `NormalizedDelivery` individual quanto vetores de entregas ou objetos pré-consolidados `DeliveryServiceBreakdown`.
- **Prettier e ESLint:** Conformidade de quebras de linha e indentação alinhada via `eslint --fix`.

### 3. Resultado dos Gates
- **tipos:** APROVADO (`tsc -b`, código 0).
- **lint:** APROVADO (`eslint .`, código 0).
- **testes:** APROVADO (`vitest run`, código 0 em toda a suíte).
- **build:** APROVADO (`vite build`, código 0).

```json mentor:memoria
{
  "resultado": "Módulo labMapPopups.ts e suíte labMapPopups.test.ts criados com 20 testes unitários verdes, unificando apresentação de popups, desmembramento de tempo de atendimento e ícone de âncora viária",
  "aprendizados": [
    "Identificadores addr?: com coordenadas anexadas via @ são higienizados preservando o nome legível em Title Case",
    "L.divIcon constrói instâncias limpas em jsdom sem necessidade de renderizar container de mapa Leaflet",
    "Manter o módulo desacoplado permite consumo direto por LaboratoryMap.tsx na Fatia 3 sem introduzir acoplamentos circulares"
  ],
  "limites_conhecidos": [
    "A substituição das funções inline de LaboratoryMap.tsx pelos geradores de labMapPopups.ts é escopo exclusivo da Fatia 3 (TASK-RF-089)"
  ]
}
```


