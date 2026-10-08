---
carrega_quando: tarefa Standard ou Strict
---

# Processo · Tarefa

`task nova` → **aberta** → `task iniciar` → **em execução** (↔ `task pausar` / `task retomar`) → `task finalizar` → **concluída**

| Quem | Escreve |
|---|---|
| Script | ID, datas, nome de arquivo, índice, vínculo com requisito, contagens, `backlog.md` |
| IA | título, plano, narrativa, achados |
| Humano | as três autorizações (núcleo §2) |

Nada que o script escreve é digitado ou conferido pela IA.

## Campos

`tipo` RF · RN · RNF · BG · REF · DOC · CHORE · TEST · SPIKE
`cerimonia` Light · Standard · Strict
`perfil` compacto · completo (Standard compacto dispensa campos de ensaio em correções pontuais)
`valor` crítico · importante · desejável
`urgencia` imediata · normal
`esforco` duplo, humano/IA, cada um P · M · G · XG

**Esforço para IA não se mede por tempo humano**, e sim por carga de contexto, risco e validação:

| | Critério |
|---|---|
| **P** | 1-2 arquivos mantidos manualmente, baixo contexto, sem mudança arquitetural |
| **M** | 3-5 arquivos mantidos manualmente, contexto moderado, impacto local |
| **G** | 6-11 arquivos mantidos manualmente, contexto alto ou risco relevante, exige revisão |
| **XG** | 12 ou mais arquivos mantidos manualmente, muitas decisões, ou risco de estourar contexto |

As faixas são estimativas de volume e não substituem a avaliação das quatro dimensões de complexidade. **Conte arquivos que exigem edição e decisão humanas.** Arquivos gerados (como cópias e índices) e registros atualizados automaticamente não aumentam essa contagem quando podem ser regenerados de fontes declaradas. Mesmo assim, todos os caminhos alterados continuam declarados em `plano.muda`, entram na revisão do diff e precisam da verificação de geração correspondente.

⚠️ **XG exige reavaliar a divisão antes de executar.** Divida quando houver entregas ou validações que possam ser concluídas separadamente, sem quebrar contratos ou criar integração falsa. Quantidade de arquivos, sozinha, não obriga a divisão. Se a mudança for coesa e inseparável, mantenha-a numa tarefa e justifique a decisão e a validação conjunta no plano. Reavalie se o escopo crescer durante a execução.

## Origem: o campo que não aceita vazio

Ou **IDs que resolvem** para documento existente (`RF` `RN` `RNF` `ADR` `DT` `REV`), ou o token
literal `titulo-autossuficiente`, que é uma **afirmação conferível**: quem escreve declara que o
título carrega a tarefa inteira. Renomear arquivo, subir versão de linter: o título basta.
*"Melhorar o fluxo de cadastro"* não basta.

Se nem uma coisa nem outra, **criar o registro durável é parte de criar a tarefa**, não trabalho de
quem for executá-la. O teste que falsifica: *alguém que não estava na conversa consegue planejar
esta tarefa?*

**Rastreabilidade de Funcionalidades:** para tarefas do tipo `RF`, `RN` ou `RNF`, o `mentor task nova` exige
obrigatoriamente `--requisitos <ID>` (ou `--sem-requisito --motivo "<justificativa>"` se for meramente técnica).
Funcionalidade e regra de negócio não entram no código sem estarem catalogadas no `requisitos.json`.

> **Medido:** quando o ponteiro não resolve, o texto vaza para dentro do backlog. Foram 57 linhas de
> detalhamento em três tarefas não iniciadas, cerca de 90% duplicando documento que já existia. A
> tarefa não tinha para onde apontar, então apontou para dentro de si mesma.

## Entender: o problema, não a solução sugerida

Quando o humano pede "faz X", X costuma ser **uma solução**, e o problema fica implícito (o problema XY).
Reformule o **problema**, nunca a solução. A solução sugerida é **hipótese a comparar**, não especificação.

