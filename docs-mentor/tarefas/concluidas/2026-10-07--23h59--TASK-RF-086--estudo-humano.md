# TASK-RF-086 · Consistência visual, interação e componentes shadcn no mapa do laboratório

Plano de referencia: `docs-mentor/rascunhos/planejamentos/2026-10-07--epico-ui-mapa-laboratorio.md`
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

## 5. Desfecho e Validação Real

### Síntese da Conclusão do Épico
Todas as 4 fatias técnicas planejadas para o épico `TASK-RF-086` foram executadas, validadas e integradas com sucesso:
1. **Fatia 1 (`TASK-RF-087`):** Migração de 15 botões do `LegInspector` para `Button` shadcn, resolução de overflow no rodapé e empilhamento vertical limpo de endereços origem/destino sem truncamentos.
2. **Fatia 2 (`TASK-RF-088`):** Criação do módulo `labMapPopups.ts` com geradores seguros de popups Leaflet, unificação métrica entre paradas individuais e agrupadas e sanitização de identificadores crus (`addr?:...`).
3. **Fatia 3 (`TASK-RF-089`):** Refatoração da casca do mapa (`LaboratoryMap.tsx`), camadas padrão limpas, paridade de numeração ordinal entre card e mapa (`Parada #1`), circuitos a pé com ciclo completo e volta ao veículo, e interações suaves de zoom/pan.
4. **Fatia 4 (`TASK-RF-090`):** Migração dos controles de passo e cópia do `StepNavigator` para primitivas `Button` e `Badge` shadcn com acessibilidade semântica.

### Validação Real do Produto
O resultado consolidado foi testado na prática no laboratório com romaneio real de 48 entregas (cenário "Minha rota", 83 pacotes), comprovando estabilidade operacional, fidelidade visual de alto padrão e integridade analítica das camadas viária e pedestre.

### Gates do Projeto
Toda a suíte de testes (1731 testes), tipagem estrita do TypeScript, lint do ESLint e build de produção encontram-se 100% verdes.

```json mentor:memoria
{
  "resultado": "Épico concluído com sucesso: todas as 4 fatias entregues, casca do mapa, inspeção, popups e controles migrados para o design system shadcn/ui com paridade analítica e zero regressões.",
  "aprendizados": [
    "Divisão estrita em 4 fatias ortogonais com escopos de arquivo mutuamente exclusivos eliminou qualquer atrito ou concorrência com outras tarefas do projeto.",
    "A padronização das âncoras viárias e popups em módulo dedicado acelerou a fidelidade visual e a manutenibilidade do laboratório."
  ],
  "limites_conhecidos": [
    "Melhorias futuras de renderização avançada (ex: clusterização gráfica massiva em centenas de paradas) poderão ser abordadas em novas tarefas específicas de performance."
  ]
}
```
