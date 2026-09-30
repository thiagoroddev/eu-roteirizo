# TASK-CHORE-038 · Atualizar dependências vulneráveis e reverdecer a auditoria da CI

## Resumo da correcao

A CI do `main` estava vermelha no passo "Audit dependencies" (`npm audit --audit-level=high`) desde o push da TASK-CHORE-036. O lockfile tinha quatro pacotes com vulnerabilidade alta: `axios` 1.18.0 (dependência direta de runtime), `fast-uri` 3.1.6 (via `danfojs > table > ajv`), `undici` 7.29.0 (via `cheerio`) e `brace-expansion` (ferramentas de desenvolvimento). Todos tinham correção dentro das faixas já declaradas no `package.json`.

Correção: `npm audit fix` sem `--force`. Só o `package-lock.json` mudou: `axios` 1.20.0, `fast-uri` 3.1.8, `undici` 7.30.0 e `brace-expansion` 1.1.21, 2.1.7 e 5.0.12, com transitivas. O `package.json` não mudou.

No mesmo push de 30/09, a CI também falhou no lint: duas violações do Prettier no teste F12 da TASK-CHORE-037, corrigidas no commit `style(light)` anterior a esta tarefa. A CHORE-037 rodou só o `lint:mentor`, que não cobre `docs-mentor/`; o lint do projeto cobre.

## Aprendizados ou armadilhas

- O `npm ci` falhou com EPERM ao apagar `@rollup/rollup-win32-x64-msvc/rollup.win32-x64-msvc.node`: dois servidores Vite do laboratório seguravam o arquivo (porta 5174, deixado pela TASK-BG-033 em 28/09, e porta 5173, `npm run dev:lab` de 29/09). A falha apagou parte da `node_modules`. Com autorização do mantenedor, os dois foram encerrados e o `npm ci` completou. No Windows, parar os servidores de desenvolvimento antes de reinstalar.
- A `node_modules` local estava atrás do lockfile (`typescript-eslint` 8.49 e `vite-plugin-pwa` 1.2 instalados, contra 8.70 e 1.3 no lockfile, desde os merges do Dependabot de 15/09). O `npm ci` alinhou.
- A cláusula `--origem` do `task nova` é lida como referência a registros: texto livre com nomes de pacotes fez o `puxar` recusar. A origem foi corrigida para `titulo-autossuficiente`.

## Roteiro Sugerido de Validacao Manual (Usuario)

Atualizações de patch e minor, sem mudança de comportamento esperada. Se quiser conferir: `npm run dev`, importar um romaneio no app e abrir o laboratório com `npm run dev:lab`.

## Desfecho e Validacao Real

Vermelho confirmado antes da correção: `npm audit --audit-level=high` com 4 altas e 1 baixa. Depois: código 0, registrado no critério 0 pelo CLI. `task gates`: tipos (25 s), lint (62 s), testes (246 s) e build (58 s) aprovados, logs `docs-mentor/.evidencias/logs/TASK-CHORE-038-*-1790789*.log`.

**Aviso de segurança pendente (lista fechada, item 1):** `esbuild` 0.27.7, severidade baixa, GHSA-g7r4-m6w7-qqqr. O servidor de desenvolvimento permite leitura arbitrária de arquivo no Windows, que é o ambiente do mantenedor. A correção existe a partir da 0.28.1, mas o vite 7.3.x exige `esbuild ^0.27.0`; resolver exige vite 8 (versão principal) ou `overrides`. Não bloqueia a CI, que audita a partir de high. A exposição depende de o servidor estar acessível: o laboratório foi iniciado com `--host 127.0.0.1`. Decisão do destino fica com o mantenedor.