O plano registra `pedido_original` (as palavras dele), `solucao_sugerida` (ou `null`) e, com sugestão,
`alternativas_profissionais`: pelo menos duas práticas consolidadas, cada uma com `pratica`,
`pegaria_o_caso` (resolveria o caso concreto? por quê) e `custo`. É a seção "alternativas
consideradas" de design doc, RFC e MADR. O `finalizar` recusa sugestão sem as duas.

> **Medido:** o humano sugeriu "deixar a chave do teste desligada". A IA formalizou isso num campo
> declarativo e só comparou com o mercado quando ele perguntou. A comparação mostrou que o campo não
> pegaria o caso. **Limite honesto:** o script garante que a comparação existe, não que é boa.

## Plano e Mérito Técnico (Portão 1)

O plano não é apenas um formulário de procedimento: ele é a **defesa de mérito técnico** da tarefa.
O `mentor-agent` recusa planos que constroem do zero sem pesquisar o estado da arte ou sem exercer o dever de ponderar. Todo o planejamento individual segue a metodologia em ondas de **`processos/planejamento.md`** e a skill **`planejamento`**.

**Mérito técnico proporcional ao risco (V5):** em correções localizadas com causa e solução demonstradas, utilize o perfil **Standard compacto** (`--cerimonia Standard --perfil compacto` ou `--compacto`). Este perfil preserva critérios verificáveis, regressões e rastreabilidade, mas dispensa ensaio teatral de alternativas ou preenchimento artificial de discordância. Decisões arquiteturais, novos motores ou mudanças estruturais continuam exigindo análise comparativa completa de alternativas e mérito.

**Planejamento portátil e status derivado:** quando houver plano prévio aprovado ou importado (`mentor plano registrar` / `mentor plano importar`), vincule com `mentor task vincular-plano <ID> [<PLANO-ID> | --arquivo <path>]` para reutilizar critérios, contratos e referências sem duplicar a narrativa. Consulte o status derivado e integridade de revisão a qualquer momento com `mentor plano status`.

### Preservação Integral do Plano Técnico (implementation_plan na Narrativa)

Para evitar desperdício de tokens com reescrita ou perda de profundidade técnica por resumos artificiais, o plano de implementação técnico detalhado gerado na sessão de planejamento (`implementation_plan.md` ou artefato equivalente) deve ser transferido **integralmente** para a narrativa da tarefa (`docs-mentor/tarefas/abertas/<ID>.md`).

1. **Cópia Sem Resumos:** Transfira todo o conteúdo de engenharia — detalhes por componente/arquivo (`[MODIFY]`, `[NEW]`), decisões de arquitetura, contratos e plano de verificação.
2. **Normalização de Links:** Links markdown locais gerados por chat/IDE no formato `[nome](file:///...)` ou caminhos absolutos devem ser convertidos em código em linha (ex.: `` `caminho/arquivo.ext` ``) ou links relativos ao repositório. O linter `mentor verificar` valida links relativos e ignora código entre crases, garantindo zero falsos-positivos de link não resolvido.
3. **Estrutura Complementar:** A narrativa retém as seções padrão do processo, mantendo o cabeçalho `# <ID> · <Título>` e exigindo a seção `## Desfecho e Validação Real` antes do Portão 2.
4. **Promoção Automática:** Ao finalizar a tarefa (`mentor task finalizar`), o arquivo da narrativa é promovido diretamente para `docs-mentor/tarefas/concluidas/<ID>--estudo-humano.md`, preservando 100% da riqueza técnica para aprendizado e investigação de regressões sem trabalho manual do desenvolvedor.

### Campos Obrigatórios de Mérito no Plano

