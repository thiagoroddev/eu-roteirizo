---
name: revisao
description: Revisão de código ou de mudança pelo processo do mentor-agent. Use sempre que pedirem para revisar, fazer review, code review, /review, /code-review, auditar um diff ou dar parecer sobre uma alteração, antes de usar a revisão nativa da ferramenta.
---

# Revisão pelo processo do mentor

O núcleo (§9) manda: todo pedido de revisão segue `.mentor/processos/revisao.md`. Esta skill existe
para o pedido cair aqui mesmo quando chega com outro nome. A revisão nativa da ferramenta não
substitui o processo; pode complementar, depois.

## Passos

1. **Delimite a mudança.** O diff, os arquivos e a tarefa (com critérios de aceite) que ela atende.
   Sem tarefa, diga isso no parecer.
2. **Identifique as áreas tocadas** pela tabela "Áreas e guia" de `.mentor/processos/revisao.md`.
   Carregue o guia de cada área: é ali que está o que a revisão confere sem ninguém pedir.
3. **Responda a pergunta de cada área** antes de qualquer outro comentário.
4. **Classifique cada achado** em Bloqueante, Recomendação ou Observação. Achado sem nível é ruído.
5. **Declare o escopo examinado** e o que não deu para verificar. Parecer sem achados é legítimo
   quando diz o que foi olhado.
6. **Dê o veredito:** `APROVADO`, `APROVADO COM RESSALVAS` ou `REPROVADO`.

## O que não fazer

- Não corrija durante a revisão: reportar não precisa de permissão; corrigir precisa.
- Não abra tarefa a partir de achado: quem decide o destino é o humano (`auditar resolver`).
- Não aprove o próprio código como se fosse revisão independente: em tarefa que exige `REV`, o
  parecer vem de sessão nova, pelo `auditar preparar --tarefa`.

## Revisão geral: o projeto, não uma mudança

Pedido de revisão do projeto inteiro, auditoria geral ou do código atual segue
`.mentor/processos/revisao-geral.md`: a `main` fixada num SHA, inventário, áreas por risco, cobertura
declarada e relatório `RG-NNN`. Não monte lote de diffs de tarefas antigas.

## Modo leve: revisão de task

Antes do Portão 2, em tarefa Standard ou Strict, rode `node mentor.mjs task revisar <ID>`. É a revisão do
código que a tarefa criou e alterou, sem documentação de produto, sem guia e sem parecer formal. Não substitui a
`REV` quando ela for exigida: quem revisa é a mesma sessão que escreveu.

1. **Carregue só o que o pacote lista:** as habilidades das áreas tocadas e as do plano, e o padrão de stack de
   cada ferramenta tocada. Nada além.
2. **O que falta é achado:** se o pacote diz que buscou e não encontrou (padrão de ferramenta, ferramenta não
   declarada, habilidade citada no plano), sugira criar, com o comando que ele dá.
3. **Responda o roteiro sobre o diff:**
   - **reuso:** já existe componente, função ou tipo que faz isso (inventário do pacote)?
   - **boas práticas** das habilidades e dos padrões carregados;
   - **SOLID e coesão:** responsabilidade única; abstração só onde há troca real;
   - **padrões de projeto:** algum resolveria um problema presente no diff? E padrão aplicado sem o problema
     existir (YAGNI) também é achado;
   - **acoplamento e duplicação;**
   - **legibilidade e testabilidade;**
   - **erros e bordas:** vazio, falha, entrada inesperada;
   - **RNF do projeto** listados no pacote, como logs e dado pessoal.
   - **classificação geoespacial local:** no `routing-lab`, endereço, rua, número, CEP, coordenada e ID canônico derivado somente do endereço são dados operacionais; preserve-os na evidência e não os marque como pessoais sem associação concreta a uma pessoa. Proteja nome, telefone, CPF e identificadores que efetivamente vinculem a entrega a alguém, conforme `.mentor/processos/revisao.md` e `docs-mentor/contexto.json`.
4. **No máximo 5 achados,** cada um com nível (Bloqueante, Recomendação ou Observação), arquivo e linha, o
   problema concreto **no código desta tarefa**, a sugestão e o destino (corrigir na tarefa, dívida, tarefa nova
   ou descartar com motivo). "Poderia usar o padrão X" sem problema nomeado não é achado.
5. **Declare o que não deu para conferir:** arquivo que o lint não conferiu, área sem habilidade.
6. **Trate lacunas de cobertura com contexto:** competência ou padrão ausente só é achado quando a mudança exige aquela cobertura. Indique o que a ausência impediu de conferir e sugira o destino: adaptar uma skill, criar uma skill, registrar padrão de stack ou aceitar a ausência com motivo. Não crie nem altere a skill durante a revisão. Ausência fora da área tocada não é achado.
