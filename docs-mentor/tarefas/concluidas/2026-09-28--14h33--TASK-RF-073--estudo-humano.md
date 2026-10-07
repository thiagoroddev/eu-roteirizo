# TASK-RF-073 · Estudar referências humanas e comparar vencedores por modalidade

## Estado e decisão proposta para o Portão 1

Planejamento; implementação e gates do produto NÃO EXECUTADOS. A tarefa continua aberta, na reserva. Pré-requisitos: TASK-RF-076 e TASK-RF-062 concluídas. Épico TASK-RF-059, origem RF-64. Perfil Standard completo; esforço humano M / IA G após a divisão proposta, com 11 arquivos de produto e testes.

Pedido atual: “planeje a TASK-RF-073”. O plano histórico `h2-estudo.md` permanece preservado. O pedido mais recente sobre TASK-BG-028 define a referência JSON como apoio visual humano, sem influência nos cálculos. Essa instrução substitui a proposta antiga de usar automaticamente a referência para derivar recortes executáveis.

Proponho duas entregas: RF-073 fornece comparação, elegibilidade e vencedores por modalidade; uma futura fatia H2b fornece observações, hipóteses, resultados de testes e sua persistência. A H2 completa ultrapassa o limite de contexto do Mentor ao acrescentar tipos, armazenamento, editor, histórico e pacotes. H2b conserva esse escopo, sem cancelá-lo; seu ID e plano próprio serão registrados pelo CLI após aprovação da divisão. BG-028 continua dependente de RF-073, pois precisa da fronteira entre candidatos e referência, não das anotações.

## Problema demonstrado e limites da evidência

O código atual classifica referências por trechos do nome da receita em `core/categorization.ts`; também considera a presença de paradas como sinal de agrupamento, embora o modo individual possa usar paradas unitárias. `core/eligibility.ts` ordena por score e pode reutilizar elegibilidade armazenada sem recalcular o perfil solicitado. `core/runner.ts` grava o vencedor por esse caminho e o recalcula quando muda a fórmula experimental. Tabela e relatório filtram referências de formas diferentes. Ausências viram zero em alguns valores e sinais de diferenças são presumidos.

Esses caminhos permitem um vencedor que não corresponde ao menor tempo total completo ou uma classificação diferente entre tabela, manifesto e exportação. A suspeita de que importar JSON contamina a execução ainda não foi reproduzida: não será declarada como causa demonstrada nesta tarefa. BG-028 verificará a igualdade das entradas e resultados entre JSON configurado e romaneio equivalente.

Problema canônico: comparação controlada de experimentos, validade de benchmarks e ranqueamento multicritério com objetivos de busca distintos da métrica de avaliação. Não construir outro otimizador.

## Fronteira da entrega

- RF-073: papel explícito das tentativas, modalidade efetivamente executada, protocolo congelado de comparação, elegibilidade operacional, ranking experimental separado, vencedores por modalidade e coerência do relatório.
- BG-028: retirar importações do catálogo de receitas; abrir JSON automaticamente como referência com grupos e estatísticas; pontos brutos sem numeração; Comercial, Residencial e Indefinido; impedir que ordem, grupos ou métricas humanas alimentem os algoritmos. A referência não passa a ser uma nova receita nesta entrega.
- H2b proposta: registrar observação, hipótese e resultado como entidades distintas; vincular caso, evidência, receita/versionamento e avaliação; salvar/reabrir/exportar estudos usando E1. Uma receita inspirada no estudo exige tarefa própria e validação em corpus independente.
- Sem promoção automática para o app, penalização de semáforos ou mudança no traçado das calçadas. Melhor desta rodada não equivale a melhor universal.

## Contrato técnico

### 1. Papel, modalidade e protocolo

Adicionar em `core/manifest.ts` campos opcionais e versionados de comparação nas tentativas: `comparisonRole` (candidate/reference), `executionMode` (individual/grouped) e `comparisonContext`. Campos opcionais permitem ler manifestos antigos sem migrar o IndexedDB. Referência humana importada nunca concorre. Algoritmo que usa a ordem de entrada deve ser distinguido do arquivo humano importado: seu papel vem do contrato de execução, não da palavra baseline no nome.