1. **`problema_canonico`**: Se o problema tem nome na literatura científica ou de engenharia (ex: TSP, VRP, CRDT, LR parser, rate limiting, sincronização offline), declare o nome canônico. Se genuinamente não tiver, declare explicitamente `"sem nome canonico"`. Nome canônico traz literatura, bibliotecas testadas e benchmarks conhecidos.
2. **`discordancia`**: Exercício ativo e obrigatório para combater a complacência da IA. Deve responder:
   - *O que eu faria diferente:* a abordagem alternativa que o mentor recomendaria.
   - *O que me preocupa neste plano:* riscos de arquitetura, limites de escala ou dívida técnica gerada.
   - *O que existe pronto que faz 80% disso:* bibliotecas, solvers ou ferramentas de mercado existentes.
   *(Valor `"Nada a objetar"` é aceito se não houver ressalvas, mas deve ser explicitamente digitado).*
3. **`estado_da_arte` e `custo_de_oportunidade`**:
   - Disparo: esforço IA `G` ou `XG`, ou quando a tarefa constrói motor, algoritmo, heurística, protocolo ou parser próprio.
   - Exige: 2 a 4 implementações consolidadas de mercado com licenças, motivo do descarte de cada uma, o que restaria construir caso uma delas fosse adotada, e estimativa de semanas de desenvolvimento economizadas.
4. **Spikes de Medição — As Três Réguas**:
   - Todo spike cujo critério cite "melhora", "ganho", "otimiza", "reduz" ou "taxa" exige:
     - **Piso**: o baseline trivial que o resultado tem obrigação mínima de superar.
     - **Teto**: o ótimo matemático calculado ou a melhor referência externa conhecida.
     - **Padrão**: o que uma solução padrão da indústria entrega na mesma instância.
   - Sem as três réguas, o spike é recusado. "Inconclusivo por falta de régua" é classificado como defeito de planejamento.
   - Todo spike declara `saida_do_laboratorio` (relatório ou importável), e código fora de `contexto.laboratorio.caminhos` é recusado: **[`processos/laboratorio.md`](./laboratorio.md)**.
5. **Restrições Fundadoras e Premissas Refutadas**:
   - Restrições herdadas de README ou arquivos antigos não são leis eternas. Se eliminam alternativas de mercado nesta tarefa, devem ser reavaliadas e reconfirmadas pelo mantenedor (reconfirmada 3 vezes vira ADR).
   - Se um achado de classe 3 ou 4 refuta a premissa de um spike ou tarefa anterior, as tarefas dependentes não podem ser puxadas para o ciclo sem reconfirmação explícita.
   - Dois spikes consecutivos que fecham como "inconclusivo" no mesmo tema bloqueiam novos spikes e exigem **Revisão de Estratégia**.

## Pausa e Retomada de Tarefas (`task pausar` e `task retomar`)

Durante o desenvolvimento ou execução de um spike, podem surgir dependências dinâmicas imprevistas — por exemplo, falta de suporte de UI para avaliar um teste manual, ou um bug bloqueador no próprio ambiente de testes.

O `mentor-agent` adota o fluxo de **Pausa com Rastreabilidade de Dependências**:

1. **Pausar e liberar o slot de WIP:**
   `mentor task pausar <ID> --motivo "<motivo>" [--bloqueada-por <IDs>] [--commit]`
   - Exige que o estado local do Git esteja limpo. Se houver alterações não commitadas, a flag `--commit` realiza o auto-commit de WIP: `wip(<ID>): pausada - <motivo>`.
   - **Commit, e push só para `wip/<id>`:** o commit de WIP limpa a árvore e isola a próxima tarefa; o push guarda o trabalho fora do disco. Envio só para `wip/` não passa por gates nem checagem de ID. O que é proibido é o merge no ramo principal: a esteira roda `pronto-para-merge` no PR (`processos/entrega.md`).
   - O slot de execução (`em_execucao`) é liberado para que as tarefas que desbloqueiam a atual possam ser puxadas, iniciadas e concluídas.

