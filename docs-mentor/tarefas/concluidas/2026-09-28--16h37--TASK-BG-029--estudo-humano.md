# TASK-BG-029 · Isolar universo bruto e entrada das receitas da referência humana importada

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

## Portão 1 aprovado e escopo desta filha

O mantenedor respondeu “autorizado” ao plano ajustado. O plano integral acima foi preservado. Esta narrativa executa somente Fatia A — Isolamento operacional, nos arquivos declarados no JSON desta filha. Fechamento, commit e push continuam pendentes dos portões próprios.

## Desfecho e Validação Real

A execução da fatia A está pronta para revisão; a tarefa continua aberta, aguardando Portão 2. Nenhum fechamento, commit ou push desta fatia foi realizado. A BG-028 continua parcial: mapa automático, catálogo, cards/dossiê e escape de HTML pertencem à BG-030.

Comportamento observado por testes automatizados: importação configurada preserva o roteiro humano em snapshot separado, mas constrói o universo operacional pelas linhas originais e inicia com extremos livres. A projeção de execução remove a referência e seus grupos implícitos; partições fornecidas explicitamente para estudos continuam operacionais. Os testes comparam sequências, partições, métricas, score e contexto nas modalidades individuais e agrupadas. Persistência do cenário não cria tentativa; pacotes v1/v2 preservam checksum e origem, inclusive quando um JSON configurado transita por pacote do laboratório.

O par real JSON/XLSX do corpus de 25/09 produziu o mesmo fingerprint de entregas, ordem bruta e extremos: 65 pontos e 85 volumes. Os 13 grupos exportados ficaram exclusivamente na referência. A evidência registra contagens e hashes, sem despejar endereços ou rastreamentos. Sem linhas originais, a ordem dos points é um fallback: não prova equivalência retrospectiva ao romaneio. Históricos não foram recalculados nem migrados automaticamente; a ordem antiga não pode ser reconstruída sem sua fonte bruta.

Não houve validação visual no navegador nem validação humana nesta fatia. O par real foi processado pelos adaptadores em teste, não observado em uma sessão manual. Para testar o cálculo já corrigido, importar o par equivalente, usar as mesmas receitas, seed, grafo, parâmetros e extremos e comparar sequências/grupos/tempos. A apresentação ainda pode refletir o fluxo antigo até a BG-030; testar abertura automática do JSON, ausência de números no bruto e três cores depois dessa segunda entrega.

Armadilhas e aprendizados: IDs de pontos provenientes das linhas usam coordenadas normalizadas, exigindo reconciliação dos IDs humanos sem alterar o universo. Membros desconhecidos ou repetidos geram diagnóstico de cobertura; âncoras inválidas são rejeitadas. Expectativas antigas dos testes sobre ordem humana e extremo inicial foram atualizadas para o contrato aprovado. Um erro de lint em bindings descartados foi corrigido antes da bateria final. O cache de gates ficou desabilitado por fingerprint indisponível, portanto os comandos foram realmente executados. Avisos de Node sobre localstorage-file e de build sobre chunks acima de 500 kB não impediram os gates; nenhuma otimização de bundle foi incorporada ao escopo.

Regressão vermelha real registrada antes da implementação: dois testes expuseram a ordem/grupos herdados; gate de testes com saída 1 em `docs-mentor/.evidencias/logs/TASK-BG-029-testes-1790621814383.log`. Bateria final: tipos, lint, testes e build aprovados pelo CLI Mentor. Suíte completa: 138 arquivos e 1468 testes aprovados. Evidências finais: `TASK-BG-029-tipos-1790622312280.log`, `TASK-BG-029-lint-1790622335585.log`, `TASK-BG-029-testes-1790622541307.log` e `TASK-BG-029-build-1790622574908.log`, em `docs-mentor/.evidencias/logs/`.

O critério sobre catálogo é transversal: nesta filha foi validada sua fronteira operacional; a remoção visual em LaboratoryPage permanece explicitamente na BG-030. A falha de isolamento confirmada foi corrigida nesta fronteira; isso não atribui toda diferença histórica relatada exclusivamente à referência. O achado de HTML importado no mapa permanece registrado e autorizado na segunda fatia. Nenhum novo achado das demais classes da lista fechada foi identificado nesta execução.

Dispensa manual registrada pelo CLI para esta fatia operacional do protótipo, sem validação humana alegada e sem alteração de schema/storage. O mantenedor autorizou fechar e pediu aviso quando o fluxo completo estiver disponível. A revisão independente REV-001 examina o delta antes do fechamento. Campos de estado da arte/custo e a chave canônica de discordância foram transcritos das alternativas já existentes no plano integral aprovado, sem alteração de escopo.


Revisão independente: REV-001 reprovou o parser de pacotes legados por remover uma partição operacional explicitamente salva. O achado REV-001-B01 foi encaminhado à própria BG-029 e corrigido: pacote sem origem recebe lab-experiment; configured-route explícito permanece isolado. Regressões de round-trip v1/v2 falharam no vermelho (2 casos) e passaram após correção. REV-002 registrada APROVADO, sem bloqueios; gates foram reexecutados após a mudança. Esse achado demonstra por que a revisão independente não foi substituída pela suíte inicial.


Após a correção, os quatro gates passaram novamente: 138 arquivos e 1470 testes. Logs finais: TASK-BG-029-tipos-1790623408566.log, TASK-BG-029-lint-1790623438120.log, TASK-BG-029-testes-1790623643558.log e TASK-BG-029-build-1790623671859.log. O índice gerado docs-mentor/requisitos/implementados.md ganhou somente vínculos das filhas com RF-64; foi incluído na captura revisada por ser tratado como documento normativo pelo CLI. Nenhum requisito foi promovido ou redefinido. A atualização da evidência do critério exige recaptura de revisão, sem mudança de produto.


REV-003 registrada APROVADO: recaptura inclui evidência final do quarto critério e índice gerado RF-64. Produto não mudou após a bateria final. Portão 2 autorizado pelo mantenedor; liberação da BG-030 ocorre após fechamento e commit desta entrega.


Correção necessária no Mentor, conforme instrução AGENTS.md: a cobertura classificava índices gerados de requisitos como normativos, embora a captura os omita. Ajuste restrito aos dois índices, com regressão dirigida e registro em melhorias-do-pacote.md/patches. Arquivos do mecanismo e seu teste foram declarados; nenhuma regra normativa de produto foi dispensada. A revisão seguinte examina esse delta adicional antes do commit autorizado.


REV-004 APROVADO também cobre a correção restrita do Mentor. Bateria final da árvore mista: tipos, lint, testes e build aprovados (logs TASK-BG-029-tipos-1790623977762.log, TASK-BG-029-lint-1790624005895.log, TASK-BG-029-testes-1790624220323.log, TASK-BG-029-build-1790624240451.log). A suíte inclui a regressão da vista gerada. Não houve alteração de código após esta bateria.

