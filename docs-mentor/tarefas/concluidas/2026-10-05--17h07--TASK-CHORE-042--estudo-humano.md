# TASK-CHORE-042 · Atualizar mentor-agent para v0.16.0

## Plano aprovado (Portão 1, 05/10/26)

**Pedido:** atualizar o mentor-agent de v0.14.0 para v0.16.0 pelo roteiro do pacote (`npm i -D` da tag,
`instalar --forcar`, `entrada migrar`, `resolver-gerados`, `verificar`, gate `testes`, `finalizar`).

**Conferências antes do plano:**

- A tag `v0.16.0` existe no remoto. A atualização cobre duas versões: v0.15 (trabalho paralelo por slots,
  skill e processo de planejamento, `plano status`) e v0.16 (`task desvincular`).
- A única correção local pendente de levar ao pacote era a da TASK-CHORE-039. O `.mentor/scripts/cmd-hooks.ts`
  local é idêntico ao do v0.16.0, então o `instalar --forcar` não perde nada (regra 5 de
  `docs-mentor/melhorias-do-pacote.md`).
- `docs-mentor/melhorias-do-pacote.test.ts` checa a versão v0.14.0 e o patch local da CHORE-039: quebra com a
  atualização e precisa acompanhar.

**Plano:**

1. Pasta principal: `git pull --ff-only`, `task nova` e commit imediato (ID sem colisão entre IAs); `task puxar`
   e `task iniciar`.
2. Worktree próprio: `git worktree add ../eu-roteirizo-wt/chore-042-mentor-v0.16.0 -b chore-042-mentor-v0.16.0 main`
   e `npm ci`. Todo o resto roda nele.
3. Atualização: `npm i -D github:thiagoroddev/mentor-agent#v0.16.0`, `npx mentor instalar --forcar`,
   `node mentor.mjs entrada migrar`, `node mentor.mjs resolver-gerados`, `node mentor.mjs verificar`.
4. Revisão do diff de `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` e skills: as regras próprias do projeto fora do bloco
   do núcleo precisam sobreviver. Sumiu alguma, parar e mostrar.
5. Registros: em `docs-mentor/melhorias-do-pacote.md`, a entrada da CHORE-039 passa a "incorporada no
   mentor-agent v0.16.0"; no teste, versão esperada v0.16.0 e sai a checagem do patch local da CHORE-039;
   narrativa com plano e `## Desfecho`.
6. Gates: `task gate TASK-CHORE-042 testes` e `npm run test:mentor`.
7. Parar com a tarefa aberta até o Portão 2 ("pode fechar"), que autoriza finalizar, commitar, integrar na `main`
   e `push`, pelo fluxo multi-IA do contexto.

**Riscos:** `entrada migrar` reescrever o `AGENTS.md` (coberto pelo passo 4); o núcleo da v0.15 muda o
carregamento (skill `planejamento`) para as próximas tarefas.

**Proporcionalidade:** pediram atualizar pelo roteiro do pacote; proponho o mesmo roteiro num worktree, mais o
ajuste do registro e do teste que dependem da versão. Nenhum artefato novo além da própria tarefa.

## Decisoes tomadas

- **Testes da CHORE-039 removidos, não mantidos.** A regra 7 de `docs-mentor/melhorias-do-pacote.md` manda
  remover o teste da correção quando o pacote a incorpora, e foi assim com as correções incorporadas na v0.13.0.
  A entrada continua no registro, marcada como incorporada, como as anteriores.
- **Checagem do patch local virou checagem de "nenhum patch local".** O teste agora falha se aparecer divergência
  do pacote sem registro, que é o mesmo papel da linha de divergência do `verificar`.
- **`docs-mentor/patches-do-pacote.json` zerado a mão** (`versao_pacote` 0.16.0, `patches` vazio). O CLI não tem
  comando para remover patch incorporado, e `patch listar` já mostrava "nenhum patch" pela versão base nova.
- **Modo de execução do `mentor.mjs` (644 → 755) revertido.** O `instalar` muda o modo do arquivo sem mudar o
  conteúdo; ficaria como ruído no diff.

## O que nao foi feito, e por que

- O `entrada migrar` apontou trechos do modelo antigo que o núcleo já cobre (1 no `AGENTS.md`, 4 no `GEMINI.md`)
  e não apagou nada. Ficaram como estão: limpar texto próprio dos pontos de entrada é decisão à parte, fora do
  pedido de atualizar.

## Testes de descoberta

Nenhuma.

## Aprendizados

- O `instalar --forcar` já avisa quais leis mudam (`nucleo.md`, processos) e sincroniza o bloco do núcleo no
  `AGENTS.md` e as skills; o `entrada migrar` depois disso só diagnostica.
- O `verificar` reprova enquanto a narrativa da tarefa aberta tem marcador de preencher, e o teste local do mentor
  roda o `verificar`: o gate `testes` só fica verde depois da narrativa escrita.

## Roteiro Sugerido de Validacao Manual (Usuario)

Mudança exclusiva do mentor (§2 do núcleo): não toca o app. Sugestão opcional, no terminal: rodar
`node mentor.mjs doctor` e `node mentor.mjs plano status` (comando novo da v0.15) e conferir que respondem sem erro;
na próxima tarefa, observar se o plano passa a seguir a skill `planejamento`.

## Desfecho e Validacao Real

- **Atualização:** `package.json` com `mentor-agent#v0.16.0`; `.mentor/manifesto.json` e
  `contexto.json → versao_do_pacote` em 0.16.0. O `instalar --forcar` trocou `nucleo.md` (+11 -3) e os processos
  `analise-de-impacto`, `entrega`, `rascunho`, `tarefa`, `teste`, e criou `processos/planejamento.md` e
  `processos/trabalho-paralelo.md`. Skills: `planejamento` nova; `test-design` e `ui-design` atualizadas, nas cópias
  `.agents/skills/` e `.claude/skills/`.
- **Pontos de entrada:** no `AGENTS.md` só mudou o bloco do núcleo (§4 planejamento em ondas, §7 validação
  automatizada proporcional, §9 carregamento da skill `planejamento`). As regras próprias do projeto fora do bloco
  ficaram intactas. `CLAUDE.md` e `GEMINI.md` sem alteração.
- **Patch local:** `node mentor.mjs patch listar` mostra versão base 0.16.0, sem patch e sem divergência.
- **Armadilhas:** o gate `testes` falhou duas vezes (1592 de 1593), sempre no teste local que roda o `verificar`.
  Na primeira, o `verificar` reprovava pelos marcadores da narrativa ainda não preenchida. Na segunda, já aprovado,
  a frase mudou na v0.15 de "Quatro familias" para "Cinco familias" (entrou a família de diretrizes arquiteturais,
  ADRs), e o teste procurava a antiga; ajustado. Nenhuma falha de produto.
- **Gates:** `testes` APROVADO pelo `task gate` (1593 testes, evidência em `docs-mentor/.evidencias/`);
  `test:mentor` 4 de 4; `verificar` APROVADO; `typecheck:mentor` sem erro; `lint:mentor` com 0 erros e 9 avisos,
  todos nos scripts do pacote.
