# TASK-CHORE-037 · Permitir finalizar coordenadora de épico com fatias diretas encerradas

## Resumo da correcao

Causa: o `task fatiar` transforma o pai em épico que "não se executa", mas o `task finalizar` só aceitava tarefa em execução e exigia gates, `commit_base` e diff próprios. A TASK-BG-028, coordenadora de BG-029, BG-030, BG-032 e BG-033, todas concluídas, não tinha como fechar sem ser iniciada e finalizada com `--retroativa` e gates que não checariam nada.

Correção em `.mentor/scripts/cmd-tarefa.ts`: o `finalizar` desvia para o fechamento de coordenadora quando a tarefa tem `plano_do_epico` e ao menos uma fatia direta (`fatia_de` apontando para ela). Nesse caminho:

- fatia direta aberta, em execução ou pausada bloqueia, e a recusa nomeia cada uma;
- fatia cancelada ou absorvida só passa se o `## Desfecho` citar o ID dela, explicando como o escopo foi resolvido;
- exige narrativa com `## Desfecho` preenchido, `plano.composicao` completa quando a coordenadora também é fatia, e achados com destino;
- não exige estado em execução, gates, `commit_base`, diff, REV nem validação manual próprios.

Os dois ajustes do mantenedor ao plano entraram como estão: a coordenadora é reconhecida pelas duas condições juntas, para que uma tarefa comum não ganhe dispensas; e fatia viva sempre bloqueia, por isso a RF-059 continua bloqueada pela RF-080.

Desfecho, achados, composição e a conclusão (mover para `concluidas`, promover a narrativa, vincular requisito) viraram funções compartilhadas pelos dois caminhos. O fechamento comum mantém mensagens e comportamento.

## Aprendizados ou armadilhas

- A primeira rodada da suíte completa reprovou a F09-2: o `verificar` acusou `cmd-tarefa.ts` alterado além do patch registrado para a TASK-BG-032. Não era regressão; faltava registrar o patch desta tarefa (`mentor patch registrar`). Depois do registro, 70 de 70.
- Os testes passaram de primeira, então conferi por mutação que exercitam a regra: desligar o ramo da coordenadora derruba F12-2, F12-3 e F12-4; aceitar pai sem `plano_do_epico` derruba F12-1.
- A lista de fatias não é gravada na coordenadora: ela se deriva de `fatia_de` (núcleo §3.3). A saída do comando lista as fatias e o estado de cada uma.

## Roteiro Sugerido de Validacao Manual (Usuario)

Não se aplica: melhoria exclusiva do Mentor (exceção autorreferente de 23/09/26). O primeiro uso real é o fechamento da TASK-BG-028 logo em seguida.

## Desfecho e Validacao Real

F12 (quatro casos) cobre: tarefa sem `plano_do_epico` ou sem fatia segue o fluxo normal; fatia viva bloqueia; cancelada/absorvida exige citação no Desfecho; Desfecho e composição obrigatórios; fechamento sem estado em execução, gates nem `commit_base`, com a narrativa promovida a estudo humano. Suíte `test:mentor` 70/70, `typecheck:mentor` sem erro, `lint:mentor` sem aviso novo (os seis avisos existentes são de outros arquivos). Gates do produto não se aplicam (núcleo §7). REV continua desligada no contexto. Falta levar ao pacote o ramo da coordenadora, o teste F12 e uma linha em `processos/tarefa.md`, conforme a entrada em `melhorias-do-pacote.md`.
