# TASK-RF-087 · LegInspector: substituir botões por Button shadcn, corrigir vazamento de layout e preparar foco de endereço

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

## Plano Detalhado de Engenharia · Fatia 1

### 1. Arquivos Tocados (`plano.muda`)
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx`:
  - Importar `Button` de `../../../../src/components/ui/button`.
  - Substituir todos os 15 elementos `<button>` nativos por `<Button>` com variantes apropriadas (`variant="outline"`, `variant="ghost"`, `variant="default"`, `size="sm"` / `size="icon"`).
  - Reestruturar o cabeçalho da inspeção de parada (`focusedStop`) para eliminar o estouro do botão "Ver Trecho":
    - Linha superior: título da parada ("Inspeção da Parada #N/Total") e botões de ação à direita ("Ver Trecho" e fechar).
    - Sub-barra de navegação: "Endereço #A/B" com botões de navegação `<` e `>`.
  - No modo compacto (pílula) e expandido de trecho veicular, migrar botões para `<Button>`.
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx`:
  - Adicionar testes verificando ausência de quebras, correta emissão de eventos e renderização dos botões shadcn.

### 2. Critérios de Aceite Verificáveis
1. `npm test -- __utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx` (suíte 100% verde).
2. `! grep -n '<button' __utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx` (nenhuma tag `<button>` nativa remanescente).
3. `npm run typecheck` (zero erros de tipagem).
4. `npm run lint` (zero violações de lint).

### 3. Decisões Arquiteturais e Reuso
- **ADR-004**: Uso obrigatório dos componentes primitivos shadcn/ui.
- **ADR-006**: Cores mapeadas para tokens semânticos do tema (`border-border`, `bg-card`, `text-foreground`, etc.).
- **Reuso**: `src/components/ui/button.tsx` (`Button`), ícones `lucide-react`.

### 4. Proporcionalidade e Avaliação
- Escopo limitado estritamente a 1 componente do laboratório e sua suíte de testes.
- Carga: `P` (2 arquivos). Complexidade: `Baixa`. Dimensão dominante: `validacao_discriminatoria`.

## Desfecho e Validação Real

A migração de botões e o ajuste de layout do painel de inspeção de trechos e paradas (`LegInspector`) foram concluídos com sucesso.

### 1. Comportamento Observado e Entregas
- **15 botões nativos migrados:** Todos os elementos `<button>` nativos em `LegInspector.tsx` foram convertidos para a primitiva `<Button>` do design system (`src/components/ui/button.tsx`), aplicando variantes semânticas (`outline`, `ghost`, `default`, tamanhos `sm` e `icon`) e tokens de tema (`text-foreground`, `border-border`, etc.).
- **Estouro de layout eliminado:** O cabeçalho da inspeção de parada foi reestruturado em duas linhas lógicas:
  - A linha superior acomoda o título da parada e os botões de ação à direita ("Ver Trecho" e botão fechar), garantindo espaço horizontal e eliminando o vazamento lateral do botão "Ver Trecho".
  - A sub-barra acomoda a navegação entre endereços da parada ("Endereço #A/B" com botões acessíveis `<` e `>`).
- **Suíte de testes enriquecida:** Adicionados cenários em `LegInspector.test.tsx` cobrindo acionamento das ações de cabeçalho e navegação nos modos contraído e expandido (13 testes passando).

### 2. Armadilhas e Aprendizados de Ambiente
- **Contratos de texto no DOM:** Manter a interpolação `Endereço #{idx}/{total}` dentro do mesmo elemento de texto garante retrocompatibilidade com buscas `getByText` do Testing Library e leitura contínua por leitores de tela.
- **Tipagem de modelo:** O domínio do laboratório define `LabStopKind` como `"singleton" | "grouped"`, exigindo coerência em mocks e contratos de teste.

### 3. Resultado dos Gates
- **tipos:** APROVADO (`tsc -b`, código 0).
- **lint:** APROVADO (`eslint .`, código 0, formatado com Prettier).
- **testes:** APROVADO (suíte de testes completa, código 0).
- **build:** APROVADO (geração de artefatos de produção sem erros, código 0).

```json mentor:memoria
{
  "resultado": "15 botões nativos substituídos por Button shadcn em LegInspector.tsx, vazamento de layout do botão Ver Trecho resolvido com reorganização em duas linhas do cabeçalho e suíte de testes ampliada com 100% de aprovação nos gates",
  "aprendizados": [
    "Dividir o cabeçalho de inspeção em título/ações no topo e sub-barra para paginação de endereços resolve o estouro em larguras restritas (max-w-sm) sem perder densidade de informação",
    "LabStopKind utiliza 'singleton' para paradas individuais no modelo de dados do laboratório"
  ],
  "limites_conhecidos": [
    "A sincronização do enquadramento/zoom no mapa Leaflet ao trocar de endereço via setas do LegInspector será conectada na Fatia 3 (TASK-RF-089) através dos callbacks onPrevAddress e onNextAddress"
  ]
}
```

