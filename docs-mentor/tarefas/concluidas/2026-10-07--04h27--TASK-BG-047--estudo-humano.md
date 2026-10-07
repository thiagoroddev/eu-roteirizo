# TASK-BG-047 · Laboratorio: receita Vizinho Mais Proximo sobre Paradas ignora o ponto de partida do veiculo e comeca na primeira parada do agrupamento (stops[0], ordem da planilha); o 2-opt herda o roteiro. Rodada de teste no Valhalla: 1a parada a 386 m com outra a 117 m do veiculo; 1,26 km contra 820 m da Insercao

<!-- mentor:plano:inicio -->
## Plano técnico para aprovação (Portão 1)

### Problema e hipótese

As receitas agrupadas devem avaliar a primeira parada desde o ponto externo do veículo. O NN agrupado parte hoje de `stops[0]`; a Inserção agrupada inicializa sem considerar `start-external`; e o SPIKE agrupado limita partidas candidatas a um prefixo da lista. O problema canônico é a seleção depot-aware da semente em heurísticas de roteamento sobre paradas. A evidência está em `algorithms/stopConstructors.ts`, `algorithms/stopRefiners.ts` e nos testes existentes.

A BG-044 descreve causa sobreposta. A recomendação é fazer da BG-047 a dona da correção expandida e absorver a duplicata. Essa alteração da fila não foi executada; requer autorização explícita própria.

### Arquivos e mudanças

- `__utilidades-back-office__/routing-lab/algorithms/stopConstructors.ts`: NN agrupado escolhe a primeira parada pelo menor custo efetivo de `start-external`, desempate estável por ID e respeito ao fim fixo. Inserção agrupada usa a partida externa na escolha da semente e nos deltas de inserção na cabeça. Sem partida externa, preserva o comportamento atual.
- `__utilidades-back-office__/routing-lab/algorithms/stopRefiners.ts`: ordenar as partidas candidatas do multi-start do SPIKE agrupado pelo custo efetivo desde `start-external` antes de aplicar `multiStartAttempts`; ao fixar a semente, passar ao construtor um `deliveryId` membro da parada escolhida, pois o endpoint é resolvido por entrega. Preservar a avaliação completa, que já considera a aresta externa.
- `__utilidades-back-office__/routing-lab/algorithms/stopConstructors.test.ts`: regressões para NN e Inserção, com ordem de entrada adversa, matriz dirigida, custo efetivo, fim fixo e inserção na cabeça.
- `__utilidades-back-office__/routing-lab/algorithms/stopRefiners.test.ts`: caso em que a partida externa mais barata aparece depois do prefixo da lista e precisa entrar no conjunto limitado do SPIKE.

Não mudar as buscas individuais, o provedor, o contrato de cenário ou o modelo de dados. Relocate e 2-opt já incluem `start-external` no custo total; não fixar a primeira parada nesses refinadores, pois podem melhorar legitimamente a sequência desde que considerem essa aresta.

### Critérios de aceite e provas

1. NN agrupado escolhe a parada de menor custo efetivo desde `start-external`, com desempate determinístico, e conserva o fim fixo. Prova: `stopConstructors.test.ts`, “nearest neighbor agrupado usa o custo da partida externa e preserva o fim fixo”.
2. Inserção agrupada usa a aresta externa na escolha inicial e nos deltas de inserção na cabeça, preserva extremos e mantém comportamento de partida livre. Prova: `stopConstructors.test.ts`, “inserção agrupada considera start-external na semente e no delta da cabeça”.
3. SPIKE agrupado ordena partidas pelo custo externo antes do limite multi-start e compara rotas incluindo a perna externa. Prova: `stopRefiners.test.ts`, “SPIKE agrupado prioriza partidas pelo custo externo antes do limite multi-start”.

Seguir TDD: criar os testes e observar o gate vermelho antes de alterar produção; implementar até verde. Na validação final, rodar os gates declarados `npm run test`, `npm run typecheck`, `npm run lint` e `npm run build`. Teste focado do laboratório orienta o ciclo, mas não substitui gate completo.

### Impacto, riscos e alternativas

Impacto restrito às receitas agrupadas do laboratório. Não há dependências novas nem arquivos novos. Esforço passa de P para M (dois módulos de algoritmo e dois arquivos de teste).

A alternativa de menor impacto é pontuar o arco externo nas decisões das receitas, usando matriz e `EffectiveObjectiveEvaluator`; é a escolhida. A alternativa uniforme seria modelar o veículo como nó de depósito sintético, mas isso mudaria sequências, extremos e contratos de relatório sem necessidade demonstrada.

Riscos: respeitar custos dirigidos e o objetivo configurado; incluir a variação da aresta externa nas inserções na cabeça; reservar o fim fixo; e manter claro que o SPIKE é heurístico, sem promessa de ótimo global. ADR-002 permanece atendida: roteamento local sobre matriz OSM, sem troca de provedor ou arquitetura.

### Reuso, habilidades e avaliação

