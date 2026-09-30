# TASK-BG-028 · Importações, referência visual e entradas independentes

## Pedido e resultado esperado

O mantenedor pediu separar roteiro configurado JSON, romaneio bruto e receitas. O JSON deve abrir seu roteiro humano automaticamente, com grupos, informações estatísticas e dossiê disponíveis sem executar receitas. O romaneio bruto deve abrir somente pontos sem numeração, em Comercial, Residencial ou Indefinido. A referência serve à comparação visual pelo humano e não fornece ordem, grupos, extremos ou parâmetros à otimização.

Planejamento solicitado após a conclusão de TASK-RF-073. Portão 1 ainda pendente. Este documento não autoriza implementação, fechamento, commit ou push da BG-028. Os arquivos do corpus foram publicados separadamente por autorização explícita no commit `62623da`; a integração anterior de RF-073 passou no GitHub Actions.

## Paridade com o app normal e reutilização obrigatória

A orientação mais recente do mantenedor esclarece que a entrega é paridade com comportamentos existentes: bruto corresponde ao estado após Criar roteiro; JSON corresponde à abertura do roteiro salvo. As peculiaridades adicionais são as receitas e a comparação do laboratório. Não criar um fluxo novo de construção manual.

| Entrada | Comportamento existente a reproduzir no laboratório |
|---|---|
| Romaneio bruto | Estado de Criar roteiro: endereços individuais livres, sem grupos de paradas, ordem de visita ou numeração; nenhuma configuração de roteiro herdada do agrupamento original da planilha. |
| JSON configurado | Abertura do roteiro salvo: mostrar imediatamente paradas, membros, sequência, âncoras, início e configuração preservados. No laboratório, esse roteiro é a referência visual humana. |

O agrupamento original do romaneio pertence aos dados de origem. O laboratório começa na visão equivalente a Criar roteiro, sem usar esses grupos como roteiro configurado e sem promover o bruto a referência humana. “Zero configurações” significa nenhum roteiro construído/configurado: sem paradas, início/fim herdados, seleção ou resultado anterior. Não significa zerar velocidades, tempos de atendimento ou defaults das receitas, nem remover os controles próprios do laboratório.

Reutilizar os contratos e utilitários puros existentes por adaptação:

- `src/utils/routing/builder.ts`: `createInitialBuilderState` já produz início null, stops vazio e draft null; HYDRATE documenta a abertura do roteiro salvo. Essas regras são o oráculo de comportamento, sem duplicar a máquina de construção no laboratório.
- `src/utils/markers/roteiroModels.ts`: `computeRoteiroMarkerModels` já produz pontos livres sem número e marcadores das paradas configuradas; `pointDominantType` preserva três categorias. Reutilizar modelos/cores aplicáveis, preservando inspeção e camadas extras do laboratório.
- `src/services/routeExport.ts`: reutilizar `parseAndValidateRouteJson` e `extractAllRowsFromPayload` quando cabíveis. `importRoutePayload` é referência de comportamento, mas grava nos bancos do app normal; não chamá-lo no laboratório nem sobrescrever dados do produto.
- `src/utils/routing/estimates.ts`: reutilizar `plannedRouteTotals`, sem outro motor de resumo. Preservar o perfil do roteiro importado e identificar a fonte da estimativa.

Conservar também campos configurados hoje perdidos na conversão simplificada: sentido pedestre `reversed`, raio, estado da âncora e endereços ignorados. O snapshot canônico do roteiro válido é a base da apresentação, sem reagrupamento, alteração automática de âncoras ou nova otimização. Dados inválidos/incompletos recebem diagnóstico, sem alegar reprodução exata do que falta.

Os módulos do app normal são reutilizados/consultados, sem alteração prevista. A divisão A/B é sequência técnica de entrega, não um fluxo novo imposto ao usuário. Preservar início/grupos/configuração na referência visível é independente de não herdá-los automaticamente nas receitas.

## Diagnóstico baseado no código

