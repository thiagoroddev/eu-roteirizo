# TASK-CHORE-030 · Flexibilizar hook de pre-push permitindo envio de ramos com commit diferente do HEAD local

Tratar o achado de auditoria `AUD-005-R04`, que identificou rigidez excessiva na verificação de consistência entre `shaLocal` e `HEAD` no hook de pre-push (`.mentor/scripts/cmd-hooks.ts`). Atualmente, o hook barra o push com `return 1` se o commit enviado diferir do HEAD local, quebrando fluxos Git legítimos (como envio de outros ramos locais ou uso de `git worktree`).

## User Review Required

> [!NOTE]
> A flexibilização substitui o `return 1` fatal por:
> 1. Detecção transparente de branches ativas em `git worktree` secundários (`git worktree list --porcelain`).
> 2. Mensagem de aviso explícito (`console.warn`) quando o commit não é o `HEAD` do checkout atual, informando que os gates locais avaliaram o working tree corrente e que a esteira remota do GitHub validará o PR.

## Proposed Changes

### CI e Hooks do Mentor

#### [MODIFY] `.mentor/scripts/cmd-hooks.ts`
- Adicionar função auxiliar `shaEstaEmWorktree(raiz: string, sha: string): boolean` utilizando `git worktree list --porcelain`.
- No bloco 3.3 do `prePush()`:
  - Se `shaLocal !== headAtual`:
    - Se `shaEstaEmWorktree(c.raiz, naoCasam[0]!.shaLocal)` retornar verdadeiro, emitir log indicando envio a partir de worktree sem erro.
    - Caso contrário, emitir `console.warn` detalhando a divergência entre o commit enviado e o working tree atual, sem abortar com `return 1`.

#### [MODIFY] `docs-mentor/melhorias-do-pacote.test.ts`
- Adicionar testes de integração cobrindo:
  1. Envio via `hooks --pre-push` de commit em ramo alternativo diferente do HEAD com status de saída `0` e presença de aviso no log.
  2. Envio de commit vinculado a `worktree` secundário com status `0`.

#### [MODIFY] `docs-mentor/melhorias-do-pacote.md`
- Registrar a melhoria local da `TASK-CHORE-030`, documentando a causa identificada na auditoria `AUD-005`, os casos cobertos e o caminho de proposta upstream.

#### [MODIFY] `docs-mentor/patches-do-pacote.json`
- Registrar patch local de `scripts/cmd-hooks.ts` via `node mentor.mjs patch registrar scripts/cmd-hooks.ts --tarefa TASK-CHORE-030`.

## Verification Plan

### Automated Tests
- Executar os testes dedicados das melhorias do mentor:
  ```powershell
  npx vitest run docs-mentor/melhorias-do-pacote.test.ts
  ```
- Executar os gates da tarefa:
  ```powershell
  node mentor.mjs task gate TASK-CHORE-030 tipos
  node mentor.mjs task gate TASK-CHORE-030 lint
  node mentor.mjs task gate TASK-CHORE-030 testes
  node mentor.mjs task gate TASK-CHORE-030 build
  ```
- Validar integridade do pacote e patches:
  ```powershell
  node mentor.mjs patch listar
  node mentor.mjs verificar
  ```

### Manual Verification
- N/A para interface de usuário ou persistência do produto (trata-se de ajuste interno em hook de CI e barreira de pre-push com testes automatizados dedicados).

## Decisoes tomadas
Substituir a checagem fatal `return 1` por aviso informativo (`console.warn`) com detecção prévia de worktrees secundários, preservando a proteção contra commits de código desmarcados e working tree sujo, mas liberando envios remotos de outros branches locais.

## O que nao foi feito, e por que
Não foi desativada a checagem de working tree sujo em arquivos de código (bloco 3.3 anterior), pois alterações não commitadas em código ativo continuam sendo risco real para a execução dos gates locais.

## Testes de descoberta
Durante a elaboração dos testes automatizados de integração, identificou-se que um branch recém-criado a partir de HEAD (`git branch ramo-wt`) possui exatamente o mesmo commit que o checkout principal (`shaWt === headAtual`), fazendo com que `naoCasam` seja vazio e não exercite a lógica de worktree. Para cobrir o caso real com fidelidade, o teste cria um commit exclusivo dentro do worktree secundário (`git commit -m 'chore: commit no worktree'`), garantindo que `shaLocal !== headAtual` e validando o reconhecimento explícito do worktree.

## Aprendizados
Hooks de pré-push precisam ser tolerantes a padrões de trabalho distribuídos no Git (como múltiplos worktrees ou envios de tags/ramos secundários a partir da branch principal). Restrições que assumem um modelo estritamente sequencial com checkout único geram atrito desnecessário e forçam os desenvolvedores a desativar hooks com `--no-verify`. O equilíbrio correto é alertar com `console.warn` sobre o contexto de execução local e delegar a verificação hermética final do PR para a esteira remota do GitHub Actions.

## Desfecho e Validacao Real
1. Comportamento real observado:
- A execução de `hooks --pre-push` simulando envio de ramo alternativo divergente do HEAD passou com código de saída 0 e emitiu o aviso explicativo alertando sobre a execução dos gates locais sobre a árvore ativa.
- A simulação de commit ativo em worktree secundário reconheceu a existência do worktree e concluiu com sucesso (código 0).
- Todos os 46 testes de integração do mentor em `melhorias-do-pacote.test.ts` passaram com 100% de sucesso.
- O patch de `.mentor/scripts/cmd-hooks.ts` foi registrado e reconhecido pelo `node mentor.mjs patch listar` e `node mentor.mjs verificar`.

2. Armadilhas e peculiaridades de ambiente:
- No Windows, comandos Git que manipulam worktrees exigem limpeza forçada no encerramento dos testes (`git worktree remove --force`) para liberar handles de diretórios e evitar erros `EBUSY` em pastas temporárias.

3. Desfecho dos gates:
- `tipos`: APROVADO (12.4s)
- `lint`: APROVADO (30.1s)
- `testes`: APROVADO (113.5s)
- `build`: APROVADO (29.1s)
- Critérios [0] e [1] evidenciados com código 0 via `mentor task criterio`.
