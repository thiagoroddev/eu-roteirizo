# TASK-CHORE-076 · Atualizar mentor-agent para v0.17.0 e retirar as correcoes locais que a versao trouxe


## Plano (Portão 1, integral)

**Pedido original:** autorizado (abrir a tarefa que atualiza o Eu Roteirizo para a 0.17.0 e limpa as entradas aplicada aqui)

**Problema canônico:** atualizacao de dependencia vendorizada (vendored dependency upgrade)

### O que muda

- `package.json` - mentor-agent de github:thiagoroddev/mentor-agent#v0.16.0 para #v0.17.0 (npm i -D)
- `package-lock.json` - resolucao do mentor-agent 0.17.0
- `.mentor/` e mentor.mjs - sobrescritos pelo node mentor.mjs instalar --forcar; as copias das skills em .agents/skills e .claude/skills sao regeneradas
- `docs-mentor/patches-do-pacote.json` - versao_pacote 0.17.0 e lista de patches vazia: os 43 arquivos agora sao os do pacote
- `docs-mentor/melhorias-do-pacote.md` - as 21 entradas com estado aplicada aqui passam a incorporada no mentor-agent v0.17.0 em 18/10/26, como as 21 anteriores; a regra do topo fica
- `docs-mentor/melhorias-do-pacote.test.ts` - saem os blocos das correcoes que a 0.17.0 trouxe (os testes agora vivem no pacote, em testes/correcoes-de-campo-0-17.test.ts); fica o bloco de integridade, com a versao 0.17.0
- `docs-mentor/contexto.json` - _meta.versao_do_pacote 0.17.0 (o instalar grava)
- `mentor.mjs` - copiado do pacote 0.17.0 pelo instalar --forcar
- `.agents/skills/revisao/SKILL.md` e `.claude/skills/revisao/SKILL.md` - copias regeneradas da skill revisao
- `.agents/skills/.mentor-skills.json` e `.claude/skills/.mentor-skills.json` - indices das copias, com o hash novo

### Critérios de aceite

- node_modules/mentor-agent e .mentor/manifesto.json na versao 0.17.0 — teste: docs-mentor/melhorias-do-pacote.test.ts > integridade do mentor-agent no projeto piloto
- patch listar sem patch local e verificar sem divergencia do pacote — teste: docs-mentor/melhorias-do-pacote.test.ts > nenhum patch local fora do registro
- verificar e doctor rodam com saida 0 — teste: docs-mentor/melhorias-do-pacote.test.ts > verificar e doctor
- nenhuma entrada com estado aplicada aqui em melhorias-do-pacote.md — teste: nao se aplica: conferido por grep e registrado no Desfecho

### Discordância

- O que faria diferente: Nada a objetar
- O que preocupa: Arquivo de outra sessao na pasta principal pode bloquear a limpeza do worktree no fechamento
- O que existe pronto: O proprio instalar --forcar do pacote

**Impacto:** so o Mentor: .mentor/, mentor.mjs, copias de skills, registros em docs-mentor/ e a versao da dependencia de desenvolvimento

### Riscos

- Regra 7 do melhorias-do-pacote.md manda remover a entrada; o historico do arquivo sempre marcou incorporada. Sigo o historico e deixo a decisao explicita no plano
- O finalizar integra e envia, mas a limpeza do worktree pode parar no arquivo de outra sessao na pasta principal, como aconteceu com a TASK-RF-105 em 18/10/26; o arquivo e preservado e a limpeza fica pendente

**Dependências novas:** nenhuma.

**Proporcionalidade:** Pediram atualizar e limpar; proponho so isso: instalar a 0.17.0, zerar o registro de patches, marcar as entradas e reduzir o arquivo de testes ao bloco de integridade. Nenhum artefato novo.

## Decisoes tomadas
- As 21 entradas "aplicada aqui" viraram "incorporada no mentor-agent v0.17.0 em 18/10/26", como as 21 das versoes anteriores, e nao foram removidas (decisao do mantenedor no Portao 1).
- O `melhorias-do-pacote.test.ts` ficou com o bloco de integridade, agora na 0.17.0, e com o C059-2. O C059-2 confere a configuracao deste projeto (os gatilhos das skills de rota no `contexto.json`) e foi retirado do pacote justamente por ser do piloto; se saisse daqui tambem, ninguem mais o conferiria. Pequeno desvio do plano, que previa so o bloco de integridade.
- `patches-do-pacote.json` com `versao_pacote` 0.17.0 e lista vazia: o `patch listar` nao acusa patch nem divergencia.

## O que nao foi feito, e por que
- Nenhuma mudanca no codigo do produto, nos gates do produto ou no `contexto.json` alem da versao gravada pelo `instalar`: a classificacao de dados do routing-lab ja estava em `seguranca.inventario_de_dado_pessoal`, de onde o pacote passa a le-la.

## Testes de descoberta
Nenhum.

## Aprendizados
- O `instalar --forcar` avisa quais leis mudam (`processos/revisao.md` e `processos/trabalho-paralelo.md` nesta versao): ler esse diff antes de seguir.

## Roteiro Sugerido de Validacao Manual (Usuario)
Melhoria do proprio Mentor: sem validacao manual. Pelo uso: na proxima tarefa, `task iniciar` num worktree novo deve funcionar sem `posse migrar` manual, e o `doctor` deve mostrar as restricoes resolvidas pela ADR-013 como "possui ADR vinculada".

## Desfecho e Validacao Real
- **Comportamento observado:** `npm i -D github:thiagoroddev/mentor-agent#v0.17.0` instalou a 0.17.0, e o `instalar --forcar` sobrescreveu `.mentor/` e `mentor.mjs` e atualizou as copias da skill `revisao`. O `gerar` regenerou as vistas. `patch listar`: nenhum patch local e nenhuma divergencia do pacote. Nenhuma entrada com estado "aplicada aqui" restou.
- **Doctor:** saida 0. As restricoes da ADR-013 passaram a aparecer como "possui ADR vinculada (ADR-013)". O aviso "revisao geral atrasada" aparece porque o `RG-001.md` ainda nao esta commitado na `main`; nao e regressao.
- **Armadilhas:** o `verificar` reprova enquanto a narrativa da propria tarefa tem marcador, e por isso o teste de integridade so passa com a narrativa preenchida.
- **Gates:** melhoria exclusiva do Mentor mais a dependencia de desenvolvimento; os gates do produto nao se aplicam (nucleo, secao 2). Evidencia: `npm run test:mentor`, `verificar` e `doctor`, registrados abaixo.
- **Varredura do secao 6:** nada encontrado.
- **Resultado:** `npm run test:mentor` com 5 testes aprovados; `verificar` APROVADO; `doctor` com saida 0.
- **Gate de testes do produto:** exigido pelo finalizar por causa do defeito anotado no melhorias-do-pacote.md em 18/10/26 16:45. Depois de trazer a `main`, o finalizar conta o código da TASK-RF-105 como desta tarefa. As duas primeiras rodadas falharam só por estouro de tempo, com a máquina em load average 60 (1 e depois 28 testes; o arquivo que falhou passa sozinho, 37/37). Com a carga baixa, `npm run test` deu APROVADO (saída 0, 48,6 s).
- **Validação manual dispensada:** o que ela cobra é a UI do Lab da TASK-RF-105, que já fechou; esta tarefa não toca o produto. A correção do defeito vai numa tarefa própria.
- **Vermelho do TDD dispensado:** pela mesma causa, a tarefa não tem teste de produto novo para nascer vermelho.