1. `browser/scenarioImport.ts` percorre `payload.route.stops` para construir `rawDeliveries`; `createIndividualScenario` usa essa ordem como `importedOrder`. O algoritmo `algorithms/importedOrder.ts` executa diretamente essa sequência. Assim, o JSON pode fornecer ordem humana a uma receita real.
2. O mesmo adaptador grava `labStops` tanto em `referenceRoute.stops` quanto em `scenario.stops`. Em `core/runner.ts`, o modo agrupado usa `scenario.stops` antes de chamar o agrupador. Há reutilização demonstrável dos grupos humanos; ainda não foi medida a causa integral da diferença observada pelo usuário.
3. O adaptador escolhe automaticamente o início exportado, ou a primeira âncora, como extremo do cenário executável. Uma importação bruta começa com extremos livres. Essa diferença também afeta resultados.
4. `LaboratoryPage.tsx` envia o cenário inteiro ao Worker. `displayedAttempts` contém somente resultados do runner/manifesto, por isso a visualização completa e os indicadores aparecem após execução.
5. `RecipeCatalog` recebe receitas do registro e receitas customizadas; o adaptador não cria literalmente uma receita por arquivo. O catálogo contém algoritmos canônicos chamados Ordem Original de Importação. Não confundir esses algoritmos com o artefato humano nem removê-los indiscriminadamente.
6. `LaboratoryMap.tsx` usa classificação booleana: comercial ou, por exclusão, residencial. Os pinos exibem números mesmo antes de existir rota. Notas e identificadores são interpolados em HTML de tooltip/popup sem escape em diferentes ramos.
7. `Scenario`/`ExportedRouteReference` já separam parte do domínio. `plannedRouteTotals` do app normal calcula indicadores de um roteiro salvo sem otimizá-lo, com estimativa geodésica imediata e refinamento viário quando há grafos. O schema de exportação não garante todos os tempos e distâncias já calculados.

Nome canônico: contaminação da avaliação por sua referência (evaluation leakage), combinada com separação entre modelo de execução e modelo de apresentação. A referência visual deve ficar fora da entrada dos algoritmos, mesmo quando sua tela é selecionada.

## Divisão necessária e sequência proposta

O levantamento envolve aproximadamente 19 arquivos de produto/testes. Executar tudo como uma única fatia seria XG; o processo exige divisão. Proponho manter BG-028 como coordenadora da entrega completa e criar duas filhas pelo CLI somente após aprovação deste plano. Não atribuir IDs manualmente.

- **Fatia A — Isolar origem e entrada dos cálculos:** 9 arquivos, esforço humano M / IA G. Contrato de origem, universo bruto independente, barreira do runner, preservação de pacotes de experimento e regressões de invariância.
- **Fatia B — Apresentar referência e pontos brutos:** depende de A; 10 arquivos, esforço humano M / IA G. Referência automática, estatísticas/dossiê sem receitas, três categorias, pinos sem números no bruto e escape de HTML.

Cada filha terá plano integral, critérios, gates, desfecho e portões próprios. BG-028 só poderá ser considerada resolvida após as duas entregas. Aprovar a divisão não autoriza os futuros fechamentos ou publicações. Rastreabilidade corretiva: origem RF-64 e épico TASK-RF-059; o fechamento não deve declarar o épico inteiro concluído.

## Contrato de importação e execução

Adicionar metadado opcional e explícito de origem em `Scenario`, com variantes `raw-manifest`, `configured-route`, `lab-experiment` e `synthetic`. Ausência do metadado significa legado, não autorização para deduzir origem por nome de arquivo ou título. `referenceRoute` continua sendo o domínio humano; campos aditivos preservam abertura dos históricos.

Para JSON configurado:

