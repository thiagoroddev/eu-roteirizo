# TASK-CHORE-077 · Atualizar mentor-agent para v0.18.0

## Plano

Pedido original: "pode trazer pra o eu roteirizo".

Problema canonico: atualizacao de dependencia vendorizada (vendored dependency upgrade).

O que muda:

- `package.json`: mentor-agent de `github:thiagoroddev/mentor-agent#v0.17.0` para `#v0.18.0`.
- `package-lock.json`: resolucao do mentor-agent 0.18.0.
- `.mentor/` e `mentor.mjs`: sobrescritos por `npx mentor instalar --forcar`. As copias das skills em `.agents/skills` e `.claude/skills` seriam regeneradas se a fonte mudasse.
- `docs-mentor/patches-do-pacote.json`: versao_pacote 0.18.0 e lista de patches vazia. Os cinco arquivos locais agora sao os do pacote.
- `docs-mentor/melhorias-do-pacote.md`: saem as tres entradas ainda aplicadas aqui (TASK-DOC-006, TASK-BG-097, TASK-BG-095), porque a v0.18.0 as trouxe.
- `docs-mentor/melhorias-do-pacote.test.ts`: saem D006-1 a D006-5 e C095-1 e C095-2. O bloco de integridade passa a esperar 0.18.0.
- `docs-mentor/contexto.json`: `_meta.versao_do_pacote` 0.18.0, gravada pelo instalar.
- `AGENTS.md`: o bloco gerado do nucleo ja coincidia com o `nucleo.md` da v0.18.0, entao o instalar nao reescreveu o arquivo.

Antes do `instalar --forcar`, os cinco patches locais (`scripts/cmd-revisar.ts`, `scripts/cmd-tarefa.ts`, `scripts/cobertura-incremental.ts`, `nucleo.md`, `scripts/cmd-hooks.ts`) foram comparados com a tag e estavam identicos. `scripts/cmd-auditar.ts` e `scripts/sensivel.ts` estavam atras do pacote: a v0.18.0 traz a negacao de mencao e a evidencia do dossie, que este projeto ainda nao tinha copiado.

Criterios: manifesto e pacote em 0.18.0; `patch listar` sem patch local; `verificar` e `doctor` com saida 0; nenhuma entrada "aplicada aqui".

## Decisoes tomadas

A regra 7 de `docs-mentor/melhorias-do-pacote.md` manda remover a entrada e o teste quando a versao traz a correcao. As tres entradas que ainda diziam "aplicada aqui" sairam. As entradas antigas, ja marcadas como incorporadas na v0.17.0, ficam como historico.

A posse orfa da TASK-BG-102 e da TASK-SPIKE-009 foi liberada para esta tarefa poder iniciar. Os worktrees delas ja nao existiam. As duas tarefas continuam abertas, em execucao no registro.

## O que nao foi feito, e por que

A pasta principal continua na v0.17.0 ate o fechamento integrar este ramo. Nada do produto (telas, rotas, calculo) foi alterado.

O `npm audit` deste worktree continua com 26 vulnerabilidades (1 baixa, 15 moderadas, 9 altas, 1 critica). A troca do mentor-agent mudou um pacote e a contagem ficou igual a de antes da troca. Nao foi investigada nesta tarefa.

## Testes de descoberta

Nenhuma borda nova. Os testes D006 e C095 ja existem no pacote e sairam daqui.

## Aprendizados

`patch listar` deixa de enxergar um registro velho quando o arquivo local passa a coincidir com o manifesto novo. O `docs-mentor/patches-do-pacote.json` precisa ser esvaziado na mao, senao o registro mente mesmo com a saida limpa.

## Roteiro Sugerido de Validacao Manual (Usuario)

Nao ha tela nova. Para conferir a versao neste worktree:

```bash
npm --prefix /run/media/thiagorod/HD-Ubuntu/repo-meus-ubuntu/eu-roteirizo-wt/task-chore-077 exec -- node mentor.mjs patch listar
```

A saida esperada cita a versao base 0.18.0 e nenhum patch local.

## Desfecho e Validacao Real

A instalacao no worktree ficou na 0.18.0: `package.json`, `node_modules/mentor-agent/package.json`, `.mentor/manifesto.json` e `docs-mentor/contexto.json` concordam. `patch listar` nao achou divergencia. `verificar` chegou a reprovar so porque a narrativa desta tarefa ainda tinha marcador; o marcador foi preenchido nesta secao. Nao houve armadilha de tela, cache ou persistencia do produto. A posse orfa das duas tarefas antigas foi o unico obstaculo de ambiente, e a liberacao nao fechou nenhuma delas. O gate de testes desta tarefa ainda sera registrado pelo comando do mentor.

```json mentor:memoria
{
  "resultado": "O worktree da TASK-CHORE-077 ficou no mentor-agent 0.18.0, sem patch local e sem entrada aplicada aqui.",
  "aprendizados": [
    "Os cinco patches locais ja eram identicos a tag; cmd-auditar.ts e sensivel.ts e que a versao ainda precisava trazer.",
    "Esvaziar patches-do-pacote.json faz parte da atualizacao: o patch listar nao apaga o registro velho sozinho."
  ],
  "limites_conhecidos": [
    "A pasta principal so recebe a 0.18.0 quando a tarefa for fechada e integrada.",
    "TASK-BG-102 e TASK-SPIKE-009 continuam abertas; so a posse orfa delas foi liberada."
  ]
}
```
