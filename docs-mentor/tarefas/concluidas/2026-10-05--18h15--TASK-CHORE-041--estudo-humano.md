# TASK-CHORE-041 · Seguranca: npm audit acusa 5 vulnerabilidades altas (braces, micromatch, fast-glob e chokidar via tailwindcss 3) e 1 baixa (esbuild) e deixa a esteira vermelha; corrigir sem quebrar o visual

## Diagnóstico (05/10/26)

| Vulnerabilidade | Severidade | Origem | Barra o CI? | Correção |
|---|---|---|---|---|
| esbuild GHSA-g7r4 | baixa | `vite@7.3.5` → `esbuild@0.27.7` | não (CI barra a partir de alta) | resolvida na TASK-CHORE-023 |
| braces GHSA-vfj7-8cjw-p6xm | **alta** (CVSS 7,5) | `tailwindcss@3` → chokidar/micromatch → `braces@3.0.3` | **sim, a única causa** | **não existe**: alerta de 18/09/26 sem versão corrigida; 3.0.3 é a última publicada. As outras 4 "altas" são o mesmo braces visto pelos dependentes |

Problema canônico: vulnerabilidade transitiva sem correção a montante. Saídas consolidadas: tirar o pacote da
árvore ou aceitar o risco com prazo. Override não serve: não há versão boa para onde apontar. Risco real baixo
(DoS por glob aninhado; o braces só expande os globs `content` escritos pelo projeto; dependência de
desenvolvimento, fora do app publicado).

Opções apresentadas: **A** migrar para Tailwind 4 (sai o braces); **B** aceitar o risco com prazo em
`docs-mentor/seguranca/riscos-aceitos.json` e filtrar o audit do CI pelo registro (recomendada pelo mentor);
ignorar (CI vermelho permanente, ruído que esconde regressão real). O mantenedor escolheu **A**.

<!-- mentor:plano:inicio -->
## Plano aprovado (Portão 1, 05/10/26)

**Problema canônico:** atualização de versão maior de framework CSS. Caminho consolidado: codemod oficial
`npx @tailwindcss/upgrade` mais o guia Tailwind v4 do shadcn. Nada que o codemod faz será feito à mão.

**Duas tarefas em sequência, cada uma no seu ramo** (`uma_tarefa_por_ramo`):

1. TASK-CHORE-023: `npm update vite` (7.3.6) → esbuild 0.28.2 dentro do `^7`; gates. Vai antes por ser
   trivial e porque a migração mexe no `vite.config.ts`.
2. TASK-CHORE-041 (esta), M/M:

**O que muda**
- `package.json`: sai `tailwindcss@3`, `tailwindcss-animate` e `autoprefixer` (o v4 prefixa sozinho); entra
  `tailwindcss@4`, `@tailwindcss/vite` e `tw-animate-css` (substituto do `tailwindcss-animate` indicado pelo shadcn).
- `tailwind.config.js` e `postcss.config.js` saem. O tema (cores HSL, `accent2`, `brand-gradient`, raios, fonte
  Hanken Grotesk, animações accordion) vai para `@theme` no CSS. Os tokens de `theme.css` não mudam.
- `vite.config.ts`: plugin `@tailwindcss/vite`.
- `src/styles/global.css`: `@import "tailwindcss" source(none)` + `@source` para `src/`, `index.html` e
  `__utilidades-back-office__/`, o mesmo do `content` atual. Sem isso a detecção automática varre o repositório
  inteiro, inclusive os `report.json` de 100 mil linhas em `.mentor-saidas/`.
- `src/styles/components.css`: o `.app-frame` vira camada nativa; o comentário sobre o `:root` fora da camada
  deixa de valer e será corrigido.
- Classes renomeadas pelo codemod em cerca de 50 `.tsx` (`shadow-sm`→`shadow-xs`, `shadow`→`shadow-sm`,
  `rounded-sm`→`rounded-xs`, `outline-none`→`outline-hidden`, `ring`→`ring-3`, `flex-shrink`→`shrink` etc.).
- `components.json`: `tailwind.config` vazio, como o shadcn espera no v4.
- `docs-mentor/contexto.json`: versão da stack.
- `docs-mentor/padroes-de-stack/tailwind.md`, novo e curto: as IAs escrevem Tailwind 3 de memória; o padrão diz
  onde fica o tema, como declarar classe própria e os nomes que mudaram. Proporcionalidade: pediram migrar,
  proponho também um arquivo de uma página porque sem ele a próxima tarefa reintroduz idioma do v3. O contexto
  dispensava o padrão por "uso padrão", motivo que deixa de valer.

**Riscos visuais atacados diretamente** (o codemod não pega)
1. CSS sem camada vence as classes: no v4 elas ficam em camada nativa; `leaflet.css` e `markerIcon.css` passam a
   vencer. Correção prevista: importá-los em camada em `global.css` (marcadores e popups do mapa).