2. **Retomar após resolução:**
   `mentor task retomar <ID> [--forcar]`
   - Verifica se as tarefas declaradas em `--bloqueada-por` já foram concluídas ou canceladas.
   - Recusa se o ramo principal tem commits que o ramo não tem: `git merge origin/main` **antes** de retomar, nunca rebase.
   - Reassume o slot de execução (`em-execucao`).

3. **Isolamento de Escopo no Git:**
   - Ao finalizar uma tarefa que passou por pausas, o `mentor task finalizar` calcula o diff ativo excluindo os períodos em que esteve pausada (`[commit_pausa .. commit_retomada]`). As alterações de código realizadas pelas tarefas intermediárias não geram falso positivo de arquivos fora do `plano.muda`.

## Fatia e Composição de Épico

Sub-numeração decimal não existe. Fatia se declara com o campo `fatia_de: TASK-...`.
`depende_de` diz *"não posso começar antes daquela"*; a fatia diz *"sou pedaço daquela"*. São coisas
diferentes: fatias nascem **independentes por padrão** (`depende_de: []`), permitindo trabalhar em paralelo (ex.: UI com fixtures e serviço com dados reais em paralelo com base no contrato compartilhado).
Dependência entre fatias só existe quando há pré-requisito técnico real de código, declarada com `--ordem "1>2,1>3" --motivo-ordem "<motivo>"`.

**Cerimônia de Épico:**
1. O pai do épico contém `plano_do_epico` (objetivo, hipótese, sinal observável de desvio e `contrato_entre_fatias`) que deve ser preenchido antes de iniciar a primeira fatia.
2. Cada fatia registra em `plano.composicao` o que entregou/ensinou sobre o épico, se a direção do épico se mantém (`a_direcao_se_mantem: true|false`) e o porquê.
3. Se a direção cair (`a_direcao_se_mantem: false`), novas fatias são bloqueadas até revisão da estratégia aprovada (`mentor task iniciar <ID> --estrategia-revisada --motivo "<nova direcao>"`).

**Desvincular ou Transferir Fatia (`task desvincular`):**
Caso uma fatia cresça e deva se tornar uma tarefa avulsa independente, ou precise ser transferida para outro épico:
- `mentor task desvincular <ID> --motivo "..."`: remove o vínculo `fatia_de`, zera `ordem_motivo`, anula `plano.composicao` (por higiene) e registra a revisão no épico de origem.
- `mentor task desvincular <ID> --mover-para <NOVO-EPICO> --motivo "..."`: transfere a fatia para outro épico vivo com `plano_do_epico`, reinicia o esqueleto de `plano.composicao` com marcadores para cobrar novo alinhamento ao finalizar, e registra o rastro em ambos os épicos.
- O comando alerta caso a tarefa mantenha dependências de ex-irmãs em `depende_de` ou caso a fatia retirada seja a última ativa do épico de origem.

## Atribuição em Trabalho Paralelo e Handoff de Sessão

Quando múltiplas tarefas ou fatias rodam em paralelo em worktrees distintas ([`processos/trabalho-paralelo.md`](./trabalho-paralelo.md)):
1. **Pré-cadastro e Reserva Centralizada:** todo o lote de tarefas deve ser registrado na reserva (`mentor task nova`) e commitado no ramo de planejamento ou na linha principal antes de qualquer slot iniciar sua execução. O ID da tarefa nasce único e compartilhado via Git; nunca crie tarefas concorrentes ad-hoc com IDs divergentes em worktrees separadas (CP-13).
2. **Atribuição Exclusiva por Slot:** cada worktree assume no máximo uma tarefa em execução por vez (`0 de 1 em execucao`), respeitando o isolamento local. A atribuição é rastreada no modelo de atribuição ([`modelos/atribuicao-paralela.md`](../modelos/atribuicao-paralela.md)).
3. **Handoff e Troca de Agente sem Novos Estados:** não existe estado "modelo-trocado". A tarefa, o plano e os artefatos pertencem ao repositório, não à ferramenta de IA. Se uma tarefa for transferida entre modelos ou sessões:
   - Para transferir trabalho em andamento, utilize `mentor task pausar <ID> --motivo "handoff para sessão X" --commit` (ou preserve a branch na worktree).
   - O agente substituto inspeciona a narrativa e o estudo do Portão 1 (`docs-mentor/tarefas/abertas/<ID>.md`), executa `mentor task retomar <ID>` e dá continuidade sem perda de contexto ou retrabalho (CP-01).
   - O ID da tarefa, nome da branch e contratos firmados permanecem inalterados.