O contexto registra versão do protocolo, runId, universo de entregas/pacotes executado, endpoints, pressupostos operacionais, restrições externas de agrupamento e proveniência disponível. O runner constrói um snapshot único a partir das entradas executáveis; não lê ordem, grupos ou métricas da referência para compor esse protocolo. Congelar o contexto antes da busca e anexá-lo também a tentativas incompletas, permitindo explicar a exclusão. A modalidade vem das capacidades e do modo efetivo de execução, nunca da quantidade de paradas.

Uma coorte é o conjunto com mesmo runId e protocolo compatível. Universo completo e recortes explicitamente executados permanecem separados. Diferentes velocidades, endpoints, limites de caminhada/carga ou qualidade de evidência não recebem um vencedor conjunto. A modalidade não faz parte da chave que impede a comparação individual versus agrupado; estratégia de busca e fórmula própria da receita também não, porque são alternativas sob o mesmo problema. Comparar somente sequenciadores exige a mesma partição fixa de paradas; comparar receitas completas admite partições diferentes sob iguais restrições.

Não afirmar reprodutibilidade entre execuções somente com o fingerprint atual do grafo: ele não identifica todos os pesos/arestas. Comparação entre runs/corpus exige protocolo posterior. Para legado, recuperar somente informações comprováveis pelo snapshot. Adaptador de IDs antigos conhecidos pode preservar apresentação, mas ausência de papel ou protocolo verificável gera “comparabilidade não comprovada”, sem fabricar campeão operacional. Nomes arbitrários contendo human/reference/baseline não determinam papel.

### 2. Elegibilidade e duas réguas

Recalcular elegibilidade com o perfil solicitado; cache de perfil anterior não substitui a decisão. Candidato operacional precisa estar concluído, válido, cobrir exatamente IDs e pacotes esperados sem omissões/duplicações, cumprir restrições e possuir evidência viária exigida para veículo e caminhada. Referência, parcial, cancelado, falha, estimativa proibida ou contexto incompleto ficam inspecionáveis com motivo explícito, fora do ranking operacional.

A régua operacional minimiza `totalModeledTimeSeconds`: veículo + caminhada + atendimento + overhead de paradas + espera. Todas as parcelas exigidas pelo perfil devem existir, ser finitas e não negativas; total e soma devem reconciliar dentro de tolerância documentada para arredondamento. Zero explícito é legítimo, ausência não é zero. Caminhada inclui rua e acesso conforme o modelo operacional executado. Não recalcular a física ao trocar pesos de uma fórmula experimental.

O ranking experimental aplica uma mesma fórmula de avaliação a todos os candidatos compatíveis, com unidades e snapshot identificados. O objetivo próprio de cada receita dirige sua busca, mas seu score heterogêneo não serve como régua comum. Score experimental e classificação operacional são apresentados com rótulos distintos. Não misturar dimensões ou fórmulas sem reevaluar pela mesma régua.

Centralizar os comparadores em `core/eligibility.ts` e a composição do dossiê em `core/categorization.ts`. Runner, tabela e relatório consomem esses resultados. Definir vencedores individual e agrupado por coorte; ausência de candidato elegível retorna null e motivo. Em igualdade dentro da tolerância, indicar empate; attemptId estabiliza ordenação e representante técnico sem alegar superioridade.

Manter `winningAttemptId` como representante operacional geral apenas quando há uma única coorte comprovada; com coortes incompatíveis, null. Adicionar resultado por coorte/modalidade ao manifesto. Em reavaliação de fórmula, mudar apenas score/ranking experimental e seu snapshot; vencedor operacional e entradas físicas ficam invariantes.

### 3. Apresentação e exportação

`ComparisonTable.tsx` mostra referências separadas dos candidatos e badges com modalidade e régua explícitas. A aba geral não cria um segundo campeão contraditório. Oferecer melhor individual, melhor agrupado e motivo quando algum faltar, sempre com o escopo da rodada. Indicar qualidade/limitações e a distinção entre estudo e promoção.

