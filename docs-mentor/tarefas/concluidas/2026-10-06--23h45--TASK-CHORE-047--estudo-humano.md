# TASK-CHORE-047 · Melhorias do mentor (épico): dever de ponderar, posse da vaga por worktree, revisão de task e rascunhos por tipo

## Plano do épico

Nasceu em 06/10/26 como a tarefa de reserva da revisão de task e virou épico a pedido do mantenedor ("CHORE-047 -
épico, pra essas 3 questões"), para reunir as melhorias do mentor vistas no uso daquele dia. Cada fatia corrigiu em
`.mentor/` e registrou em `docs-mentor/melhorias-do-pacote.md`, pela regra do topo desse arquivo. As fatias eram
independentes entre si; F2, F3 e F4 foram em sequência só por dividirem `cmd-tarefa.ts` e `cli.ts`.

| Fatia | Tarefa | O que entregou |
|---|---|---|
| F1 | TASK-CHORE-048 | Princípio 8 do núcleo como "O dever de ponderar tudo" e pedido curto como hipótese no §2 |
| F2 | TASK-CHORE-049 | Posse da vaga de execução fora dos arquivos versionados, contada por worktree |
| F3 | TASK-CHORE-050 | `task revisar`: lint só nas linhas novas, habilidades e padrões do que foi tocado, sugestão de criar o que falta |
| F4 | TASK-CHORE-051 | Registro dos achados preso ao código, trava do `finalizar` por perfil, RNF por sinais, inventário agrupado |
| F5 | TASK-CHORE-052 | Rascunhos em pastas por tipo, `anotar --tipo`, aviso do `doctor` e os 29 existentes movidos |

## Desfecho e Validação Real

**Como as fatias compuseram o épico:**

- **TASK-CHORE-048 (F1):** fechada sem validação manual (melhoria exclusiva do mentor). A mudança de postura se
  confirma no uso das ordens curtas.
- **TASK-CHORE-049 (F2):** o caso da RF-085 (pausa que não liberava a vaga em outro worktree) foi reproduzido em
  teste. O limite passou a ser por worktree, decisão do mantenedor no Portão 2 da F1. O registro de posse foi migrado
  neste repositório e já foi usado pelas fatias seguintes: o `iniciar` reservou e o `finalizar` liberou.
- **TASK-CHORE-050 (F3) e TASK-CHORE-051 (F4):** a revisão de task montada, registrada e cobrada no fechamento. O uso
  real levou a três ajustes aprovados: RNF por sinais, inventário agrupado e o lint "não conferido" no lugar de um
  verde falso. A F4 revisou a si mesma com o `--registrar`.
- **TASK-CHORE-052 (F5):** primeira tarefa que tocou código fora do mentor com a revisão de task registrada. A
  validação do mantenedor achou o aviso de planejamento antes da recusa do `--tipo`, corrigido na própria fatia.

**O que ficou para depois, com destino:**

- `escopoExclusivoDoMentor` não reconhece as cópias geradas das skills (`.claude/skills/`, `.agents/skills/`): anotado
  para o pacote em `melhorias-do-pacote.md` (visto na F3; F3 e F5 seguiram as regras normais por isso).
- O `patches-do-pacote.json` guarda uma tarefa por arquivo: anotado na entrada da F2.
- Padrões de React e TypeScript que a revisão sugere criar: TASK-DOC-012.
- Desvios de convenção medidos no app e no laboratório: rascunho `planejamentos/2026-10-06--multirao-de-ui.md`.
- A pasta legada `docs/rascunhos/` ficou fora da F5, por decisão do plano.

**Gates:** cada fatia registrou os seus. As fatias que não contavam como melhoria exclusiva do mentor (F2, F3 e F5)
rodaram o gate `testes` do projeto com vermelho por mutação antes do verde e tiveram validação do mantenedor.

```json mentor:memoria
{
  "resultado": "Cinco melhorias do mentor aplicadas neste projeto e registradas para o pacote: dever de ponderar no nucleo, posse da vaga de execucao por worktree fora do git versionado, revisao de task (montar, registrar, cobrar) com habilidades e padroes do que foi tocado, e rascunhos organizados por tipo.",
  "aprendizados": [
    "Estado versionado nao coordena atividade local: a posse da vaga mora no diretorio git comum",
    "Revisao leve so vale se for honesta sobre o que nao conferiu (lint que ignora arquivo) e presa ao codigo revisado (digest)",
    "Reorganizar documentos exige reescrever links relativos pela posicao antiga e nova, so onde algo moveu"
  ],
  "limites_conhecidos": [
    "Correcoes locais ainda nao levadas ao repositorio do mentor-agent: a proxima atualizacao do pacote precisa leva-las antes (regra 5 de melhorias-do-pacote.md)",
    "escopoExclusivoDoMentor ainda trata as copias geradas das skills como codigo do projeto"
  ]
}
```