2. `space-x/y-*` (114 usos) passa a pôr margem embaixo em vez de em cima: pode deslocar listas.
3. Padrões novos: botões sem `cursor: pointer` (restaurar com o trecho oficial de compatibilidade), `hover:` só
   com mouse (melhora no celular), cor do placeholder.
4. Navegadores: Chrome 111+, Safari 16.4+, Firefox 128+; o Samsung M35 está coberto.

**Validação:** gates tipos, lint, testes, build e `npm audit --audit-level=high` com 0 altas; capturas
antes/depois das telas principais (importação, rotas, sumário, mapa, roteiro, laboratório) em largura de
celular; validação manual no celular obrigatória (UI inteira: risco concreto).

**Avaliação:** complexidade moderada; dominante a validação discriminatória (regressão visual não é pega por
teste), depois o acoplamento (toda a UI, mas mecânico). Sem ADR nova: mesma tecnologia da ADR-004, versão maior.
Habilidades: `ui-design` e `test-design`. **Reuso:** tokens de `theme.css`, componentes de `src/components/ui/`
(só reescritos pelo codemod), `tailwind-merge@3` (já é a versão para o v4). **Se der errado:** cada tarefa é um
commit revertível sozinho.

<!-- mentor:plano:fim -->

## Decisoes tomadas

- **Codemod revisado linha a linha, com quatro classes de falso positivo desfeitas:**
  1. Trocou a variante `"outline"` do Badge por `"outline-solid"` em `src/utils/routing/status.ts` e em quatro
     ternários `variant={... : "outline"}` (nome de variante do cva, não classe). Revertido.
  2. Reescreveu comentários e nomes de teste (`drop-shadow`, "ring") em `markerSvg.ts` e em três arquivos de
     teste. Todos os `.ts` fora de componentes foram revertidos: nenhum tinha classe real alterada.
  3. Reescreveu classes do **Bootstrap** em `DanfoTest.tsx` e `DanfoTest1.tsx` (`start-0`→`inset-s-0`). Revertidos.
  4. Converteu `shadow-xs` do laboratório (classe que não existia no v3, sem efeito) em `shadow-2xs`. Restaurado
     `shadow-xs`, que no v4 é a sombra que o autor quis escrever.
- **Plugin do Vite, não PostCSS.** O codemod instalou `@tailwindcss/postcss`; trocado por `@tailwindcss/vite`
  como no plano, e `postcss.config.js` removido.
- **`leaflet.css` e `markerIcon.css` ficaram sem camada, ao contrário do plano.** Ao analisar a cascata: no v3 o
  CSS do Leaflet vinha num chunk carregado depois do CSS principal e vencia os empates com utilitários. Sem
  camada, no v4, ele continua vencendo, que é o comportamento mais próximo do v3. Pôr em camada inverteria isso.
  As capturas do mapa (marcadores, painel, modo roteiro) saíram idênticas pixel a pixel, o que confirma.
- **`space-y` corrigido onde quebrava**, com varredura em tempo de execução (filho com margem própria em pai
  `space-*` nas telas visitadas) e varredura estática do JSX. Dois casos:
  `src/components/ExampleTable.tsx` (sai o `mt-8`, que o `space-y-5` anulava no v3: +12px no v4) e
  `ScenarioEditor.tsx` do laboratório (`space-y-1` vira `gap-1` no `flex-col`, mantendo os 8px do v3).
- **`app-frame` como `@utility`** (o codemod criou `components.utilities.css`): devolvido a `components.css`,
  importado sem `layer()` porque `@utility` precisa ficar no nível de cima.
- **Bloco de compatibilidade de borda do codemod mantido** (`border-color` padrão do v3 em pseudo-elementos) e
  acrescentado o de `cursor: pointer` em botões, do guia oficial.
- **Docs vivas corrigidas** (código é a verdade primária): comentário de `theme.css`,
  `docs/arquitetura/tema-tailwind.md` e evidência da RNF-09 em `docs/requisitos/nao-funcionais.md` apontavam o
  `tailwind.config.js`. ADRs e tarefas concluídas ficaram como histórico.

## O que nao foi feito, e por que

- Migrar os tokens para `oklch` e `@theme inline`, como o guia v4 do shadcn sugere: mudaria cores, fora do
  "sem quebrar o visual". Fica no `Revisar quando` do padrão.
- Diferença residual aceita: no v4, `text-xs` define altura de linha como proporção, e filho com `text-[11px]`
  herda a proporção em vez dos 16px. Dá 1 a 2px a menos de altura em textos com tamanho arbitrário (visto no
  cartão "Cenário ativo" do laboratório). Registrado no padrão.
- O `postcss` continua declarado em `devDependencies`: o Vite o usa por dentro e removê-lo não era o pedido.

## Testes de descoberta

Nenhuma no código de teste: a suíte (jsdom) não aplica CSS. A rede de segurança foi visual, com
`capturar.mjs` (Puppeteer) fora do repositório: 17 capturas em 375px, temas escuro e claro, mais o laboratório.

## Aprendizados