## Teste

Escolha primeiro o escopo proporcional em `processos/teste.md`: prova existente, risco restante e motivo de eventual ampliação ficam nos campos de plano já existentes. Não repetir suíte por rotina nem apresentar teste focado como gate completo.

O metodo e' do projeto (`contexto.qualidade.metodo_de_teste`), padrao **`tdd`**. Quando o teste
nasce, o que fazer quando a asercao nao escreve, e por que o vermelho e' obrigatorio:
**[`processos/teste.md`](./teste.md)**.

Duas checagens caem no fechamento: todo criterio de aceite nomeia um teste, e com `tdd` ou `bdd` o
gate de testes precisa ter sido visto vermelho antes do verde.

**Reconciliação e Tarefa Retroativa:** quando o código já existe em produção ou já passa verde antes da tarefa,
o vermelho não pode ser visto por ordem cronológica. Nesses casos, registre com:
`mentor task gate <ID> testes --vermelho-dispensado --motivo "<evidencia de mutacao>"`
⚠️ **A dispensa exige prova por teste de mutação:** documente no motivo como uma alteração proposital na regra de negócio
faz o teste falhar. Sem teste de mutação, a dispensa vira passe-livre e a auditoria acusará teste sem exercício do código.

## Gates

### Revisão incremental antes do fechamento

Quando `contexto.auditoria.revisao_incremental_ativa` está ligado, `task nova` marca somente as tarefas novas como elegíveis. A política de rigor usa a classificação do projeto e o risco concreto da tarefa para decidir se REV, validação manual e gates bloqueiam ou apenas aconselham. Se REV for exigida, prepare `auditar preparar --tarefa <ID>` e entregue o dossiê a uma sessão revisora independente antes do Portão 2; `task finalizar` revalida a cobertura. Tarefa antiga sem a marca não ganha reprovação retroativa. Melhoria exclusiva do próprio Mentor dispensa REV, validação manual e gates do produto. Fora da REV, tarefa Standard ou Strict que toca código passa pela **revisão de task** antes do Portão 2 (`task revisar <ID>`, registrada com `--registrar`): sem ela, ou com o código mudado depois do registro, o `finalizar` avisa (barra no perfil estrito), e achado bloqueante a corrigir com o código igual ao revisado barra sempre. Não existe migração do legado nem checkpoint automático por contagem.

Revisão e gate têm evidências distintas: o parecer julga a mudança, e os gates comprovam seus comandos e insumos. Light sem conteúdo auditável segue somente checagens mecânicas; um rótulo Light não libera código funcional do produto. A exceção do Mentor depende do escopo dos arquivos, não do rótulo Light.

Rodados por `task gate <ID> <gate>`, que executa o comando declarado no contexto e grava comando,
saída e horário. **Declaração escrita à mão não vale como evidência.**

Sete rótulos, e nenhum outro:

| Rótulo | Significa | Exige |
|---|---|---|
| `APROVADO` | rodou, verde | o comando exato |
| `APROVADO com ressalva` | verde, há problema conhecido que o verde não pega | a ressalva nomeada e onde ficou registrada |
| `FALHOU` | rodou, reprovou | o que reprovou. **Não sustenta conclusão** |
| `NÃO EXECUTADO` | o gate existe e não rodou | o motivo, e por que o fechamento se sustenta sem ele |
| `BLOQUEADO` | rodou, veredito depende de ato humano | qual ato, de quem. **Não sustenta conclusão** |
| `INVÁLIDO como gate` | verde que não significa o que parece | a prova de que não checou o que promete |
| `não se aplica` | o projeto declara que não existe | nada, a declaração já está no contexto |