Diferenças usam valores assinados reais; agrupamento pode aumentar distância veicular ou reduzir caminhada. Percentuais só existem para métricas disponíveis, denominador positivo e base comparável. Referência parcial ou sem protocolo não recebe afirmação “X% melhor” para o universo completo. Dados ausentes aparecem como indisponíveis. Caminhada de rua e acesso permanecem identificáveis.

`exportReport.ts` usa o mesmo dossiê, vencedores, empates, exclusões e snapshots executados. A função de relatório completo prioriza os pressupostos gravados no manifesto sobre controles atuais da tela. O relatório declara: “melhor desta rodada, sob este protocolo; sem promoção automática”.

## Arquivos e sequência de implementação

Todos os caminhos abaixo partem de `__utilidades-back-office__/routing-lab/`:

1. `core/manifest.ts`: tipos opcionais do protocolo/papel/modalidade e resultado por coorte. Testar serialização e legado no teste do runner, sem abrir outro arquivo nesta fatia.
2. `core/eligibility.ts` e `core/eligibility.test.ts`: criar primeiro regressões vermelhas para cobertura, perfil, evidência, parcelas completas, coortes, empate e separação entre réguas; implementar funções puras.
3. `core/categorization.ts` e `core/categorization.test.ts`: substituir heurísticas de nomes/paradas pelo contrato; compor campeões e diferenças com comparabilidade explícita.
4. `core/runner.ts` e `core/runner.test.ts`: congelar contexto, carimbar tentativas em todas as saídas, reconciliar winningAttemptId e reavaliação. Exercitar manifesto serializado e ausência de referência humana.
5. `browser/components/ComparisonTable.tsx` e `browser/components/ComparisonTable.test.tsx`: apresentar régua, modalidade, referência, empate, exclusões e ausência de métricas a partir do dossiê comum.
6. `core/exportReport.ts` e `core/exportReport.test.ts`: reproduzir o mesmo resultado e snapshot no Markdown.

Total: 11 arquivos. Se a inspeção exigir novos contratos no registry, storage ou página, revisar a divisão antes de ampliar o escopo; não contornar o limite escondendo mudanças fora do plano. Documentos desta tarefa e registros gerados pelo Mentor acompanham a execução, sem alterar artefatos locais de romaneios do operador.

## Critérios de aceite e regressões

1. `core/eligibility.test.ts > operational ranking uses complete total time`: A com 100s de veículo + 120s de caminhada perde para B com 150s + 20s, mantendo demais parcelas iguais, independentemente dos scores próprios. Parcela ausente, total incoerente, referência e cobertura incompleta não vencem.
2. `core/categorization.test.ts > explicit role and executed mode`: candidato com nome baseline continua candidato; referência explícita não vence; paradas unitárias não transformam modalidade individual em agrupada; legado sem prova fica diagnosticado.
3. `core/eligibility.test.ts > cohorts profiles and ties`: endpoints/universos/limites distintos não partilham campeão; perfil strict não reutiliza aprovação permissiva; empate fica explícito; nenhuma modalidade elegível não inventa vencedor.
4. `core/runner.test.ts > immutable operational comparison`: executar sem referência gera candidatos e protocolo; serializar/reler preserva o contrato; reavaliar fórmula muda score experimental sem mudar métricas físicas ou vencedor operacional. Alterar apenas campos visuais da referência não altera o contexto de comparação.
5. `browser/components/ComparisonTable.test.tsx > modality winners and comparable deltas`: tabela distingue as duas réguas, exibe coorte e referências, trata ausência como indisponível e calcula sinais/percentuais válidos sem campeões duplicados.
6. `core/exportReport.test.ts > report agrees with operational dossier`: relatório e tabela usam mesmos campeões, exclusões, empates e valores; pressupostos executados prevalecem; referência parcial não recebe ganho universal; explicita ausência de promoção.

Os nomes acima são contratos de testes a criar/adaptar, não evidências já executadas. Após aprovação: registrar vermelho antes de verde conforme TDD; rodar suíte focal desses cinco testes, gates configurados de testes/typecheck/lint/build e `node mentor.mjs verificar`. Não declarar aprovação sem saída/comando registrado pelo Mentor.

