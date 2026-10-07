# TASK-CHORE-053 · Higiene depois do descarte da TASK-SPIKE-005

<!-- mentor:plano:inicio -->
## Plano (perfil compacto)

**Pedido (07/10/26):** "a task-spike 005 pode descartar. 2-dado real é nome ou cpf. O mentor saidas/ pode ser limpo e
zerado agora, mas permance sendo versionado."

O descarte do ramo `codex/manual-route-gesture-spike` (local e no GitHub) e do worktree dele foi feito antes desta
tarefa, a pedido do mantenedor. Esta tarefa cuida do que ficou:

| Arquivo | Mudança |
|---|---|
| `.mentor-saidas/**` | conteúdo removido (944 arquivos rastreados, 710 MB); fica um `LEIA-ME.md` com a decisão |
| `.gitignore` | sai a linha `.mentor-saidas/`: a pasta passa a ser versionada normalmente |
| `docs-mentor/contexto.json` | `laboratorio.saidas` vazio com nota da decisão; `offsets_de_id.SPIKE = 5` |
| `docs-mentor/rascunhos/ideias/2026-10-06--criacao-de-parada-sem-numeracao-imediata-no-fluxo-manual.md` | rascunho de ideia que só existia no ramo descartado |
| narrativa cancelada da TASK-RF-085 | a linha que citava o ramo do Codex passa a dizer que ele foi descartado |
| `docs-mentor/melhorias-do-pacote.md` | anotação: o `doctor` não tem como aceitar saída versionada |

**Proporcionalidade:** pediram zerar as saídas e mantê-las versionadas, e descartar a SPIKE-005; proponho só isso e o
que o descarte deixou solto, sem mexer no `doctor` do mentor (anotado para o pacote).
<!-- mentor:plano:fim -->

## Desfecho e Validação Real

- `git ls-files .mentor-saidas`: só `.mentor-saidas/LEIA-ME.md`. `git check-ignore .mentor-saidas/x`: não ignorado.
- **Por que `laboratorio.saidas` ficou vazio:** o `doctor` (`saidasVersionadas`) trata toda saída declarada ali como
  algo que fica fora do git. Ele avisa se houver arquivo rastreado e também se a pasta não estiver no `.gitignore`.
  Com a decisão de versionar, a única forma de não ter o aviso permanente é não declarar a pasta como "saída"; a nota
  `_saidas_nota` no contexto registra o porquê. Anotado para o pacote.
- `doctor`: sem os avisos de "saída do laboratório exposta ao git" e de "tarefa concluída só em branch não mergeada".
- `proximoIdDeTarefa("SPIKE")` devolve `TASK-SPIKE-006`: o número da SPIKE-005 descartada não volta.
- `node mentor.mjs verificar`: APROVADO.
- O histórico do git continua com os 710 MB das saídas antigas. Tirar exigiria reescrever o histórico, fora desta
  tarefa.

**O que apareceu na execução:**

- **O `finalizar` caiu na primeira tentativa.** A checagem da revisão de task (CHORE-051) roda `git diff -U0` desde o
  início da tarefa, e o diff dos 710 MB apagados estourou o buffer de 64 MB, sem mensagem. Corrigido no mentor:
  `escopoDaTarefa` passa `--diff-filter=d`, porque arquivo apagado não tem linha adicionada. Teste C053-1, patch e
  entrada em `melhorias-do-pacote.md`. Vermelho por mutação: sem o filtro, o gate `testes --esperando-vermelho` falhou,
  pego pelo C053-1.
- **Zerar a pasta quebrou um teste do laboratório.** `routing-lab/node/legacyReportImport.test.ts` lia uma rodada real
  de `.mentor-saidas/auto-fundamentals`. O módulo `legacyReportImport.ts` não era usado por nada além do próprio
  teste. O mantenedor escolheu removê-lo (opção 3, 07/10/26), e os dois arquivos saíram. Os outros scripts do
  laboratório só escrevem em `.mentor-saidas/` e recriam o que precisam.
- **Gates finais:** tipos, lint, testes e build APROVADOS (`task gates`).

```json mentor:memoria
{
  "resultado": ".mentor-saidas/ zerada e versionada (fora do .gitignore, com LEIA-ME da decisao), laboratorio.saidas vazio com nota, numero SPIKE-005 reservado por offset e o rascunho da ideia do ramo descartado guardado.",
  "aprendizados": [
    "Descartar um ramo apaga tambem o registro das tarefas que so existiam nele: o numero precisa de offset para nao voltar",
    "Neste projeto dado real e nome ou CPF de destinatario; endereco, coordenada e rastreio podem ir ao git",
    "Teste que le saida de experimento quebra quando a saida e limpa: saida e descartavel, teste precisa de fixture propria"
  ],
  "limites_conhecidos": [
    "O historico do git ainda guarda as saidas antigas (710 MB)",
    "O doctor do pacote nao aceita saida versionada declarada; a pasta saiu de laboratorio.saidas"
  ]
}
```