- Construir universo e ordem original a partir de `payload.rows`, pelo adaptador bruto já usado nas planilhas, quando disponível. Reconciliar os IDs de pontos/pacotes com o payload para que os grupos humanos apontem às mesmas entregas; não deduzir identidade apenas por ordem de parada.
- Sem linhas originais, usar `payload.points` na sua ordem original como fallback independente de `route.stops`, preservando pacotes e coordenadas. Identificar a origem dessa ordem; não alegar equivalência comprovada com a planilha se o arquivo não contém a informação necessária.
- Preservar sequência, âncoras, membros, início e configuração do roteiro humano somente no bloco de referência. Não copiar grupos para `scenario.stops` nem importar o início como extremo ativo. Extremos executáveis livres por padrão, como no bruto; o usuário continua podendo configurá-los conscientemente nos controles comuns.
- Pontos fora dos grupos permanecem no universo. Referência parcial, vazia, IDs desconhecidos e repetição de membros devem ter diagnóstico, sem inventar cobertura completa ou corrigir silenciosamente o arquivo. Não fabricar entregas nas coordenadas da âncora quando falta um ponto real.
- Guardar somente o snapshot necessário à visualização/estimativa do roteiro configurado, incluindo sua configuração de tempos e velocidades, de forma serializável. Não duplicar todas as linhas da planilha no modelo de apresentação.

Para bruto: preservar utilitários de parsing e normalização do app, pacotes e ordem original dos dados, mas apresentar o estado de Criar roteiro, com endereços individuais sem grupos/numeração e sem configuração de roteiro herdada. Manter extremos neutros. Não criar `referenceRoute`, nem uma tentativa que represente o arquivo importado.

Para pacote de experimento: validar checksum antes de qualquer normalização. Manter cenário, resultados e configurações executadas como estudo transportável. `scenario.stops` legítimo de experimento e `request.stops` explícito continuam aceitos como partição fixa; isso deve estar rotulado como configuração executável, sem virar referência humana por acidente.

Criar projeção pura do cenário executável em `core/scenario.ts`: exclui referência e metadados exclusivamente visuais, mantém universo bruto e configurações explicitamente operacionais. Usá-la no runner para proteger Worker e CLI, inclusive com chamadas diretas que não passaram pela tela. A fatia B deve enviar essa mesma projeção ao Worker; não basta uma flag visual que o algoritmo ainda possa consultar.

Legados com `referenceRoute` e `scenario.stops`: tratar a cópia da referência como apresentação; não reutilizá-la automaticamente no agrupamento. Pacote/partição explicitamente operacional permanece permitido. Em caso ambíguo, pedir configuração explícita para usar grupos fixos e emitir diagnóstico; preservar o dado original no histórico. Não migrar ou sobrescrever todo o armazenamento.

## Comportamento da apresentação

Ao selecionar/importar JSON configurado, limpar resultados e seleção da rodada anterior e mostrar a referência. Ela permanece disponível como item separado de visualização/comparação após os candidatos concluírem. Selecionar ou ocultar a referência não muda configuração, seleção de receitas ou manifesto do runner. Não inserir a referência em `manifest.attempts`, recipesConfigured, persistRun ou vencedores.

Usar um modelo de apresentação próprio para a referência, separado de `LabRunAttempt` executável. `ComparisonTable` recebe referência por propriedade própria e mostra seção independente, sempre visível mesmo sem candidatos, sem score, rank, troféu ou baseline numérico automático. Cards de candidatos continuam baseados na régua RF-073. Cards da referência identificam cobertura e proveniência. Não fabricar protocolo comum nem porcentagens de ganho entre perfis diferentes.

Antes de executar receitas, exibir contagens exatas de grupos, endereços planejados/não planejados e pacotes. Reutilizar `plannedRouteTotals` com a configuração exportada para distâncias e tempos estimados imediatamente. Identificar explicitamente estimativa geodésica; se houver refinamento viário, identificar a fonte. Valor ausente/inválido deve aparecer indisponível, não zero. Mudança da fórmula experimental ou dos pressupostos dos candidatos não recalcula o perfil do roteiro humano. A estimativa da referência é avaliação do roteiro já salvo, sem agrupamento ou otimização; não chama runLab nem cria uma rodada.