## Roteiro de validação manual no protótipo

Após a implementação, abrir o laboratório e executar o mesmo cenário com receitas individuais e agrupadas. Conferir quem minimiza tempo total e identificar separadamente o score experimental. Trocar a fórmula de avaliação: somente o ranking experimental deve mudar. Inspecionar uma tentativa com paradas unitárias: ela permanece individual.

Carregar um histórico e exportar o dossiê; conferir campeões, parcelas, pressupostos e empates contra a tela. Testar cenário sem candidatos válidos e uma referência parcial: devem existir motivos de exclusão e valores indisponíveis, sem troféu ou ganho percentual inventado. Comparar limites/endpoints diferentes: a interface deve separar as coortes. Registros legados devem abrir sem quebra e avisar quando não há comprovação para ranking.

A orientação manual é sugestão ao operador, não bloqueio artificial do CLI. Autoexibição da referência importada, estatísticas antes do cálculo e pontos brutos sem números só estarão prontos para validar na BG-028. Na execução, registrar observações reais, peculiaridades de cache/persistência/ambiente e desfecho dos gates em `## Desfecho e Validação Real` antes do Portão 2.

## Alternativas, estado da arte e proporcionalidade

Alternativa recomendada: protocolo imutável local e comparadores puros compartilhados. Reutiliza manifesto, funções de ranking, dossiê, Worker/CLI e E1; resolve o caso no navegador sem serviço novo. Exige os contratos e regressões de domínio acima.

