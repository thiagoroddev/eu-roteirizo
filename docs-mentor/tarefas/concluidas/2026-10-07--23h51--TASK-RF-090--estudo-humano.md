# TASK-RF-090 · StepNavigator: migrar botões de passos para Button shadcn e tokens de tema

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

## 3. Detalhamento da Fatia 4 · TASK-RF-090

### Arquivos
- `__utilidades-back-office__/routing-lab/browser/components/StepNavigator.tsx`
- `__utilidades-back-office__/routing-lab/browser/components/StepNavigator.test.tsx`

### Mudanças Propostas
1. **Substituição de Botões Nativos por `<Button>` do shadcn/ui:**
   - Botão "Copiar Trilha": migrar de `<button>` inline para `<Button variant="outline" size="sm" className="h-7 px-2 text-[11px] gap-1">`, mantendo ícones `Copy` e `Check` com feedback temporal de 2s.
   - Botões de Navegação `<` (Passo anterior) e `>` (Próximo passo): migrar para `<Button variant="outline" size="icon" className="h-7 w-7">`, mantendo atributos de acessibilidade (`aria-label`, `title`), desabilitação nos limites e handlers `handlePrev`/`handleNext`.
   - Indicador de passo central: manter tipografia monospace limpa (`Passo {clampedStep} de {totalSteps}`) com bordas e cores alinhadas aos tokens semânticos `bg-muted text-foreground border-border`.
2. **Harmonização de Badges e Tokens Semânticos:**
   - Usar `<Badge>` do shadcn/ui (`@/components/ui/badge.tsx`) ou classes Tailwind semânticas para os badges de tipo de trilha ("Sequência Explicada" vs "Decisão Observada").
   - Ajustar foco e anéis de acessibilidade (`focus-visible:ring-2 focus-visible:ring-ring`).
3. **Testes Unitários:**
   - Adicionar asserções discriminatórias em `StepNavigator.test.tsx` validando que os elementos de controle são renderizados com variantes acessíveis do shadcn, respeitando os estados desabilitados e disparando os eventos de navegação e cópia.

---

## 4. Critérios de Aceite Verificáveis

1. Botões de navegação de passo (< e >) e ação de copiar trilha migrados para `Button` do shadcn/ui com variantes semânticas e acessibilidade.
2. Estados de desabilitação e navegação funcional mantidos (primeiro passo desabilita voltar, último passo desabilita avançar).
3. Ação de copiar trilha de decisão algorítmica em Markdown para a área de transferência permanece funcional com feedback visual temporário.
4. Badges de classificação da sequência e decisão algorítmica alinhados aos tokens e componentes do design system.
5. Conformidade estrita de tipos TypeScript sem erros (`npm run typecheck`).
6. Conformidade total com regras ESLint sem avisos (`npm run lint`).

---

## 5. Mérito Técnico e Proporcionalidade

- **Problema Canônico:** design-system-migration (migração incremental para design system compartilhado).
- **Discordância:** Nada a objetar.
- **Proporcionalidade:** Pediram migração dos botões do StepNavigator para shadcn e tokens de tema; propomos a substituição pontual dos 3 botões e harmonização dos badges nos 2 arquivos do componente e teste, com custo e complexidade mínimos (`P` / `Baixa`), sem impacto fora do componente.
- **Decisões Aplicáveis:**
  - `ADR-003`: Tailwind CSS e componentes shadcn/ui como base do design system.
  - `ADR-004`: Tratamento resiliente de dados e isolamento de utilitários.
  - `ADR-006`: Camadas de apresentação desacopladas dos modelos de domínio.
- **Reuso:**
  - `src/components/ui/button.tsx`
  - `src/components/ui/badge.tsx`
  - `__utilidades-back-office__/routing-lab/browser/exportUtils.ts`
  - `__utilidades-back-office__/routing-lab/core/exportReport.ts`

<!-- mentor:plano:fim -->

## 6. Desfecho e Validação Real

### Comportamento Observado e Entregas Realizadas
- **Migração para Primitivas shadcn/ui:** Os três botões de interação do navegador de passos (`Passo anterior`, `Próximo passo` e `Copiar Trilha`) foram substituídos por `<Button>` do design system com variantes semânticas (`variant="outline"`, tamanhos `icon` e `sm`).
- **Harmonização de Badges e Tipografia:** O indicador de classificação de decisão ("Sequência Explicada" vs "Decisão Observada") passou a utilizar o componente `<Badge>` (`variant="outline"`), alinhado às cores de tema semânticas (`text-foreground`, `border-border`, `bg-card`).
- **Acessibilidade e Usabilidade:** Atributos de acessibilidade (`aria-label`, `title`) e estados desabilitados (`disabled={clampedStep <= 1}` e `disabled={clampedStep >= totalSteps}`) validados e testados. A ação de cópia com clipboard retém feedback temporário ("Copiado!").
- **Suíte de Testes:** A suíte dedicada `StepNavigator.test.tsx` foi expandida para 6 testes unitários discriminatórios, todos passando com sucesso.

### Desfecho dos Gates Automatizados
- **Tipos (`npm run typecheck`):** APROVADO (zero erros TypeScript).
- **Lint (`npm run lint`):** APROVADO (código formatado pelo Prettier e em conformidade total com ESLint).
- **Testes (`npm run test`):** APROVADO (1731 testes passando em 39s).
- **Build (`npm run build`):** APROVADO (artefato de produção gerado sem falhas).

```json mentor:memoria
{
  "resultado": "Botões e badges do StepNavigator migrados integralmente para primitivas Button e Badge do shadcn/ui, garantindo acessibilidade, consistência de tema e zero regressões nos 1731 testes da suíte.",
  "aprendizados": [
    "Adoção de Button shadcn com variantes icon e sm mantém alinhamento com a barra de ferramentas do mapa e do LegInspector.",
    "Formatação de JSX em componentes de utilidades exige conformidade estrita com o Prettier integrado ao ESLint."
  ],
  "limites_conhecidos": [
    "O controle deslizante de passos permanece como input range nativo estilizado via Tailwind (accent-primary), compatível com dispositivos móveis e desktop sem overhead de dependências externas."
  ]
}
```