O dossiê funciona também com `manifest: null`, contendo seção de referência, configuração original, cobertura e fonte dos indicadores. O relatório usa o mesmo modelo que alimenta os cards; não depende de rodar receitas. Após execução, mantém referências e resultados independentes. Não alterar o schema de exportação do app normal nesta tarefa.

Romaneio bruto, antes de haver candidato selecionado: somente pontos com cor de Comercial, Residencial e Indefinido, classificados pelo utilitário existente. Ausência de pista não vira residencial. Não mostrar números de sequência, polilinha de roteiro ou badges artificiais de início/fim. Definir início pelos controles continua disponível. Depois da execução, a rota candidata selecionada pode exibir a numeração normal; ao retornar à visão de pontos, os números desaparecem novamente. A numeração real do endereço no texto do tooltip permanece, pois é conteúdo do endereço, não sequência de visita.

Não oferecer recorte automático do universo pelo conjunto planejado da referência configurada. Os estudos antigos com recorte explícito continuam abrindo como cenários próprios e identificados; sua cobertura não deve ser aplicada silenciosamente ao cenário bruto ativo.

No catálogo, manter algoritmos reais de ordem original, NN, 2-opt e customizados. Esclarecer no contexto da tela que ordem original é uma receita aplicada aos dados brutos. Arquivo importado e roteiro humano não são opções executáveis. Não remover algoritmos para ocultar a confusão.

## Arquivos e responsabilidades

Todos os caminhos abaixo pertencem a `__utilidades-back-office__/routing-lab/`.

### Fatia A — 9 arquivos

1. `core/types.ts`: origem opcional, snapshot mínimo da referência e contratos serializáveis.
2. `core/scenario.ts`: projeção pura de entrada executável, tratamento de legado e ordem independente.
3. `core/scenario.test.ts`: referências removidas da execução, partição explícita preservada, universo/pacotes estáveis.
4. `browser/scenarioImport.ts`: JSON por linhas/pontos; grupos e extremos humanos exclusivamente na referência; bruto sem referência; pacote verificado antes da classificação.
5. `browser/scenarioImport.test.ts`: JSON completo/parcial/legado, planilha equivalente, fallback sem rows, IDs ausentes, classes/origem e pacotes.
6. `core/runner.ts`: entrada independente da apresentação, ausência de fallback para grupos humanos, partição operacional explícita e snapshots consistentes.
7. `core/runner.test.ts`: mutações da referência não alteram soluções individuais/agrupadas, métricas e objetivo; grupos calculados por receita; Worker/CLI compartilham barreira.
8. `browser/importExport.test.ts`: round-trip de campos opcionais, pacote v1/v2 e checksum preservados, estudo com partição fixa e legado legível.
9. `browser/storage.test.ts`: salvar/reabrir cenário com referência/origem sem nova versão do banco e sem transformar referência em resultado.

`importExport.ts`, `storage.ts`, `registry.ts` e `lab.worker.ts` são consumidores a inspecionar, sem modificação prevista. Se a implementação exigir alteração neles, revisar o plano/contagem antes de ampliar escopo.

### Fatia B — 10 arquivos

1. `browser/referencePresentation.ts` (novo): adaptar snapshot canônico e modelos/estimativas existentes do app à visão do laboratório, sem nova regra de importação/roteirização e sem executar receitas.
2. `browser/referencePresentation.test.ts` (novo): contagens, perfil original, fonte estimada, parcial/vazia, métricas ausentes e sem efeito no cenário executável.
3. `browser/LaboratoryPage.tsx`: referência automática, seleção independente, entrada projetada ao Worker, limpeza de resultados e escopo neutro; integrar dossiê sem manifesto.
4. `browser/LaboratoryPage.test.tsx`: importação/reabertura antes de cálculo, payload do Worker sem referência, alternância bruto/JSON/histórico, corrida de importação e cards sem receitas.
5. `browser/components/LaboratoryMap.tsx`: modo de referência/pontos/candidato explícito, grupos humanos, bruto sem números, três classes e escape em todos os sinks de texto importado do componente.
6. `browser/components/LaboratoryMap.test.tsx`: ausência de número e linha no bruto, classes incluindo Indefinido, seleção da referência e payload HTML exibido como texto.
7. `browser/components/ComparisonTable.tsx`: seção e cards próprios da referência sem tentativas/ranking artificiais, inclusive lista de candidatos vazia.
8. `browser/components/ComparisonTable.test.tsx`: referência automática independente de catálogo, candidatos classificados conforme RF-073 e métricas indisponíveis.
9. `core/exportReport.ts`: seção de referência sem run, proveniência e paridade com cards; resultados físicos mantidos independentes.
10. `core/exportReport.test.ts`: dossiê antes do cálculo, parcial, estimativa, perfis distintos e referência excluída de vencedores.