**Evidência, em ordem:** URL do run da integração contínua · saída do comando colada · `NÃO
EXECUTADO` com motivo. Nunca `APROVADO` sem uma das duas primeiras.
Corolário com dentes: gate cujo run **já existe** e não tem o link é tratado como `NÃO EXECUTADO`.

Gate declarado tem linha própria. Os `não se aplica` podem dividir uma linha só. **Omitir é
proibido:** é ambíguo entre *"não temos"* e *"esquecemos de escrever"*.

## Validação Manual Humana & Alerta Proativo da IA

A validação manual é o portão humano que impede que alucinações ou suposições da IA cheguem a produção.

### Quando precisa de validação manual? Em todas as tarefas?

**NÃO em todas.** A exigência segue uma taxonomia fechada:

| Caso | Validação Manual | Justificativa |
|---|:---:|---|
| **UI / Frontend / Telas** | **SIM (Obrigatória)** | Componentes visuais, CSS, formulários, responsividade e fluxos só o uso humano consegue atestar. |
| **Persistência / Esquema (Regra 4)** | **SIM (Obrigatória)** | Alterações de schema, migrations, `DB_VERSION`, IndexedDB e persistência exigem revisão humana no dossiê de auditoria. |
| **Cálculos / Algoritmos (Regra 4)** | **SIM (Obrigatória)** | Fórmulas, penalidades de rota, heurísticas de busca e totalizadores exigem conferência de resultado pelo usuário. |
| **Spikes** | **SIM (Obrigatória)** | O spike responde a uma pergunta de arquitetura ou produto que orienta decisões humanas. |
| **Refatoração Interna Pura (REF)** | **NÃO (Dispensada)** | Sem alteração de comportamento, coberta 100% por suíte automatizada verde. |
| **Tipagem pura (`.d.ts`, `types.ts`)** | **NÃO (Dispensada)** | Verificada pelo gate de tipos (`tsc`). |
| **Documentação pura (DOC)** | **NÃO (Dispensada)** | Sem impacto executável no produto. |
| **Chores de Build/CI** | **NÃO (Dispensada)** | Sem impacto funcional direto no usuário. |
| **Melhoria exclusiva do Mentor** | **NÃO (Dispensada)** | O próprio Mentor não exige ensaio humano, REV nem bateria de gates do produto para corrigir seu processo. |

### Postura Ativa da IA (Shift-Left)
A IA é **proibida** de tentar fechar tarefa de produto sujeita à validação manual ou pedir autorização para `push` sem antes apresentar o roteiro de testes:
```markdown
### 🧪 Roteiro de Validação Manual (Obrigatório)
Esta tarefa altera [UI / Persistência / Algoritmo]. A validação humana é obrigatória antes da finalização.

**Passos para validação:**
1. Abra [...]
2. Execute [...]
3. Verifique se [...]

Por favor, valide e confirme com o resultado para registro do gate.
```
A IA **nunca** finaliza nem faz push tarefa de produto sujeita a esse roteiro antes de receber a confirmação escrita.

