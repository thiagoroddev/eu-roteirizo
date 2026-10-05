# TASK-CHORE-043 · Destravar o Dependabot (EALLOWREMOTE do npm 12 com bundleDependencies do Tailwind 4) e remover o danfojs morto (DanfoTest, ~300 MB com TensorFlow)

<!-- mentor:plano:inicio -->
## Contexto (05/10/26)

A pedido do mantenedor, o mentor comentou `@dependabot rebase` nos seis PRs abertos. #72 (fast-uri) e #73
(undici) foram fechados pelo Dependabot como "up-to-date now" (a migração para Tailwind 4 já tinha atualizado os
dois). Em #66, #67, #68 e #70 ele respondeu "something went wrong"; o log das execuções "Dependabot Updates" mostra
`error code EALLOWREMOTE` / "Fetching non-root packages of type remote have been disabled", desde 21:17, logo
depois do push da TASK-CHORE-041. Às 20:42 a mesma atualização do postcss tinha funcionado.

## Plano 1 (aprovado, depois refutado)

Diagnóstico inicial: o `danfojs` declara o seu `xlsx` por URL do CDN da SheetJS (`xlsx-0.19.3.tgz`), a única
dependência remota fora da raiz; o `.npmrc` tem `allow-remote=root`. O `danfojs` só é importado por
`__utilidades-back-office__/DanfoTest.tsx` e `DanfoTest1.tsx`, experimentos do início do projeto que ninguém
importa (e que importam `bootstrap`, nem instalado), mas está em `dependencies` e puxa o TensorFlow.js (~43 MB +
266 MB). Opções: **A** remover `danfojs` e os dois arquivos (recomendada); **B** `allow-remote=all`. O mantenedor
escolheu A e confirmou a exclusão dos arquivos. A importação de planilhas não depende dele: o app usa o SheetJS
direto em `src/utils/excelProcessor.ts` (`XLSX.read` e `XLSX.utils.sheet_to_json`).

## Replanejamento (aprovado: "plano completo")

Antes do commit, a reprodução local com o npm 12.2.0 (`npm install --package-lock-only` numa cópia de
`package.json`, lockfile e `.npmrc`, sem `node_modules`, como o Dependabot) refutou o diagnóstico:

| | `allow-remote=root` | `allow-remote=all` |
|---|---|---|
| `main` | ✗ EALLOWREMOTE | ✓ postcss 8.5.28 |
| ramo sem danfojs | ✗ EALLOWREMOTE | ✓ postcss 8.5.28, react-router-dom 7.18.4 |

O pacote recusado é `@tailwindcss/oxide-wasm32-wasi` (opcional do Tailwind 4), do registro oficial. Ele tem
`bundleDependencies`; sem `node_modules`, o npm baixa o tarball pela URL do lockfile para ler os embutidos e
classifica isso como busca remota não-raiz. Por isso começou com a migração.

**Plano corrigido:**
1. `.npmrc`: `allow-remote=root` → `allow-remote=all`, com o comentário do caso. É a correção do Dependabot e o
   padrão do npm 11 (mesmo caminho do `allow-git=all` da TASK-BG-037). O lockfile segue travando cada pacote por
   integridade.
2. Remoção do `danfojs`, do `overrides` que só existia para ele e dos dois `DanfoTest*.tsx`: vale por mérito
   próprio (dependência de produção morta, ~300 MB), não como causa.
3. Título da tarefa corrigido.
4. Gates; depois `@dependabot recreate` nos quatro PRs.

**Proporcionalidade:** pediram destravar o Dependabot; uma linha de configuração mais a remoção escolhida pelo
mantenedor. Nenhum artefato novo; o projeto encolhe.
<!-- mentor:plano:fim -->

## Decisoes tomadas

- `allow-remote=all` em vez de remendo no pacote do Tailwind (override para pacote vazio): frágil a cada versão.
- Docs vivas que citavam o danfojs atualizadas: `__utilidades-back-office__/README.md`,
  `docs/contexto-projeto-ai.md` e RNF-07 em `docs/requisitos/nao-funcionais.md`. A REV-001 (achado A07, o ReDoS do
  xlsx 0.19.3 do danfojs) e a DT-008 (nomes antigos `danfo-*` de bancos IndexedDB) ficaram: histórico e outro
  assunto.

## O que nao foi feito, e por que

- `allow-git` continua `all`, sem mudança.
- O PR #67 (jest-dom 6 → 7, versão maior) precisa de tarefa própria depois de recriado.

## Testes de descoberta

Nenhuma. A reprodução do Dependabot foi feita fora do repositório, numa cópia dos três arquivos.

## Aprendizados

- Diagnóstico de falha do Dependabot se confirma reproduzindo: `npm install --package-lock-only` numa pasta só com
  `package.json`, lockfile e `.npmrc`. A hipótese do danfojs parecia sólida (era a única URL não-raiz declarada) e
  estava errada; o teste custou um minuto.
- Com npm 12 e `allow-remote=root`, qualquer pacote com `bundleDependencies` quebra a resolução em árvore limpa,
  mesmo vindo do registro. O `npm ci` e a máquina com `node_modules` não mostram o problema.

## Roteiro Sugerido de Validacao Manual (Usuario)

Opcional, sem efeito visível no app: abrir o app, "Enviar romaneio" com uma planilha real e conferir que importa
como antes (a leitura é do `xlsx`, que não mudou).

## Desfecho e Validacao Real

- **Dependabot (simulado):** com o `.npmrc` novo, `npm install --package-lock-only -D postcss@8.5.28
  eslint-plugin-react-refresh@0.5.7` numa cópia limpa terminou com código 0; com `allow-remote=root`, o mesmo
  comando reproduz o `EALLOWREMOTE` do log do Dependabot.
- **Árvore:** 873 → 825 pacotes no lockfile; `@tensorflow/*` e `danfojs` fora; `npm audit`: 0 vulnerabilidades.
- **Gates:** tipos, lint, testes (suíte inteira, incluindo o importador de planilhas) e build APROVADOS pelo
  `task gates`, evidências em `docs-mentor/.evidencias/`. Sem teste novo: remoção de dependência e configuração
  do npm não têm asserção que fique vermelha; "vermelho antes do verde" dispensado com esse motivo.