`RecipeCatalog.tsx` não requer mudança estrutural: o catálogo já recebe apenas receitas. A prova de integração na página deve garantir que o artefato humano nunca é adicionado à lista. Não criar um painel novo se a seção existente da comparação comportar a referência.

## Critérios e testes que podem refutar o plano

1. Mesmo universo bruto, seed, grafo, extremos e parâmetros; trocar ordem/grupos/âncoras/configuração/metadados da referência produz entradas operacionais iguais e resultados iguais para receitas individuais e agrupadas. Ignorar apenas runId/datas e demais campos administrativos ao comparar; não ignorar métricas, partições ou sequências.
2. JSON e planilha pareados passam pela mesma normalização de universo/pacotes e começam com extremos livres. Onde faltam linhas originais, o teste deve declarar a limitação, não atribuir toda diferença à referência.
3. Mostrar, ocultar ou selecionar referência não dispara cálculo, não modifica payload START_RUN e não muda vencedores. Alterar fórmula para reavaliar candidatos não altera indicadores do perfil humano.
4. JSON abre automaticamente o roteiro configurado como no app normal, preservando início, ordem, grupos, âncoras, sentido pedestre, raio e ignorados; mostra cards/dossiê sem executar receita. Referência parcial informa planejados e não planejados; vazio/erro não reutiliza dados da importação anterior.
5. Bruto abre no estado equivalente a Criar roteiro do app normal: pontos individuais livres, sem agrupamentos ou configurações de roteiro herdados, sem sequência visível e sem rota; Comercial, Residencial e Indefinido aparecem na legenda/tooltips e em testes de marcadores. Rota candidata recebe números somente quando exibida.
6. Catálogo e lista de executáveis não contêm artefatos importados. Algoritmo canônico de ordem original permanece disponível e opera na ordem bruta.
7. Referência não entra em manifesto, score, ranking, seleção de campeão ou partição implícita. Pacotes antigos/novos mantêm checksum e estudos com partição explicitamente executada.
8. Strings como `<img src=x onerror=...>`, aspas, `&` e tags em notas/IDs/nome da referência não geram elementos ou atributos ativos nos tooltips/popups; usar `escapeHtml` já existente para strings HTML ou DOM/textContent para texto simples.
9. A passagem A → B mantém os gates verdes; cada filha deve registrar vermelho nas regressões pertinentes antes da implementação e executar tipos, lint, suíte e build pelo CLI Mentor. Planejamento atual não declara novos testes aprovados.

Usar fixtures sintéticas pequenas como oráculo principal. Confirmar pares reais do corpus (por exemplo planilha e JSON em `romaneios/25-09-26/`) sem incluir endereços, tracking ou conteúdo completo em logs de CI. O corpus real é evidência de integração, não substitui a regressão determinística. Não usar screenshot como prova de isolamento de cálculo.

## Alternativas e mérito proporcional

