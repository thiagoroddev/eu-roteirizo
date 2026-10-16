---
carrega_quando: o humano pedir revisão geral, auditoria do projeto ou do código atual, ou o doctor lembrar dela
---

# Processo · Revisão geral

Não é modo de tarefa. Avalia **o projeto que existe hoje na `main`**, usando o guia como critério e o
código como evidência. Revisão de tarefa (REV, `task revisar`) julga uma mudança; a revisão geral
julga o estado atual. Tarefas antigas, diffs e estudos humanos não são material obrigatório: código já
removido não gera achado por ter aparecido num commit antigo. Histórico só é consultado quando uma
pergunta concreta exigir, como investigar uma regressão.

**Quando.** O `doctor` e o `finalizar` lembram quando as tarefas concluídas desde a última revisão
geral passam de `revisao_geral.aviso_em_tarefas`. Protótipo pessoal recebe o lembrete, mas ele nunca
bloqueia. A revisão só começa quando o humano pede; a IA pode sugerir, não inicia por conta própria.

## Passos

1. **Fixe o que será examinado.** `git fetch origin` e `git rev-parse origin/main` (sem remoto,
   `main`). Leia essa árvore numa pasta própria, `git worktree add --detach <pasta> <sha>`, para que
   outra IA continue trabalhando sem misturar versões. Alterações locais não commitadas e outros ramos
   ficam fora. Se a `main` avançar, o relatório continua valendo para o SHA examinado.
2. **Monte o inventário curto:** módulos, entradas externas (importação, rede, URL), armazenamento,
   integrações, documentos vigentes e áreas de risco. O laboratório, quando existir, entra como área
   própria.
3. **Ordene por risco** e analise por área, lendo os arquivos atuais e seus contratos: dado pessoal,
   importação, persistência, caminhos críticos e cálculos primeiro. Cada área usa o guia
   correspondente da tabela "Áreas e guia" de `processos/revisao.md`, com a regra aplicada ao contexto do projeto: regra
   de servidor não justifica inventar backend para aplicação local.
4. **Confira requisitos nos dois sentidos**, por critério: o comportamento prometido existe e está
   acessível no fluxo real? Há capacidade no código sem registro? Estado `implementado` no cadastro é
   declaração a conferir. Divergência entre `docs-mentor/requisitos/requisitos.json` e documentos
   antigos é achado de documentação; a revisão propõe, não reescreve requisito nem promove
   comportamento acidental a regra.
5. **Declare a cobertura.** Por área: completa, amostrada ou não examinada, com motivo. Orçamento de
   leitura que acabou vira cobertura parcial explícita, não fila de tarefas antigas.
6. **Registre** em `docs-mentor/arquitetura/revisoes-gerais/RG-NNN.md`, com cabeçalho gerado:

   ```
   ---
   id: RG-NNN
   data: <date +%d/%m/%y>
   sha: <git rev-parse origin/main, completo>
   ---
   ```

   O `doctor` conta as tarefas concluídas que não estavam concluídas nesse SHA. Sem SHA legível, conta
   pela data. Depois, `git worktree remove <pasta>`.

## O relatório

Cada achado recebe ID (`RG-NNN-Axx`), nível (Bloqueante, Recomendação ou Observação), regra do guia,
arquivo e linha, evidência, impacto e recomendação. Hipótese fica separada de defeito confirmado.
"Arquivo grande" ou "poderia usar outro padrão" é sinal para investigar: achado de organização precisa
mostrar um problema concreto de manutenção, teste ou funcionamento.

Além dos achados: SHA e escopo, cobertura por área, comandos executados e ambiente, requisitos
divergentes e candidatos, limitações e o que exige observação humana. Revisão sem achados é legítima
quando demonstra o que examinou; ausência de evidência não vira aprovação.

A revisão reporta; o humano decide o destino. Achado que vira trabalho é citado na origem da tarefa
(`--origem RG-NNN-Axx`). Aceitar o risco ou abrir tarefa não significa que o defeito foi corrigido.

Registros antigos `REV-NNN.md` nesta pasta continuam válidos como origem. O lote histórico AUD
(`auditar preparar --lote-legado`) só é montado sob pedido explícito e não tem lembrete.