Reusar `evaluateStepCost`, `evaluateInsertionDelta`, `DirectedDistanceMatrix`, a chave `start-external`, `evaluateTourTotalCost` e os testes atuais. `nearestNeighbor.ts` serve como referência de comportamento individual, mas não deve ser copiado, pois o fluxo agrupado precisa respeitar seu objetivo efetivo. Nenhum artefato novo é necessário.

Habilidade de execução: `test-design`, para TDD e regressões discriminatórias. Planejamento feito com a habilidade `planejamento`.

Planejamento: complexidade moderada, dimensão dominante incerteza, esforço médio/perfil geral. Execução: complexidade moderada, validação discriminatória dominante, esforço médio/perfil geral; os testes precisam falsificar escolhas por ordem de entrada e preservar extremos.

### Validação manual sugerida

Como a tarefa altera heurísticas de roteamento, a validação humana fica pendente para o fechamento. No laboratório, use cenário agrupado com início externo e ordem de paradas embaralhada para que a primeira da lista não seja a mais barata desde o veículo. Rode NN, Inserção e SPIKE; confira a primeira parada e o custo da perna inicial, o fim fixo e a estabilidade numa segunda execução. O roteiro final será atualizado com o comportamento realmente observado após a implementação.
<!-- mentor:plano:fim -->

## Decisoes tomadas
Portão 1 aprovado pelo usuário com “autorizado”, incluindo a absorção da BG-044. Correções implementadas no ramo `codex/task-bg-047`, em worktree próprio. A primeira parada usa o objetivo efetivo; os refinadores podem trocar a cabeça se melhorarem o custo da rota inteira.

## O que nao foi feito, e por que
A BG-044 foi absorvida pelo CLI. O Portão 2 foi autorizado pelo mantenedor com “sim” à proposta explícita de fechar, commitar, integrar na main e fazer push. A execução da entrega segue o fluxo local declarado no contexto. Não foi implementada regra de atendimento ao passar junto a uma parada. Após comparar a versão corrigida na porta 5174, o usuário confirmou “validado, consertado”; não há falha residual confirmada no caso relatado da parada 19 que justifique ampliar novamente esta tarefa.

## Testes de descoberta
O teste vermelho do SPIKE revelou que runSpikeGroupedLab passava um stopId como deliveryId ao construtor NN; como este resolve início fixo pelos membros da parada, ignorava a semente solicitada. A execução passou a converter a semente para um deliveryId membro antes da chamada.

## Aprendizados
O identificador de parada e o deliveryId do endpoint não são intercambiáveis no construtor NN; a integração do multi-start precisa passar um membro real da parada.

## Roteiro Sugerido de Validacao Manual (Usuario)
A versão implementada está servida no worktree pela porta 5174; a porta 5173 continua servindo a pasta principal. Exportar o pacote JSON da rodada na 5173 e importá-lo na 5174, mantendo cenário, partida, agrupamento, motor e fórmula. Executar uma nova rodada de NN, Inserção e SPIKE; conferir primeira parada, custo da perna inicial, fim fixo e repetibilidade. Reabrir resultado salvo não executa o algoritmo corrigido. Para o relato da parada 19, comparar sua posição na sequência e verificar se antecipá-la preserva todas as entregas e reduz ou mantém o custo completo; proximidade visual à linha não prova acesso equivalente.

## Desfecho e Validacao Real
Execução implementada e validada; Portão 2 autorizado para esta entrega. O gate de testes registrou o vermelho dos três novos casos antes da alteração de produção. Após a correção, a execução focada dos dois arquivos passou com 11 testes. Lint falhou duas vezes por formatação; a última linha em branco foi corrigida. Após a validação humana da versão isolada, a bateria final via `task gates TASK-BG-047` passou: tipos, lint, suíte completa (1654 testes) e build. A evidência de cada comando foi registrada pelo Mentor no JSON da tarefa, com os logs abaixo.

O usuário forneceu seis imagens de uma rodada: NN e 2-opt iniciam a 755 m, com alternativas exibidas a 223 m e 312 m; o trajeto inicial passa visualmente junto à parada 19, atendida depois. A Inserção também exibe um início mais distante. A tabela é uma reconstrução ordenada por distância, não a decisão capturada nem o ranking do objetivo efetivo. A fórmula visível na bancada é de tempo com ponderação de caminhada.

O usuário informou que a rodada era nova no worktree e confirmou a URL `http://localhost:5173/laboratorio`. A inspeção dos processos mostrou `npm run dev:lab` e Vite executando na pasta principal, não no worktree. A aba aberta coincide com os resultados das imagens; portanto essas imagens não validam a implementação isolada. A configuração de partida visível naquela bancada também diferia da partida registrada na sequência exibida: resultado e controles podem representar estados distintos. A comparação foi encaminhada para nova rodada no worktree, na porta 5174.