Alternativa externa: adotar rastreador de experimentos. [MLflow Tracking](https://mlflow.org/docs/latest/ml/tracking/) registra parâmetros, métricas, versões e artefatos, com armazenamento local ou servidor; licença [Apache-2.0](https://github.com/mlflow/mlflow/blob/master/LICENSE.txt). [Aim](https://github.com/aimhubio/aim) fornece tracking e exploração de experimentos com SDK Python e licença Apache-2.0. Essas ferramentas poderiam economizar aproximadamente 0–1 semana na futura infraestrutura genérica de estudos, estimativa de planejamento sem benchmark. Não eliminam o protocolo de roteirização, cobertura, distinção de modalidades ou ranking físico; economia direta estimada nesta comparação: zero semanas.

Descartar MLflow nesta fatia pelo custo de integrar runtime/serviço ou exportação externa para a UI local; descartar Aim pela mesma adaptação de SDK/armazenamento à aplicação TypeScript no navegador. Não são alternativas incapazes: são adequadas para estudos maiores, a reconsiderar em H2b. Com qualquer uma, ainda seria necessário construir a validação específica e conectá-la ao mapa/dossiê existente. Nenhuma dependência nova.

O que faria diferente do plano antigo: separar comparação confiável de caderno de estudos e remover o recorte automático guiado pela referência. Preocupações: excluir muitos históricos por metadados insuficientes, regras de qualidade estritas e escopo de 11 arquivos perto do limite. O que já existe: E1 resolve persistência/pacotes; o dossiê e os snapshots resolvem grande parte da apresentação. MLflow/Aim cobrem tracking genérico, não 80% da decisão operacional específica. Reutilizar o existente, sem duplicar motores.

## Impacto, riscos e conclusão do planejamento

Impacto restrito ao laboratório: classificações operacionais podem mudar, corretamente, ao substituir score por tempo total completo. Históricos incompletos continuam acessíveis, mas podem perder elegibilidade. Campos novos opcionais preservam leitura; não sobrescrever dados do usuário para fabricar protocolo.

Riscos e mitigação: consumidores antigos de rankLabAttempts precisam semântica explícita e regressões; perfil/evidência de caminhada exige auditoria das informações realmente disponíveis; campos opcionais não dispensam prova; discrepâncias de soma usam tolerância pequena documentada, não correção silenciosa. Mudanças de fórmula não promovem receita nem reexecutam referência. O isolamento integral das entradas importadas será demonstrado na BG-028, sem alegar que RF-073 já o resolveu.

A direção do épico se mantém: comparar sob uma régua comum e preservar referência humana independente. O planejamento revelou a necessidade de separar ranking operacional, avaliação experimental e estudos persistidos. Entrega e aprendizados de execução serão preenchidos após os testes reais. Portão 1 pendente: aprovar este plano e a divisão H2b; nenhum fechamento, commit ou publicação autorizado neste estágio.

## Execução autorizada e descobertas

O mantenedor respondeu “autorizado” ao plano e à divisão H2b. O CLI iniciou RF-073 e criou TASK-RF-080 na reserva, vinculada a `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/h2b-estudos-persistidos.md`. O texto de planejamento acima permanece integral como registro da proposta aprovada; sua indicação de Portão 1 pendente é histórica. Portão 2 e publicação ainda não foram autorizados.

Criado pelo CLI o requisito específico RF-67 para esta entrega; origem RF-64 e composição no épico TASK-RF-059 foram preservadas. A lista de requisitos da tarefa aponta para RF-67; o vínculo inverso no catálogo e sua promoção serão escritos pelo CLI somente ao finalizar, após autorização. Isso evita apresentar o fechamento de uma fatia como entrega integral do requisito abrangente. O catálogo já marcava RF-64 como implementado antes desta execução; essa marca histórica não é evidência de conclusão do épico.

A implementação ficou nos 11 arquivos de produto/testes previstos. Houve somente formatação adicional em `docs-mentor/melhorias-do-pacote.test.ts`, porque o gate detectou dois erros de Prettier preexistentes. O ajuste não altera o comportamento do Mentor e foi anotado em `docs-mentor/melhorias-do-pacote.md`.

Descoberta dentro da régua comum: o avaliador individual legado soma acesso em uma via, enquanto o agrupado aplica `accessPolicy`. O runner aplica explicitamente o mesmo perfil executado ao resultado individual, preservando o avaliador legado e seus demais consumidores. O teste de singleton ficou vermelho para round_trip (5m individual versus 10m agrupado) e passou após a normalização, cobrindo também one_way. Pressupostos padrão completos são passados à avaliação, evitando o fallback individual legado de atendimento constante quando não há overrides. Reavaliação de fórmula continua preservando métricas físicas.

O protocolo possui universo e pacotes congelados; cobertura também verifica contagem e pacote por parada. Limites de carga/circuito são avaliados, e limites explícitos desde a âncora usam evidência viária do provider, com consultas contabilizadas no orçamento. O modo individual verifica seu limite de acesso por entrega. O ranking ordena pelo valor exato e usa ID para igualdade; a tolerância de 0,001s identifica empates, sem comparar valores aproximados dentro do comparador de ordenação.

## Desfecho e Validação Real

**Comportamento observado pela IA no navegador:** no Chrome, em `http://localhost:5173/laboratorio`, foram executadas as três receitas individuais já selecionadas sobre o cenário ativo, com 65 entregas e 83 pacotes. Todas concluíram, e NN e 2-opt empataram no tempo total; as duas linhas exibiram “Empate #1”, enquanto a receita de ordem original ficou em terceiro. O card agrupado informou ausência de candidato, sem inventar vencedor. A classificação da receita canônica de ordem original permaneceu individual: ela executa um algoritmo, diferentemente do artefato humano importado que será separado na BG-028.

Foi exercitado o botão “Ranking experimental”, confirmado seu estado aria-pressed, conferidos os badges e restaurado “Ranking operacional”. Uma nova execução do Worker, após a normalização final do perfil, concluiu com os mesmos três resultados e coorte identificada. O smoke confirma execução e estados da tabela; não equivale à validação humana nem prova isolamento completo das importações. Referência parcial, legado, coortes distintas, limites, exportação e reavaliação foram cobertos por regressões automatizadas; não foram todos exercitados manualmente na tela.

**Evidência e gates:** o primeiro gate de testes registrou vermelho: o código escolheu A pelo score quando deveria escolher B pelo tempo completo, e criou vencedor para coortes incompatíveis (`docs-mentor/.evidencias/logs/TASK-RF-073-testes-1790614097350.log`). A regressão visual de empate também falhou antes do badge explícito. A suíte focal final passou: 5 arquivos, 51 testes. A bateria final `node mentor.mjs task gates TASK-RF-073` aprovou tipos, lint, testes e build; 138 arquivos e 1.458 testes na suíte completa. Os seis critérios receberam evidência pelo CLI.

- Tipos: `docs-mentor/.evidencias/logs/TASK-RF-073-tipos-1790615610005.log`.
- Lint: `docs-mentor/.evidencias/logs/TASK-RF-073-lint-1790615641322.log`.
- Testes: `docs-mentor/.evidencias/logs/TASK-RF-073-testes-1790615864482.log`.
- Build: `docs-mentor/.evidencias/logs/TASK-RF-073-build-1790615898746.log`.

**Armadilhas e limites:** o CLI informou cache de gates desabilitado por fingerprint indisponível; os comandos efetivamente rodaram e seus logs foram preservados. Node emitiu avisos de localStorage de ambiente de testes, e o build manteve o aviso de chunks acima de 500kB; ambos sem falha dos comandos. Após a captura inline inicial, duas tentativas de salvar screenshot deram timeout de CDP; não há arquivo de imagem persistido a citar. Históricos sem papel/protocolo não ganham metadados fabricados: continuam legíveis, com diagnóstico e sem campeão operacional. Comparação entre runs permanece fora do contrato porque o fingerprint atual do grafo não prova todos os pesos/arestas.

**Achado fora do escopo:** `browser/components/LaboratoryMap.tsx` concatena `stop.notes` diretamente em HTML passado a bindTooltip/bindPopup. Essa fronteira não aplica o escape afirmado genericamente no contexto. Registrado no JSON da RF-073, com destino TASK-BG-028, e nos riscos daquela tarefa para revisão de seu Portão 1; não foi corrigido nesta implementação. A suspeita de contaminação pelo JSON continua sem reprodução nesta fatia; sua prova pertence à BG-028. Não foram identificados novos casos das demais classes da lista fechada de achados nos arquivos alterados.

**O que está pronto para o operador testar:** executar receitas e conferir modalidade/coorte, menor tempo total, empate e exclusões; alternar ranking operacional/experimental; copiar o log/dossiê e conferir os mesmos representantes e empates; abrir histórico antigo e verificar o aviso de comparabilidade. Para testar mudança de pesos sem confundir busca e avaliação, usar reavaliação da solução existente; uma nova execução pode mudar rotas porque muda o objetivo da busca. Testar JSON automático, estatísticas antes do cálculo e pontos brutos sem números somente após BG-028.

Conclusão da execução: critérios e gates automáticos atendidos; smoke da IA realizado, validação do mantenedor ainda não registrada. RF-073 permanece em execução e aguarda o Portão 2 para fechamento e commit. Nenhum commit ou push foi realizado nesta execução.

## Autorização de entrega

O mantenedor autorizou explicitamente: 'autorizado commitar e push de tudo feito até agora'. A autorização abrange fechamento da RF-073, commit das alterações realizadas e push dos commits locais pendentes. Os romaneios pessoais não rastreados permanecem fora da entrega, pois são entradas locais do operador, não alterações produzidas pela tarefa. O smoke da IA não é registrado como validação humana.

O primeiro fechamento foi recusado porque o classificador incluiu o nome do documento h2b-estudos-persistidos.md como risco de persistência, embora ele seja apenas planejamento de uma tarefa futura. A RF-073 não altera armazenamento de dados pessoais. A validação humana é dispensada conforme a orientação de protótipo do AGENTS.md e a autorização explícita de entrega, apoiada nos gates e no smoke da IA, mantendo sugestões de conferência pelo operador. O meio de validação foi normalizado para o campo tipo aceito pelo CLI, preservando o roteiro e a ressalva de usabilidade.


Exclusao explicita de entradas locais no fechamento: 45 artefato(s) local(is) nao rastreado(s) fora da tarefa e do commit: Romaneios pessoais do operador já existentes antes da RF-073; entradas locais de laboratório fora do escopo de código e documentação, não destinadas à publicação.
