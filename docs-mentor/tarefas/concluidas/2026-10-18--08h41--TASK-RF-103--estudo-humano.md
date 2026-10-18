# TASK-RF-103 · Registrar e persistir tempos observados por trecho no Laboratório

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-18--calibracao-de-tempos-referencia-no-laboratorio
<!-- mentor:plano:inicio sha256="1a6292131249df69d7f33990afddf04b87a92108a9091db133a41887e1f607c7" -->

# Fatia B — Registro local de tempos observados por percurso

## Decisão de planejamento

Acrescentar um registro manual de tempos observados ao cenário do Laboratório e acessá-lo na inspeção do trecho veicular. A duração é medida fora do aplicativo e digitada depois do percurso. O Lab guarda a observação separada do tempo calculado, junto à geometria dirigida da rota e à procedência mínima necessária para interpretar a amostra.

O primeiro uso pode descrever “Honda CG 160; piloto 70 kg” no perfil do veículo. O texto é anotação do operador, não medição do peso total nem prova de que parâmetros teóricos da moto representem as condições reais.

## Problema canônico e evidência

Problema canônico: registro de observações empíricas para validar um modelo de tempo de viagem. A duração do provedor, inclusive A* temporal ou Valhalla, continua sendo estimativa; precisa ser comparada com amostra independente do mesmo percurso.

A inspeção encontrou:

- RouteLeg já contém origem, destino, coordenadas ordenadas da geometria do veículo, distância, duração prevista, status e evidência do provedor.
- LegInspector é o cartão existente de inspeção de trecho; LaboratoryPage o instancia com a perna selecionada.
- Scenario aceita extensões opcionais; storage.ts grava o cenário inteiro no store local e não exige alteração de esquema para campos opcionais.
- Pacotes v1/v2 já incluem o cenário no payload e no checksum. O importador valida estruturalmente as entregas e devolve o objeto de cenário; scenarioImport.ts preserva os campos ao acrescentar importOrigin.
- computeScenarioFingerprint considera entregas e paradas, não campos opcionais de procedência. A fatia fixará em teste que observações não alteram o fingerprint dos insumos do solver.
- Exportação corrente usa o cenário atual; exportação histórica usa o snapshot da execução. Uma observação nova não deve reescrever o histórico.

## Modelo proposto

Adicionar a Scenario a propriedade opcional versionada observedTravelPaths. Cada grupo representa um caminho dirigido e guarda:

- fromDeliveryId e toDeliveryId da perna, preservando null quando aplicável;
- coordenadas ordenadas da geometria veicular usada na inspeção;
- fingerprint observed-path-v1, determinístico e direcional, calculado sobre coordenadas arredondadas a seis casas decimais;
- uma lista de registros independentes para o mesmo fingerprint.

Cada registro contém measurementId, durationSeconds positivo e finito, observedAt em ISO 8601, confirmação explícita de que a pessoa seguiu o caminho exibido, descrição livre opcional do veículo/perfil e nota livre opcional sobre condições. A descrição permite registrar, por exemplo, modelo da moto e piloto; não deriva aceleração ou frenagem. O horário usa o relógio do aparelho no momento do salvamento e não se declara sincronizado.

A mesma origem/destino com geometria diferente, ou geometria reversa, deve formar outro grupo. Não fazer map matching, inferência de caminho ou associação probabilística. A confirmação é declaração do operador, não prova automática do trajeto real.

## Persistência e compatibilidade

Persistir a propriedade no próprio cenário por saveScenario/getScenario e pelo fluxo local existente. O formato é opcional: cenário legado sem o campo continua válido; cenário novo carrega a lista. Não acrescentar object store, migração IndexedDB nem versão de pacote.

Se observedTravelPaths estiver presente num pacote, validar a forma, finitude das coordenadas, identidade do fingerprint, duração positiva, data, confirmação e coerência de origem/destino. Pacotes v1 e v2 válidos continuam importáveis. A exportação corrente inclui a propriedade no cenário e o checksum existente cobre o campo sem regra paralela.

O snapshot de execução histórica permanece imutável: exportá-lo como foi salvo. Se o registro de tempo foi feito antes da execução, a amostra consta daquele snapshot; registros feitos depois ficam no cenário corrente e em exportações correntes/futuras, sem serem anexados retroativamente a execuções antigas.

