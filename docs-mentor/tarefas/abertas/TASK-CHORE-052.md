# TASK-CHORE-052 · F5 da CHORE-047: rascunhos organizados por tipo

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

**Pedido (06/10/26):** "ja acrescenta ai mudar a estrutura de pasta de rascunho (se ainda nao tem isso no mentor) pra
nao fica baguncado. analises, planejamentos, outros. Pense em mais pastas. A tarefa vai mudar os processos de criacao
de arquivos de rascunho dando destino mais organizado." E logo depois: "e tb vai organizar os existentes".

**O que o mentor ja tem:** `processos/rascunho.md` deixa organizar "livremente em arquivos ou subpastas por tema" e
cita so `planejamentos/` (que este projeto nem usa). O `mentor anotar --sobre projeto` grava sempre na raiz
(`cmd-anotar.ts:56`). Resultado: `docs-mentor/rascunhos/` tem 30 itens misturados na raiz, com tres convencoes de nome.

### A estrutura

| Pasta | O que mora ali |
|---|---|
| `analises/` | investigacao, diagnostico, comparativo, levantamento, experimento e medicao |
| `planejamentos/` | plano previo de epico ou tarefa, em ondas; plano de varios arquivos vira subpasta |
| `ideias/` | ideia em exploracao, ainda sem analise nem plano (padrao do `anotar`) |
| `decisoes/` | decisao do mantenedor registrada antes de virar ADR ou requisito |
| `design/` | telas, fluxos, diagramas, prototipos |
| `negocio/` | comercial, concorrencia, monetizacao, custo |
| `mentor/` | rascunhos sobre o proprio processo e o mentor-agent |
| `anexos/` | dados e arquivos de apoio que nao sao texto (JSON, planilha, imagem) |
| `outros/` | so quando nenhuma das acima serve |

- Nome: `<AAAA-MM-DD>--<slug>.md` (o que o `anotar` ja gera).
- Um eixo so, o **tipo**. O estado (em aberto, virou tarefa, descartado) continua na secao Destino do proprio
  rascunho.
- As pastas nascem sob demanda, sem `.gitkeep`. O `LEIA-ME.md` da raiz descreve a estrutura.

### Mudancas no mentor

| Arquivo | Mudanca |
|---|---|
| `.mentor/processos/rascunho.md` | secao "Onde cada rascunho mora" com a tabela acima; o lembrete de registrar passa a nomear a pasta |
| `.mentor/scripts/cmd-anotar.ts` | `anotar --sobre projeto --tipo <pasta>` (padrao `ideias`); tipo invalido recusado com a lista |
| `.mentor/scripts/cli.ts` | repassa `--tipo` |
| `.mentor/scripts/cmd-init.ts` | `LEIA-ME` de rascunhos com a estrutura |
| `.mentor/scripts/cmd-doctor.ts` | atencao para arquivo solto na raiz e pasta fora da lista (e o que torna a regra verificavel) |
| `.mentor/skills/ui-design/SKILL.md` | exemplo `rascunhos/prototipos/` vira `rascunhos/design/` (copias por `mentor gerar`) |

### Os existentes (conferir a classificacao no Portao 1)

| Pasta | Itens |
|---|---|
| `analises/` | `2026-09-01--causa-erro-carregamento-malha-viaria` (era `2026-09-01-`), `2026-09-01--malha-viaria-paga` (era `2026-09-01-`), `2026-09-07--analise-raciocinio-entregador-ancora-vs-ml`, `2026-09-11--experimento-forca-vehiclestopisdefault-false`, `2026-09-14--ferramentas-app-mobile-roteirizacao`, `2026-09-19--relatorio-metodologia-comparativo-spike-003`, `2026-10-01--fatores-diferencas-motores-e-configuracoes-valhalla`, e `2026-10-06--analise-prontidao-lab-testes-em-massa-e-cenarios-json` (de outra sessao, so depois de commitado por ela) |
| `planejamentos/` | `2026-09-13--plano-enxuto-motor-de-rotas`, `2026-09-13--ui-investigacao-do-tracado-do-roteiro`, `2026-09-14--base-final-motor-e-app-mobile`, `2026-09-19--planejamento-laboratorio-roteirizacao/`, `2026-09-22--agrupamento-formulas-laboratorio/`, `2026-10-04--epico-de-ui-do-laboratorio-mutirao-com-c`, `2026-10-05--bg-049-importacao-unica-e-enderecos-visiveis`, `2026-10-06--bg-058-pino-na-rua-errada`, `2026-10-06--multirao-de-ui`, `2026-10-06--revisao-de-task` |
| `ideias/` | `2026-09-08--melhorias-de-ui-e-ergonomia-do-painel-e-`, `2026-10-02--roteirizacao-manual-por-gestos`, `2026-10-02--desenho-por-gestos-e-sensacao-de-jogo` |
| `decisoes/` | `2026-09-14--regra-parada-do-veiculo-sem-busca-de-vagas` (era sem data) |
| `design/` | `2026-09-14--design-das-telas-do-app` |
| `mentor/` | `2026-09-01--gate-de-testes-declarado-como-npm-run-te`, `2026-09-09--disciplina-de-escopo-e-rastreabilidade-n`, `2026-09-15--plano-de-reestruturacao-do-mentor`, `2026-09-17--mentor-v5-revisado` (era sem data), `2026-09-17--mentor-v5-implementacao/` (era sem data), `2026-09-23--auditoria-incremental-do-mentor` (era sem data) |
| `anexos/` | `2026-09-07--roteiro-real-ipanema-56.json` (era sem data) |

