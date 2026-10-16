# TASK-CHORE-073 · Mentor: C069-2 e C069-4 falham sem identidade git (CI vermelho desde a CHORE-069); investigar por que o conflito em codigo nao acusa erro sem user.name e dar identidade fixa aos repositorios temporarios dos testes

<!-- mentor:plano:inicio -->

## Plano (16/10/26, aprovado pelo mantenedor: "autorizado")

**O problema.** Sem identidade git, um `git merge` que precisa de commit de merge recusa logo de início, com código 128. Ele não deixa conflito nem `MERGE_HEAD`, e o `trazerPrincipal`, em `.mentor/scripts/integracao.ts`, só sabe tratar conflito. Ele segue em frente como se a `main` tivesse entrado no ramo:
- no C069-2, o conflito nunca acontece, e a exceção que o teste espera não vem;
- no C069-4, o fast-forward falha três vezes e o erro final, "não foi possível enviar", não diz o motivo.

Qualquer merge que nem começa passa por esse caminho silencioso. Isso inclui o caso real de uma alteração local que seria sobrescrita. Reproduzi isso num repositório de rascunho.

**O que muda:**
1. **`.mentor/scripts/integracao.ts`:** quando o merge falha sem conflito e sem `MERGE_HEAD`, o `trazerPrincipal` passa a parar com a mensagem do próprio git ("o merge de X não começou: …"). O ramo não muda. O caminho de conflito, o dos arquivos gerados e o do commit do merge ficam iguais.
2. **`docs-mentor/melhorias-do-pacote.test.ts`:**
   - o cenário do C069 ganha identidade git local no clone, que também vale para o worktree, e deixa de depender da sua configuração global;
   - o C073-1 é novo: uma alteração local que seria sobrescrita impede o merge. O teste confere o erro com a mensagem do git e que o ramo continua igual, e falha no código de hoje.
3. **`melhorias-do-pacote.md` e `patches-do-pacote.json`:** entrada da correção e registro do patch.

**Alternativas descartadas:**
- **Identidade git só no workflow do CI:** fica verde, mas esconde o defeito.
- **Variáveis `GIT_AUTHOR_*` no ambiente do teste:** mudam o processo inteiro. A configuração local no clone é mais contida.

**Critérios de aceite:**
- o C073-1 falha antes da correção e passa depois;
- C069-1 a C069-7 passam com e sem a configuração global, como no CI;
- a esteira volta a passar na etapa Test depois do envio.

**Proporcionalidade:** uma correção de cerca de 3 linhas, 1 teste e 1 configuração de cenário. Não há comando, módulo nem dependência nova.

**Validação:** é melhoria do mentor (núcleo §2), então dispensa os gates do produto e a validação manual. Rodo o arquivo de testes com e sem a identidade global e confiro a esteira depois do envio.

**Avaliação:** esforço P/P, complexidade moderada. A dimensão dominante é a validação discriminatória: provar com um teste que falha antes e passa depois. Perfil geral, effort médio.

**Risco:** um merge que hoje falha sem conflito e "por acaso" dá certo depois passaria a parar. Os C069 existentes cobrem os caminhos que precisam continuar iguais.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- **Correção no script, não só no CI:** a falta de identidade era só o gatilho; o defeito era tratar todo merge que falha como conflito.
- **Identidade local no clone do cenário** (`git config user.name/email`), em vez de variáveis de ambiente no processo do teste: vale para o worktree e não vaza para outros testes.
- **Cenário do C073-1 com alteração local que seria sobrescrita**, não com falta de identidade: é o caso que acontece com quem tem identidade, e não depende do ambiente.

## O que nao foi feito, e por que
- Outros pontos do mentor que chamam git e olham só parte do erro não foram varridos; ficam para a revisão geral.

## Testes de descoberta
- Merge que nem começa (sem identidade, alteração local que seria sobrescrita): C073-1.

## Aprendizados
- Teste que cria repositório git precisa de identidade própria: na máquina do mantenedor a global cobre a falta, no CI não.
- Lint vermelho no CI esconde teste vermelho: a etapa Test não roda.

## Roteiro Sugerido de Validacao Manual (Usuario)
Nada a testar no app: mudança só no fechamento de tarefa do mentor. Num próximo "pode fechar" com alteração não commitada no worktree, o `finalizar` deve parar dizendo que o merge não começou, em vez de falhar no envio.

## Desfecho e Validacao Real
Melhoria do mentor (núcleo §2): dispensa gates do produto e validação manual.

- **Reprodução:** num repositório de rascunho sem configuração global, `git merge --no-edit main` com conflito em `a.txt` saiu com código 128 ("Committer identity unknown"), sem conflito e sem `MERGE_HEAD`. É o caminho que o `trazerPrincipal` engolia.
- **Teste discriminatório:** o C073-1 falhou no código antigo ("expected [Function] to throw an error") e passou com a correção.
- **Com e sem identidade global** (`GIT_CONFIG_GLOBAL=/dev/null`, como no CI): `docs-mentor/melhorias-do-pacote.test.ts` com 80 de 80 nos dois modos, incluindo C069-1 a C069-7, C070 e C073-1.
- **Lint e typecheck do projeto:** verdes.
- **Esteira do GitHub:** a conferir depois do envio. Ela parava no lint desde a CHORE-069; com o lint corrigido (`7423188`), falhou só no C069-2 e no C069-4.

**Armadilha de ambiente:** a identidade global da máquina do mantenedor escondia a dependência dos testes; só o CI, sem identidade, mostrava o defeito, e o lint vermelho impedia o CI de chegar aos testes.

```json mentor:memoria
{
  "resultado": "trazerPrincipal (fechamento em worktree) passa a parar com a mensagem do git quando o merge nem comeca (sem conflito e sem MERGE_HEAD), em vez de seguir como se a main tivesse entrado no ramo; os testes de integracao da CHORE-069 ganharam identidade git local e passam com e sem configuracao global, como no CI.",
  "aprendizados": [
    "git merge sem identidade recusa na hora (codigo 128), sem conflito e sem MERGE_HEAD: codigo de saida diferente de zero nao e sinonimo de conflito.",
    "Teste que cria repositorio git precisa de identidade propria; a global da maquina esconde a dependencia, o CI nao tem.",
    "Lint vermelho no CI impede a etapa Test de rodar e esconde testes quebrados."
  ],
  "limites_conhecidos": [
    "Outras chamadas git do mentor que olham so parte do erro nao foram varridas; ficam para a revisao geral."
  ]
}
```