## Interface e fluxo

No LegInspector expandido de uma perna veicular elegível, mostrar uma área “Tempo observado” separada de “Tempo estimado”. A ação abre um formulário local com duração em segundos, descrição de veículo/perfil opcional, nota de condições opcional e caixa de confirmação de caminho seguido. Exibir registros já salvos para a mesma geometria e permitir apagar um registro incorreto.

Só permitir registrar quando status === "connected", evidence.isNetworkProven === true, houver pelo menos duas coordenadas geográficas finitas e a geometria produzir fingerprint válido. Não mostrar formulário em trecho a pé ou trecho estimado/desconectado. Guardar sem arredondar a duração internamente; formatar para exibição.

Ao salvar/excluir, atualizar o cenário ativo e chamar saveScenario; não executar solver de novo, alterar duração prevista, custos, scores, ranking, resultado de tentativa ou fingerprint de cenário. Continuar mostrando estimativa e medição como valores distintos. Não criar cronômetro de bordo: o dado de campo vem de cronômetro externo e é transcrito pelo operador.

## Alternativas e mérito técnico

1. Guardar metadados opcionais em Scenario (recomendado). Reusa persistência genérica e pacotes v1/v2 com checksum; não requer store/migração/versão nova. A associação é explícita por geometria dirigida e não participa do fingerprint operacional. A desvantagem é o cenário corrente ganhar metadados; snapshots imutáveis por execução evitam alterar resultados antigos.
2. Criar store IndexedDB separado e pacote v3. Isola observações, mas requer chave estável entre cenário, caminho e pacote, migração/exportação adicional e tratamento de cenários clonados. Custo estimado: 1–2 semanas de implementação e validação, sem benefício comprovado para o volume inicial local.
3. Importar uma trilha GPS externa, por exemplo gravação GPX do OsmAnd. OsmAnd registra trilhas GPX localmente; seu código é GPLv3 e algumas artes têm licença distinta. Isso pode evitar construir um gravador GPS e economizar aproximadamente uma semana nessa capacidade, mas ainda exigiria importar/validar GPX e associar a trilha à perna por matching espacial e temporal. Não faz parte do primeiro registro manual. Fontes oficiais: [README do OsmAnd](https://github.com/osmandapp/Osmand) e [licença do OsmAnd](https://github.com/osmandapp/Osmand/blob/master/LICENSE).
4. Conectar uma plataforma como Strava. A API oferece dados de atividades sob registro e autorização do atleta, termos próprios, obrigações de privacidade e possibilidade de mudança/descontinuação. Isso adicionaria autenticação e dependência externa, contrariando o fluxo local-first para uma medição que o operador pode transcrever. Fonte oficial: [Strava API Agreement](https://www.strava.com/legal/api).

Estimativas são ordem de grandeza de planejamento, não medição de produtividade. A alternativa manual evita dependências; importar GPX poderia economizar cerca de 1 semana de gravador, mas provavelmente acrescentaria 1–2 semanas de importação, alinhamento e validação. Nenhuma biblioteca adicional cobre o modelo de observação e a associação específica às pernas do Lab.

## Arquivos previstos

1. __utilidades-back-office__/routing-lab/core/types.ts — tipos opcionais de grupos de caminho e amostras observadas em Scenario.
2. __utilidades-back-office__/routing-lab/core/observedTravelTime.ts — canonicalização/fingerprint da geometria dirigida, validação e operações puras de inclusão/remoção, sem DOM.
3. __utilidades-back-office__/routing-lab/core/observedTravelTime.test.ts — direção, geometria, validação de duração/procedência e invariância do fingerprint do solver.
4. __utilidades-back-office__/routing-lab/browser/labels.ts — rótulos acessíveis de observado, duração, perfil, condições e confirmação.
5. __utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx — formulário, lista e distinção visual entre medido e estimado.
6. __utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx — elegibilidade, campos obrigatórios, validação, distinção e remoção.
7. __utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx — fornecer observações da perna atual e persistir o cenário sem recalcular a tentativa.
8. __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx — salvar sem afetar a tentativa e conferir exportação corrente versus snapshot histórico.
9. __utilidades-back-office__/routing-lab/browser/storage.test.ts — round-trip local do cenário com observações no store existente.
10. __utilidades-back-office__/routing-lab/browser/storage.ts — preservar as observações atuais ao salvar uma execução cujo manifesto contém um snapshot mais antigo do cenário.
11. __utilidades-back-office__/routing-lab/browser/importExport.ts — validar os metadados opcionais na fronteira de importação.
12. __utilidades-back-office__/routing-lab/browser/importExport.test.ts — retrocompatibilidade v1/v2, round-trip/checksum e rejeição de metadados malformados.

O escopo continua restrito a __utilidades-back-office__/routing-lab/**. browser/storage.ts é alterado somente para que saveLabRun preserve observedTravelPaths já guardados no cenário ao persistir uma execução com snapshot antigo, na mesma transação IndexedDB da rodada. Ao reabrir uma execução histórica, LaboratoryPage sobrepõe as amostras atuais apenas na cópia de apresentação; o manifesto e a exportação histórica permanecem com o snapshot original. Não há alteração em src/, provedores/solvers, ranking, dependências, rede, versão ou stores do IndexedDB. scenarioImport.ts continua preservando propriedades de cenários importados.

## Critérios de aceite e validação previstos

1. Só registra em perna veicular conectada com evidência de caminho de rede, geometria finita válida e confirmação explícita de percurso seguido. Teste: browser/components/LegInspector.test.tsx > permite registrar somente caminho veicular conectado e confirmado.
2. Duração vazia, não numérica, não finita ou menor/igual a zero é recusada; perfil e nota são opcionais. Teste: core/observedTravelTime.test.ts > valida duração positiva e metadados opcionais.
3. Amostras da mesma geometria dirigida ficam juntas; geometria distinta ou invertida não é confundida por compartilhar extremos. Teste: core/observedTravelTime.test.ts > agrupa somente a mesma geometria dirigida.
4. A interface separa tempo observado e tempo estimado; gravar ou excluir não muda vehicleDurationSeconds, fingerprint do solver, tentativa, custo ou ranking. Testes: LegInspector.test.tsx > diferencia tempo observado de tempo estimado; LaboratoryPage.test.tsx > salva observação sem invalidar ou reexecutar a tentativa; observedTravelTime.test.ts > mantém fingerprint do cenário ao alterar observações.
5. A observação persiste ao salvar e reler o cenário no IndexedDB existente; salvar atomicamente uma execução posterior e o cenário não apaga amostras, e reabrir um histórico apresenta as atuais sem alterar seu snapshot/exportação. Sem alterar versão/store. Testes: browser/storage.test.ts > persiste e recupera amostras observadas no cenário e browser/storage.test.ts > preserva tempos observados ao salvar uma rodada posterior do mesmo cenário; browser/LaboratoryPage.test.tsx > salva observação sem invalidar ou reexecutar a tentativa e mantém exportações corrente e histórica separadas.
6. Cenários legados sem observedTravelPaths continuam válidos; pacotes v1/v2 preservam observações e checksum; a importação rejeita estrutura malformada mesmo com checksum recalculado. Teste: browser/importExport.test.ts > mantém compatibilidade de pacotes antigos e valida tempos observados.
7. Exportação corrente inclui observações presentes no cenário corrente; exportação histórica conserva somente o snapshot salvo para aquela execução. Teste: browser/LaboratoryPage.test.tsx > exporta observações atuais e preserva snapshot histórico.
8. Validação manual no navegador: registrar amostra numa perna conectada, recarregar o Lab, reabrir o trecho e confirmar persistência/separação de rótulos; tentar perna desconectada e valor inválido.

Comando focal após autorização: npm test -- __utilidades-back-office__/routing-lab/core/observedTravelTime.test.ts __utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx __utilidades-back-office__/routing-lab/browser/storage.test.ts __utilidades-back-office__/routing-lab/browser/importExport.test.ts. Depois executar tipos, lint, build e gates indicados pela política do Lab. Nenhum gate roda durante planejamento.

## Decisões aplicáveis, reuso e risco

- .mentor/processos/laboratorio.md: manter código/dado no módulo __utilidades-back-office__/routing-lab/**; não alterar o produto.
- docs-mentor/arquitetura/ADR/ADR-013.md: testes não acessam rede real; usar geometrias e amostras locais determinísticas.
- docs-mentor/padroes-de-stack/idb.md: usar banco/store local; propor migração só se o formato exigir, o que o campo opcional não exige.
- .mentor/skills/data-modeling/SKILL.md: campo opcional, procedência, identidade explícita, compatibilidade e ausência no fingerprint operacional.
- .mentor/skills/ui-design/SKILL.md: formulário acessível e distinção visual entre observado e previsto no cartão existente.
- .mentor/skills/test-design/SKILL.md: testar geometria dirigida, retrocompatibilidade e isolamento da estimativa.
- Reuso: RouteLeg, Scenario, LegInspector, saveScenario/getScenario, exportExperimentPackage/importExperimentPackage, canonicalJsonStringify, sha256, computeScenarioFingerprint e fluxo do cartão na LaboratoryPage.
- Novo módulo core/observedTravelTime.ts encapsula regra pura para reutilização na UI e validação de importação; novos tipos ficam em core/types.ts.
- Riscos: confirmação humana não prova rota percorrida; arredondar coordenadas a seis casas pode unificar diferenças abaixo de aproximadamente 0,1 m; dado local pode ser apagado; entrada manual pode conter erro. Mitigar com confirmação, geometria preservada, listagem apagável e sem alegar prova de GPS/backup.
- Fora: cronômetro in-app, GPS, importação GPX, trânsito ao vivo, animação, simulação física, calibração automática, alteração de estimativa/solver/ranking, síntese estatística e relatório comparativo (C).

## Discordância técnica e custo de oportunidade

Manter a medição no cenário aproveita o caminho local e os pacotes atuais. Eu consideraria store separado se as amostras crescessem independentemente ou precisassem ser consultadas em muitas versões de cenário. Não há necessidade comprovada agora. OsmAnd cobre captura GPS mas não associação verificável à geometria dirigida do Lab; Strava adiciona dependência e obrigações externas. Resta construir o contrato de registro, validação e UI; comparador estatístico fica para C.

## Avaliação

- Planejamento: carga M; complexidade moderada; dimensão dominante incerteza; perfil geral; effort médio.
- Execução: carga G (11 arquivos); complexidade alta; dimensão dominante acoplamento entre modelo do cenário, UI, persistência e pacotes; perfil avançado; effort alto.
- Habilidades: planejamento usa .mentor/skills/planejamento; execução usa .mentor/skills/data-modeling, .mentor/skills/ui-design e .mentor/skills/test-design. Padrão IndexedDB e processo Lab completam a cobertura. Sem nova habilidade ou dependência.

## Ajuste de escopo após o relato de persistência

Durante o uso, observações registradas desapareceram da tela ao alternar para outra rodada e voltar. A investigação apontou dois caminhos: a abertura do histórico usava somente o cenário embutido no snapshot e o salvamento de uma execução posterior podia regravar no store o cenário antigo do manifesto. O escopo foi ampliado para `browser/storage.ts` e para testes de regressão; não muda esquema nem versão do banco. O usuário confirmou que, depois da correção, a observação continua disponível ao retornar ao histórico. O snapshot/exportação da execução continua original.

## Portão 1

Esta seção especifica a próxima implementação, não a inicia. TASK-RF-103 permanece em reserva. Após aprovação explícita, vinculá-la ao plano registrado, puxá-la para o ciclo e iniciar execução com baseline atualizado. C será refinada depois que B produzir o contrato real de observação.

<!-- mentor:plano:fim -->

## Evidências de execução antes do Gate 2

- Implementada a fatia B: registro manual de duração observada por geometria veicular dirigida, separado da estimativa e do fingerprint operacional do solver. As amostras ficam no cenário local e são incluídas nas exportações correntes, sem reescrever snapshots históricos.
- Regressão de persistência corrigida: ao reabrir histórico, a tela combina o snapshot da execução com as amostras do cenário corrente apenas na cópia de apresentação. `saveLabRun` preserva as amostras e grava a rodada/cenário na mesma transação IndexedDB, evitando perder dados ao salvar uma rodada posterior.
- Testes focais: 5 arquivos, 97 testes aprovados. Após o ajuste atômico, suíte completa: 187 arquivos, 2.268 testes aprovados com `ROUTING_LAB_PYTHON=/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/.venv-ortools/bin/python` (ambiente local com OR-Tools 9.15.6755 e PyOsmium). Gates `tipos`, `lint` e `build` também aprovados na árvore atual. Logs: `TASK-RF-103-testes-1792323673657.log`, `TASK-RF-103-tipos-1792323281027.log`, `TASK-RF-103-lint-1792323312669.log` e `TASK-RF-103-build-1792323696509.log`.
- Revisão de task atualizada após a mudança atômica: 12 arquivos, nenhum achado bloqueante e uma recomendação RNF-21 para instrumentar salvar/excluir quando a TASK-RNF-001 migrar o Laboratório ao logger central.
- Validação manual confirmada pelo usuário: após registrar uma amostra, alternou para outra rodada e retornou ao histórico; a observação continuava disponível. A validação anterior com pontos sintéticos não conseguiu carregar a malha OSM, portanto não demonstra que o trajeto físico foi percorrido nem testa todos os estados de conectividade/entrada.
- `node mentor.mjs plano status PLAN-2026-10-18--calibracao-de-temp`: plano vigente/íntegro. `node mentor.mjs verificar`: aprovado após sincronização dos registros.

## Desfecho e Validação Real

A fatia registra tempos informados pelo operador em separado da estimativa do solver. As amostras ficam no cenário atual, agrupadas pela geometria dirigida. Ao carregar um histórico, a tela combina as amostras atuais com uma cópia de apresentação do cenário; manifesto e exportação histórica continuam usando o snapshot original. Ao salvar uma execução posterior, `saveLabRun` preserva as amostras do cenário e grava rodada e cenário numa transação IndexedDB única.

A regressão que motivou a extensão ocorreu quando o usuário abriu outra rodada e voltou: a amostra registrada havia sumido. O snapshot do histórico continha uma versão anterior do cenário e o salvamento da rodada podia regravá-la sobre o cenário atual. A correção cobre a leitura do histórico e a escrita posterior; o usuário confirmou que o tempo voltou a permanecer visível ao retornar. A suíte passou com 187 arquivos e 2.268 testes, além de tipos, lint e build. `mentor verificar` e o status de integridade do plano foram aprovados.

Uma validação manual anterior com pontos sintéticos não conseguiu carregar a malha OSM. Por isso, a confirmação humana registrada cobre a persistência ao alternar de rodada e retornar; não é prova de que o piloto percorreu a geometria. A medição continua sendo auto declarada, sem GPS. O dado vive no IndexedDB local e pode ser apagado pelo navegador. Não foram implementados captura GPS/GPX, simulador físico, comparação estatística da fatia C nem substituição do tempo calculado do solver; essas frentes continuam fora desta fatia. A recomendação de logging central fica encaminhada à TASK-RNF-001.

```json mentor:memoria
{
  "resultado": "Tempo observado por geometria dirigida fica persistido no cenário e visível ao retornar ao histórico, sem alterar snapshots e exportações históricas.",
  "aprendizados": [
    "O histórico carrega snapshots antigos, e salvar uma nova rodada pode regravar esse cenário antigo no store; preservar apenas a amostra ao registrá-la não bastava.",
    "A gravação do manifesto e do cenário precisa ocorrer na mesma transação IndexedDB para evitar atualização parcial e reduzir risco de perder amostras em gravações concorrentes.",
    "A malha OSM não carregou na tentativa manual anterior; a confirmação feita pelo usuário verificou o retorno ao histórico, não a validação física do caminho."
  ],
  "limites_conhecidos": [
    "As amostras são entrada manual local, sem comprovação de GPS, sincronização ou backup automático.",
    "Snapshots e exportações históricas permanecem imutáveis; a tela do histórico apresenta por cima as observações atuais do cenário.",
    "A medição não altera a previsão, o ranking ou o solver; comparação estatística é uma fatia futura."
  ]
}
```