- O `@tailwindcss/upgrade` reescreve qualquer string que pareça classe em `.ts`/`.tsx`, inclusive nome de
  variante, comentário, nome de teste e classe de outro framework. Revisar o diff por substituição
  (`git diff --word-diff=porcelain`) antes de aceitar.
- Comparar capturas pixel a pixel (PIL, diferença por limiar) separa mudança real de ruído de subpixel em
  minutos. Telas idênticas a 0,00% dispensam olhar; as restantes se olham recortadas lado a lado.
- A troca do `space-y` só aparece quando o filho tem margem própria no mesmo eixo. Componente filho (como a
  `ExampleTable`) escapa da varredura estática, porque a margem está na raiz de outro arquivo: só a de tempo de
  execução pegou.

## Roteiro Sugerido de Validacao Manual (Usuario)

Obrigatória nesta tarefa (UI inteira). No worktree: `npm run dev` (ou `npm run dev:lab` para o laboratório),
de preferência no Samsung M35 pela rede local.

1. **Início:** botões "Enviar romaneio", "Testar com romaneio de exemplo" e "Importar roteiro"; abrir
   "Instruções e exemplo de planilha" e conferir o espaço acima de "Exemplo de planilha ideal".
2. **Rotas e sumário:** carregar o exemplo, abrir L-29, alternar "Info Original"/"Info Meu Roteiro".
3. **Configurações (engrenagem):** o diálogo abre centralizado, com animação, e fecha no X e no Cancelar.
4. **Mapa:** marcadores numerados, popups, painel inferior (arrastar), botões + e −.
5. **Criar roteiro:** montar duas ou três paradas; conferir anéis, pontilhados e destaque do marcador selecionado.
6. **Tema claro/escuro** pela lua, em pelo menos uma tela com mapa.
7. **Toque:** botões e chips sem "hover preso" depois do toque; foco visível ao navegar por teclado no
   computador.
8. **Laboratório:** abrir cenário, histórico e os modais de fórmula e receita.

Pontos de atenção: espaçamento de listas, sombras dos cartões (devem estar iguais), cursor de mão nos botões no
computador.

## Desfecho e Validacao Real

- **Segurança:** `npm audit --audit-level=high` → `found 0 vulnerabilities` (código 0). A cadeia
  chokidar/micromatch/fast-glob/braces saiu da árvore; o CI volta a poder ficar verde.
- **Visual (capturas 375px, antes = `main` com Tailwind 3, depois = este ramo):** 12 de 17 telas idênticas a
  0,00% de pixels diferentes, inclusive mapa, modo roteiro, rotas e sumário nos dois temas. Configurações
  (1,3%) e tabela original (1,7–2,4%) só têm deslocamento de subpixel no texto, sem mudança visível. As
  instruções tinham +12px pelo `space-y` e ficaram idênticas depois da correção. O laboratório ficou 2px mais
  curto pela altura de linha herdada (acima). Nenhum erro de página.
- **Build:** CSS principal de 79,6 kB; classes do laboratório presentes (`@source` funcionando).
- **Gates:** tipos, lint, testes (suíte inteira) e build APROVADOS pelo `task gates`, evidências em
  `docs-mentor/.evidencias/`; `verificar` APROVADO.
- **Validação manual:** o mantenedor validou pelo roteiro acima em 05/10/26 ("tudo ok") e aprovou o padrão
  `docs-mentor/padroes-de-stack/tailwind.md`.

```json mentor:memoria
{
  "resultado": "Tailwind 3 -> 4 pelo codemod oficial mais ajustes manuais; braces e a cadeia chokidar/micromatch/fast-glob sairam da arvore e o npm audit --audit-level=high zerou. 12 de 17 capturas identicas a 0,00%, o resto so subpixel; validado no celular pelo mantenedor.",
  "aprendizados": [
    "O @tailwindcss/upgrade reescreve qualquer string parecida com classe: nome de variante cva (outline -> outline-solid), comentarios, nomes de teste e classes de Bootstrap. Revisar com git diff --word-diff=porcelain.",
    "space-y/x no v4 poe margem embaixo do filho; filho com margem propria no mesmo eixo muda o layout. So a varredura em tempo de execucao pega componente filho com margem na raiz.",
    "CSS sem camada (leaflet.css) vence utilitarios no v4; deixar sem camada reproduz o v3, em que o chunk do Leaflet carregava depois.",
    "Captura com Puppeteer + diferenca por limiar em PIL separa regressao real de ruido de subpixel em minutos."
  ],
  "limites_conhecidos": [
    "Textos com tamanho arbitrario (text-[11px]) dentro de text-xs/sm ficam 1 a 2px mais baixos: a altura de linha herdada passou a ser proporcao.",
    "A varredura de space-y cobriu as telas visitadas e o JSX estatico; componentes nao visitados dependem da validacao manual.",
    "Tokens seguem em HSL; a migracao para oklch/@theme inline do guia shadcn v4 ficou de fora."
  ]
}
```