### Travas no Fechamento
O CLI recusa o `mentor task finalizar` se:
1. A tarefa estiver com `validacao: "pendente"` sem validação aprovada ou dispensada.
2. O gate `validacao_manual` estiver `NÃO EXECUTADO` sem motivo.
3. Arquivos de código de produção tiverem sido modificados no Git sem constar no `plano.muda` (suporta kebab-case e globs `*`, `**` para subpastas). Arquivo de `.mentor/` igual ao manifesto é pacote, não precisa ser declarado; patch local precisa.
4. Tarefa retroativa for detectada (o commit da base tocou os arquivos de `plano.muda` e a tarefa não mudou nenhum deles, nem na árvore de trabalho), a menos que finalizada com a flag explícita `--retroativa`.
5. Em tarefas sensíveis (UI, cálculo, persistência/banco, algoritmos, RN, RNF ou spikes), a dispensa de validação (`--dispensado`) exige justificativa detalhada (`--motivo`) com no mínimo 30 caracteres. UI se reconhece por `.tsx`, `.jsx`, `.vue`, `.svelte`, `.css`, `.html` no plano, ou por tela, componente e layout no texto.
6. Os gates `testes` e `build` tiverem rodado antes de um arquivo rastreado ou declarado mudar. A evidência é de outra árvore: rode o gate de novo. Mudança na pasta `docs-mentor/` não conta.
7. Em fatias de épico, a seção `plano.composicao` estiver incompleta ou com marcadores não preenchidos.
8. `meio_de_validacao`: quando não automatizado, exige justificativa sem marcadores e existência real dos artefatos/catálogos declarados no disco.
9. Restrições fundadoras reavaliadas (M3): reconfirmações exigem justificativa; na 3ª reconfirmação de uma restrição, exige-se ADR vinculada em `docs-mentor/adrs/`.
10. A narrativa da tarefa (`.md`) não contiver a seção `## Desfecho` (ex.: `## Desfecho e Validação Real`) preenchida, documentando o comportamento real observado na validação, armadilhas técnicas/ambiente e desfecho dos gates.

**Como registrar evidências e validação:**
- Humano aprovou: `mentor task validar <ID> --aprovado --evidencia "<passos executados e resultado observado, min 30 chars>"` (ou `--casos <arquivo>` apontando catálogo conferido).
- Atalho na finalização: `mentor task finalizar <ID> --validado-por-humano "<passos executados e resultado observado, min 30 chars>"`.
- Dispensa justificada: `mentor task validar <ID> --dispensado --motivo "<justificativa substantiva>"`.
- Evidenciar critério de aceite com comando: `mentor task criterio <ID> <indice> --comando "<cmd>"` ou `--saida "<texto>"` (o índice começa em 0).
- Anexar link externo (CI / PR) a gate de tarefa aberta ou já concluída: `mentor task anexar <ID> --url "<url>" [--gate <nome>]`.

### Agilidade de Feedback & Fixtures Rápidas
Gates locais do mentor devem ser rápidos para não desencorajar a execução contínua. Para baterias pesadas (ex.: suítes E2E completas ou benchmarks lentos), utilize fixtures rápidas nos testes locais e anexe a prova completa da esteira remota via `mentor task anexar <ID> --url "<run do CI>"`.

## Fechamento

A narrativa é o texto livre da tarefa, voltada para estudo e aprendizado humano, com teto próprio em `.mentor/tetos.json`
(o plano técnico integral não se trunca; a IA consome o `.json` da tarefa concluída quando precisa apenas do resumo operacional).
Antes de solicitar o Portão 2, a IA **deve redigir ativamente a seção `## Desfecho e Validação Real`** na narrativa:
decisões tomadas · o que **não** foi feito e por quê · armadilhas técnicas e aprendizados reais da execução,
incluindo testes manuais quando aplicáveis (conflitos de porta/cache, concorrência, persistência, peculiaridades de ambiente,
falhas conceituais de UX). Resumo protocolar breve que omite armadilhas e histórico útil não é aceito. A trava mecânica no CLI serve de garantia para impedir omissões. O resto o script grava.

Duas listas separadas, e a separação é o que impede tarefa de gerar tarefa:

| Lista | O que entra | Custo |
|---|---|---|
| `achados_encaminhados` | pertence a uma tarefa que já existe. Nomeia a dona | Light, sem registro próprio |
| `tarefas_geradas` | trabalho novo | vira tarefa |

Nada encontrado é resposta legítima, e se escreve.
