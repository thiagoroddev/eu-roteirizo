# TASK-CHORE-023 · Atualizar esbuild para corrigir GHSA-g7r4-m6w7-qqqr (leitura de arquivo pelo servidor de desenvolvimento no Windows)

## Plano aprovado (Portão 1, 05/10/26)

Primeira de duas tarefas do pedido "resolver as pendências de vulnerabilidades"; a segunda é a TASK-CHORE-041
(migrar para Tailwind 4, que tira o `braces` da árvore). O contexto exige uma tarefa por ramo, então esta vai
antes, sozinha, porque é trivial e porque a migração mexe no `vite.config.ts` logo depois.

**Diagnóstico:** `vite@7.3.5` → `esbuild@0.27.7`, dentro da faixa vulnerável `>=0.27.3 <0.28.1`
(GHSA-g7r4-m6w7-qqqr, severidade baixa: leitura arbitrária de arquivo pelo servidor de desenvolvimento no
Windows). O `npm audit --audit-level=high` do CI não barra por ela; quem deixa o CI vermelho é o `braces`, tratado
na CHORE-041.

**O que muda:** `npm update vite` (o `^7.2.4` declarado já aceita 7.3.6, que passa a aceitar
`esbuild ^0.27.0 || ^0.28.0`) e `npm update esbuild` para resolver 0.28.2. Só o `package-lock.json` muda.

**Validação:** gates tipos, lint, testes e build; `npm audit` sem o esbuild.

**Proporcionalidade:** pediram resolver a vulnerabilidade; proponho só atualizar o lockfile dentro das faixas já
declaradas. Nenhum artefato novo.

## Decisoes tomadas

- `npm update vite` sozinho trouxe o vite 7.3.6, mas manteve o `esbuild@0.27.7`, que ainda satisfaz a faixa nova.
  Foi preciso `npm update esbuild` para o npm escolher a 0.28.2. O `package.json` não mudou.

## O que nao foi feito, e por que

- O `braces` (alto, sem correção publicada) continua; sai da árvore na TASK-CHORE-041, com a migração para
  Tailwind 4.

## Testes de descoberta

Nenhuma.

## Aprendizados

- Atualizar o pai de uma dependência transitiva não basta quando a versão instalada ainda cabe na faixa nova:
  é preciso atualizar a transitiva pelo nome.
- O gate `testes` inclui `docs-mentor/melhorias-do-pacote.test.ts`, que roda o `verificar`. Enquanto a narrativa da
  tarefa aberta tem marcador de preencher, esse teste falha: escrever a narrativa antes de rodar os gates.

## Roteiro Sugerido de Validacao Manual (Usuario)

Sem efeito visível no app. Opcional: `npm run dev`, abrir o app no navegador e conferir que carrega e recarrega ao
salvar um arquivo (o esbuild é quem transforma o código no servidor de desenvolvimento).

## Desfecho e Validacao Real

- **Resultado:** `npm ls esbuild` mostra uma única cópia, `esbuild@0.28.2`, sob `vite@7.3.6`. O `npm audit` deixou
  de listar o esbuild; sobra só a cadeia do `braces` (5 altas), objeto da CHORE-041.
- **Armadilha:** a primeira bateria de gates parou no `testes` (1592 de 1593) pelo teste do mentor que roda o
  `verificar`, reprovado pelos marcadores desta narrativa ainda em branco. Nenhuma falha de produto.
- **Servidor de desenvolvimento:** `vite` subiu com o esbuild 0.28.2 e serviu `/` e `/src/main.tsx` com HTTP 200
  (transformação do TSX pelo esbuild funcionando).
- **Validação manual:** o mantenedor rodou `npm run dev` no worktree e validou o app em 05/10/26.
- **Gates:** tipos, lint, testes (1593) e build APROVADOS pelo `task gates`, evidências em `docs-mentor/.evidencias/`.