Achado de produto registrado: o modelo atende paradas conforme a sequência explícita, sem antecipar automaticamente uma parada cuja âncora esteja no trajeto de outro trecho. O caso 19 é candidato à investigação de realocação de parada ao longo do caminho; validar acesso/sentido viário, retirar sua ocorrência posterior, reavaliar todos os arcos afetados e custos completos antes de atribuir melhoria. Na rodada posterior na porta 5174, o usuário confirmou a correção. O relatório comparativo confirma execução concluída das cinco receitas e 22 paradas; não contém a sequência detalhada e, isoladamente, não demonstra a ordem da parada 19. Não há evidência de persistência do defeito após a correção, nem prova de ganho que exija nova regra de atendimento incidental.

Varredura proporcional: não surgiram novos achados confirmados de segurança, dados expostos, performance ou gates sem efeito. O comportamento de atendimento incidental é uma lacuna a avaliar, registrada acima, sem implementação adicional. Não foram copiados endereços ou dados dos destinatários para este registro.


### Validação humana da versão corrigida

O mantenedor executou a versão isolada em `http://localhost:5174/laboratorio` e declarou no chat “validado, consertado”, anexando os resultados comparativos da rodada. A confirmação foi registrada com `task validar TASK-BG-047 --aprovado`. O relatório usa Tempo Balanceado com Ponderação de Caminhada, com cinco receitas agrupadas concluídas, todas com 22 paradas e 2,94 km de caminhada. Distâncias de veículo observadas: SPIKE 6,91 km; Relocate 7,06 km; Inserção 7,28 km; 2-opt 7,67 km; NN 8,23 km. A referência humana permanece melhor (6,17 km de veículo, 2,86 km de caminhada); esta correção não promete ótimo global nem promoção automática da receita.

Conclusão manual: o comportamento relatado foi considerado corrigido pelo usuário. Fechamento, commit, integração e push autorizados pelo mantenedor com “sim” à proposta explícita apresentada no chat.


### Evidências finais dos gates

- tipos: APROVADO; comando `npm run typecheck`; saída 0; log `docs-mentor/.evidencias/logs/TASK-BG-047-tipos-1791357776044.log`.
- lint: APROVADO; comando `npm run lint`; saída 0; log `docs-mentor/.evidencias/logs/TASK-BG-047-lint-1791357796768.log`.
- testes: APROVADO; comando `npm run test`; saída 0; log `docs-mentor/.evidencias/logs/TASK-BG-047-testes-1791357834932.log`.
- build: APROVADO; comando `npm run build`; saída 0; log `docs-mentor/.evidencias/logs/TASK-BG-047-build-1791357849644.log`.
- Validação manual: aprovada pelo mantenedor com a confirmação “validado, consertado”, registrada pelo CLI.


### Preparação da entrega autorizada

Após `git fetch origin`, o ramo da tarefa, `origin/main` e `main` tinham a mesma base. As sincronizações com `origin/main` e `main` retornaram “Already up to date”, sem conflitos ou alteração de código. A checagem de integração via `task gates TASK-BG-047` reutilizou as quatro evidências aprovadas por compatibilidade dos insumos.


### Memória operacional estruturada

```json mentor:memoria
{
  "resultado": "NN, Insercao e SPIKE agrupados passam a considerar a partida externa. BG-044 absorvida. Validacao humana aprovada na porta 5174; tipos, lint, 1654 testes e build aprovados. Entrega autorizada pelo mantenedor.",
  "aprendizados": [
    "A porta 5173 servia a pasta principal; uma rodada nova podia executar o codigo antigo. Conferir o checkout do servidor antes de avaliar a correcao.",
    "Endpoints fixedDelivery recebem deliveryId membro, nao stopId; a conversao permite que o SPIKE respeite a semente selecionada.",
    "A tabela de alternativas reconstrui a sequencia por distancia; nao prova o ranking do objetivo efetivo usado na busca."
  ],
  "limites_conhecidos": [
    "Heuristicas nao garantem otimo global; a referencia humana permaneceu melhor na rodada validada.",
    "Nao foi implementado atendimento automatico ao passar junto a outra parada. O usuario considerou o caso relatado corrigido na versao isolada.",
    "A contagem de operacoes do SPIKE nao inclui a ordenacao preliminar das sementes; nao representa todas as avaliacoes internas.",
    "O teste de SPIKE verifica a saida composta; nao isola a selecao das sementes dos refinadores posteriores."
  ]
}
```

### Revisão leve da tarefa

Auto-revisão do diff dos quatro arquivos de algoritmos e testes, com a skill `revisao` e `test-design`. Reuso: avaliador efetivo, matriz dirigida e resolução dos endpoints existentes. Coesão: seleção de semente e delta de cabeça permanecem nos construtores; refinadores mantêm avaliação completa. Sem nova dependência, abstração ou I/O. Lint das linhas alteradas limpo; regressões observaram vermelho antes do verde. Não há achado bloqueante para a seleção da partida externa validada. Limitações: auto-revisão não é independente; os padrões TypeScript e Vitest possuem dispensa declarada no contexto e não foram criados. Duas recomendações registradas: contabilizar o ranking preliminar do SPIKE nas operações, e isolar em teste a seleção das sementes da composição dos refinadores. Veredito: APROVADO COM RESSALVAS, sem correção funcional adicional nesta entrega.