As datas dos itens sem data vem do primeiro commit de cada um no git.

**Referencias:** 99 arquivos citam esses caminhos: tarefas abertas e concluidas, auditorias, `aprendizados.md`,
`melhorias-do-pacote.md`, o `plano_ref.arquivo` de tarefas (inclusive as abertas RF-080 e RF-081) e `.mentor-saidas`.
Um script de uso unico, com a tabela antigo -> novo, reescreve **so o caminho**. O texto dos registros nao muda.
Os movimentos usam `git mv`, que preserva o historico.

### Criterios de aceite

1. `anotar --tipo analises` grava em `analises/`; sem `--tipo`, em `ideias/`; tipo invalido recusado (C052-1).
2. O `doctor` avisa arquivo solto e pasta fora da lista, e nao avisa o `LEIA-ME.md` (C052-2).
3. A raiz de `rascunhos/` so tem `LEIA-ME.md` e as pastas da lista, e nenhum arquivo cita caminho antigo (C052-3).
4. Planos vinculados continuam validos (`mentor plano status` de RF-080 e RF-081) e `mentor verificar` sem link
   quebrado: saida no Desfecho.

### Discordancia

- **Um eixo so (tipo), sem pasta "arquivados":** o estado ja vive na secao Destino. Mover por estado quebraria link a
  cada mudanca de destino.
- **A pasta legada `docs/rascunhos/` fica fora** (9 arquivos: analise comercial, fluxos, plano de infraestrutura). Ela
  e citada por codigo do produto (`src/types/routing.ts`), pelo prototipo (`prototipos/telas-roteirizador`) e por
  `docs/requisitos/funcionais.md`. Mexer nela e decidir o destino da pasta `docs/` inteira, que nao e melhoria do
  mentor. Recomendo tratar a parte.
- **Outras sessoes:** os worktrees da RF-085 e do Codex tem os rascunhos nos caminhos antigos. O git acompanha a
  renomeacao no merge, mas rascunho novo criado la no caminho antigo vai aparecer no `doctor`. A execucao acontece num
  worktree a partir da main atualizada e integra logo.

### Alternativas consideradas

| Pratica | Pegaria o caso? | Custo |
| :-- | :-- | :-- |
| Pastas por tipo (esta proposta) | Sim | Mover e reescrever as referencias uma vez |
| Pasta plana com etiqueta e indice gerado | Parcial: a pasta continua misturada; etiqueta depende de disciplina | Baixo; complemento futuro se fizer falta |
| Pastas por estado (ativos, arquivados) | Parcial: nao separa tipo | Move arquivo e quebra link a cada mudanca de destino |
| Diataxis | Nao: e taxonomia de documentacao publicada | Nao se aplica |

### Proporcionalidade, impacto e avaliacao

- **Problema canonico:** taxonomia de documentos (arquitetura da informacao) e migracao de caminhos com reescrita de
  referencias.
- **Proporcionalidade:** pediram pastas para os rascunhos, criacao com destino certo e a reorganizacao dos existentes;
  proponho a estrutura no processo, o `anotar` e o `init` criando no lugar certo, um aviso no `doctor` e a mudanca unica
  dos 30 itens com reescrita mecanica das referencias. O indice gerado fica de fora ate fazer falta.
- **Impacto:** processo de rascunho do mentor e todos os rascunhos do projeto mudam de caminho. Registros concluidos tem
  so o caminho reescrito. Nenhum codigo do produto muda.
- **Riscos:** link quebrado (tabela fechada, `verificar`, C052-3); `plano_ref` invalidado (`plano status`); conflito
  com outra sessao (worktree e integracao rapida); classificacao discutivel (tabela acima, para conferir).
- **Decisoes:** regra do topo de `melhorias-do-pacote.md`; nucleo §2 (melhoria do proprio mentor).
- **Reuso:** `cmd-anotar.ts` (`rascunhosParados` ja le subpastas), `listar` recursivo, `cmd-init.ts`, `cmd-doctor.ts`,
  `git mv`, `mentor verificar`, `mentor plano status`.
- **Avaliacao:** planejamento baixo (geral, medio); execucao moderada pelo acoplamento das 99 referencias (geral,
  medio). Esforco P/M. Independente das outras fatias; divide `cmd-doctor.ts` com a F2, em funcoes diferentes.
<!-- mentor:plano:fim -->