Recomendação: metadado discriminado de origem, projeção pura de entrada e modelo de apresentação independente. TypeScript já suporta [uniões discriminadas](https://www.typescriptlang.org/docs/handbook/2/narrowing); usar o sistema de tipos existente, sem dependência/runtime novo. A defesa real inclui testes de invariância, pois tipagem sozinha não prova independência.

Alternativa: manter tudo em Scenario e remover apenas campos antes do postMessage. Menor alteração inicial, mas deixa CLI/chamadas diretas, grupos legados e ordem importada sujeitos ao vazamento; descartada como defesa única. Pode compor a solução recomendada na fronteira de transporte.

Alternativa externa: usar [Zod](https://github.com/colinhacks/zod/blob/main/LICENSE) ou [Ajv](https://github.com/ajv-validator/ajv/blob/master/LICENSE) para validação integral dos arquivos. Ambos são projetos consolidados (MIT), a considerar numa tarefa específica de validação de schemas. Resolveriam parte da integridade estrutural, mas não a separação entre referência e algoritmo; neste caso já existem parser, checksum e validadores. Introduzir framework e reescrever todos os formatos não traz economia demonstrável nesta correção; estimativa de planejamento: zero semanas economizadas na barreira operacional, sem benchmark. Não adotar novo solver, tracker de experimentos ou motor de estimativas.

O que faria diferente do plano inicial: não retirar receitas reais nem reproduzir o roteiro humano como candidato apenas para fazê-lo aparecer. O que preocupa: mudança de resultado em históricos contaminados, IDs do bruto/JSON e limites de geração de métricas; tratar com diagnóstico e fixtures pareadas. O que existe pronto: `createIndividualScenario`, parser bruto, RF-073, persistência E1, `plannedRouteTotals`, classificador de endereço e `escapeHtml` cobrem a maior parte da infraestrutura.

Foi pedida paridade dos fluxos existentes do app normal no laboratório, com três papéis independentes; proponho adaptar utilitários existentes e dividir as fronteiras de execução/apresentação em duas fatias porque o levantamento ultrapassou o limite de arquivos de uma fatia. Sem dependência nova, migração destrutiva, alteração do app normal, caderno de estudos RF-080, melhoria do Mentor ou novos algoritmos.

## Segurança, impacto e roteiro do operador

O achado de HTML importado na RF-073 passa a integrar explicitamente o escopo proposto da fatia B, restrito ao componente do mapa afetado. A recomendação de texto seguro é sustentada pela [OWASP sobre DOM XSS](https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html). Sanitizador genérico de HTML não é necessário para campos que deveriam ser texto.

Resultados agrupados podem mudar ao deixar de herdar os grupos humanos; isso é comportamento esperado e deve ser comunicado, sem prometer melhora de tempo. Não executar novamente nem sobrescrever históricos salvos automaticamente. Apresentação imediata usa estimativas identificadas e não depende de rede; refinamento não pode aplicar resultado de um arquivo anterior se o usuário importar outro durante a carga do grafo.

Depois de implementada B, sugestão prática: importar JSON, conferir roteiro/grupos/cards e baixar dossiê antes de calcular; executar duas receitas, alternar referência/candidatos e conferir seleção; importar o romaneio equivalente, conferir os três tipos sem números; fixar os mesmos extremos/parâmetros e comparar resultados; testar referência parcial, arquivo inválido e reabrir histórico. Conferir que importação nova remove referência e indicadores antigos. O smoke da IA é distinto da validação do operador e deve ser registrado com essa distinção.

## Situação do planejamento

Levantamento e proposta registrados; nenhuma alteração de produto executada na BG-028. A tarefa permanece aberta na reserva. Aprovação requerida no Portão 1: contrato de isolamento, divisão em A/B e inclusão do escape de HTML na fatia B. Após aprovação, criar as filhas pelo CLI e copiar integralmente seus respectivos planos para as narrativas antes de iniciar execução. A narrativa da coordenadora preserva este documento integralmente.

## Execução aprovada das fatias

O mantenedor respondeu “autorizado” ao plano de paridade com o app normal. O CLI criou TASK-BG-029 (isolamento operacional) e TASK-BG-030 (apresentação), com dependência da segunda na primeira. BG-029 está em execução; BG-030 permanece na reserva até o fechamento autorizado da primeira. O plano integral acima permanece preservado; as referências ao Portão 1 pendente descrevem o estágio original de planejamento. Fechamento, commit e push destas entregas não foram autorizados.

## Reconciliação das fatias concluídas em 29/09/26

Este é o registro histórico do plano original, preservado integralmente acima e no arquivo vinculado. As quatro entregas executadas são TASK-BG-029 (isolamento), TASK-BG-030 (apresentação inicial), TASK-BG-032 (avaliação da referência no motor do laboratório) e TASK-BG-033 (integração, navegação e ajustes validados pelo mantenedor). Todas estão concluídas; os JSONs das tarefas guardam critérios e gates. A BG-028 permanece como coordenadora XG fora do ciclo: o CLI `task fatiar` define que o épico não se executa como uma quinta entrega.

O plano original deixou de representar três decisões posteriores, aprovadas durante as filhas:

1. O JSON configurado com partida importa esse ponto como início padrão da bancada e o desenha imediatamente. O card 2 permite editá-lo; JSON sem partida mantém início livre. O romaneio bruto mantém início livre. Assim, a frase original de que **ambas** as importações começam com extremos livres foi substituída pelo comportamento validado na BG-033.
2. A referência humana é avaliada pelo mesmo motor físico das candidatas para oferecer navegação e indicadores comparáveis. Sua tentativa fica em campo próprio do manifesto, com score reavaliável quando muda a fórmula. Não entra no cenário executável, na partição implícita, nas receitas nem nos vencedores. Assim, a exclusão absoluta de manifesto e score do critério original foi substituída pela separação de papéis comprovada na BG-032 e integrada na BG-033.
3. As receitas de Ordem Original de Importação foram retiradas do catálogo e da seleção padrão do laboratório a pedido do mantenedor. O algoritmo permanece no código para histórico, CLI e variantes. Assim, a disponibilidade dessas receitas na interface, prevista inicialmente, foi substituída pela BG-033.

A normalização do universo bruto foi comprovada no par real JSON/XLSX com 65 pontos e 85 volumes na BG-029. BG-030 comprovou o bruto em três categorias, sem numeração, e o escape dos popups. BG-032 comprovou que adicionar/remover a referência não altera sequência, grupos, métricas, score ou vencedores das candidatas. BG-033 entregou mapa navegável, cards e dossiê da referência antes das receitas; o mantenedor confirmou a partida automática do JSON e os círculos/popup do bruto no teste manual. Tipos, lint, testes e build passaram nas quatro filhas; o último gate registrou 140 arquivos e 1.511 testes. Esta reconciliação não reabre código nem autoriza outro commit ou push.

À época desta reconciliação, o achado ainda aberto era TASK-BG-031: o app normal usava tempos globais ativos na estimativa, mas os JSONs já exportados não provavam esses valores. Isso limitava a reconstrução exata do perfil antigo e não invalidava o isolamento entre referência e receitas entregue nas quatro filhas. A BG-031 foi concluída e validada em 29/09/26; os novos JSONs exportam os tempos globais ativos. Arquivos antigos sem esses campos continuam sem prova dos valores usados na época. A BG-028 permanece aberta apenas como coordenadora, aguardando fechamento formal no rito do Mentor.

## Desfecho e Validação Real

A BG-028 fecha como coordenadora pelo `task finalizar` (ramo de coordenadora criado na TASK-CHORE-037 em 30/09/26), sem execução, gates, `commit_base` ou diff próprios. A evidência está nas quatro fatias diretas, todas concluídas pelo próprio `finalizar`: TASK-BG-029, TASK-BG-030, TASK-BG-032 e TASK-BG-033. Nenhuma fatia foi cancelada ou absorvida.

### O que cada fatia entregou

- **TASK-BG-029, isolamento operacional:** o universo de cálculo nasce das linhas originais e a referência humana vive em snapshot separado; a projeção executável apaga a referência e seus grupos implícitos. No par real JSON/XLSX de 25/09 (65 pontos, 85 volumes), os dois arquivos deram o mesmo fingerprint de entregas, ordem bruta e extremos; os 13 grupos exportados ficaram só na referência. A REV-001 pegou o parser de pacotes legados apagando partição salva; a correção passou na REV-002/003.
- **TASK-BG-030, apresentação:** JSON abre a referência no mapa com cards e dossiê antes de calcular; o bruto aparece sem numeração, nas três categorias do app; popups escapados. A contagem inicial do bruto (27/24/14) divergia do app e foi corrigida para 31/21/13 depois da REV-005.
- **TASK-BG-032, avaliação da referência:** a referência passa pelo mesmo `evaluateGroupedSolution` das receitas, em campo próprio do manifesto, fora do orçamento e nunca vencedora. No modo geodésico com os parâmetros do app, o laboratório reproduziu o `plannedRouteTotals` do app com diferença abaixo de 5 s. Foi aqui que apareceu que as velocidades da bancada nunca chegavam aos provedores.
- **TASK-BG-033, integração:** mapa navegável, cards e dossiê da referência antes das receitas; partida do JSON adotada como início padrão; bruto em círculos com popup. O mantenedor validou manualmente a partida automática e o bruto e autorizou o fechamento.

Bateria final da última fatia: tipos, lint, 140 arquivos e 1.511 testes e build aprovados pelo CLI.

### Decisões que substituíram o plano original

As três estão detalhadas na reconciliação acima e foram aprovadas durante as fatias: JSON com partida começa com essa partida (não com extremos livres); a referência é avaliada pelo motor, mas não entra no cenário executável, nas receitas nem nos vencedores; as receitas de Ordem Original de Importação saíram do catálogo do laboratório, com o algoritmo mantido para histórico, CLI e variantes.

### O que não foi feito, e por quê

- Validação integral de schemas com Zod ou Ajv: descartada no plano; resolveria estrutura, não a separação entre referência e algoritmo.
- Refinamento da estimativa da referência pela malha viária antes de calcular: opcional no plano, ficou em linha reta identificada.
- Assimetrias A4 (encaixe da parada) e A5 (unidades de atendimento): registradas na BG-032; corrigir muda todas as receitas e pede tarefa própria.
- Caderno de estudos: é a TASK-RF-080, ainda aberta sob a TASK-RF-059. A I1 (cruzamentos e semáforos) segue só anotada.
- Históricos salvos não foram recalculados: a ordem antiga não se reconstrói sem a fonte bruta.

### Armadilhas e aprendizados

- Excluir a referência só do ranking não isolava nada: o adaptador ordenava pelo roteiro humano e o runner herdava os grupos. A prova de isolamento exigiu testes de invariância (adicionar ou remover a referência não muda sequência, grupos, métricas, score nem vencedores).
- Resultados agrupados mudaram ao deixar de herdar os grupos humanos. É o comportamento esperado, não regressão.
- JSONs exportados antes da TASK-BG-031 não provam os tempos globais ativos do app; a BG-031, complementar e fora das fatias, passou a exportá-los em 29/09/26.
- Ambiente: o laboratório só abre com `vite --mode laboratory`; no modo normal, `/laboratorio` redireciona ao início. Aba antiga com o servidor encerrado mostrava código velho.
- Mentor: a BG-032 corrigiu o `task iniciar`, que apagava plano já aprovado; esta coordenadora exigiu o ramo novo do `finalizar`.

### Achados encaminhados a esta coordenadora

- Ordem de `route.stops` herdada pelo cálculo (achado 0): resolvido na BG-029.
- HTML importado sem escape no mapa (achado 1): resolvido na BG-030.
- Tempos globais ativos ausentes do JSON (BG-030, achado 2): resolvido na BG-031.
- Texto "mais próximo que a escolha humana" nos passos do romaneio bruto (narrativa da BG-030): vem de `algorithms/importedOrder.ts`, da Ordem Original de Importação, que a BG-033 tirou do catálogo; não aparece mais na interface, mas continua no algoritmo para CLI e histórico.
