# TASK-BG-030 · Reproduzir importação visual do app normal no laboratório com referência independente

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

O mantenedor respondeu “autorizado” ao plano ajustado. O plano integral acima foi preservado. Esta narrativa executa somente Fatia B — Paridade visual, nos arquivos declarados no JSON desta filha. Fechamento, commit e push continuam pendentes dos portões próprios.

## Mapeamento da integração visual e estados

LaboratoryPage coordena importação, seleção independente da referência, candidatos e dossiê. referencePresentation adapta contratos puros do app normal para modelos, traçados e estimativas; LaboratoryMap renderiza esses modelos; ComparisonTable mostra cards da referência fora do ranking; exportReport inclui snapshot humano separado dos resultados executados.

Vazio: bruto sem referência mostra pontos livres, três categorias, sem sequência, e comparação informa ausência de tentativas. Carregando: referência já mostra estimativa imediata identificada, enquanto a carga de grafo permanece independente; resposta de arquivo anterior é descartada. Erro: importação inválida conserva o cenário anterior coerente e informa erro, sem misturar indicadores; referência incompleta indica cobertura e N/D quando não há dados suficientes. Sucesso: JSON mostra roteiro preservado com grupos, início e perfil, cards/dossiê disponíveis, controles acessíveis para mostrar/ocultar e escolher candidatos.

Pedido explícito do mantenedor: avisar quando o fluxo completo estiver pronto para teste manual e fornecer roteiro prático. Não tratar aprovação de implementação como validação humana.


## Interrupção solicitada pelo mantenedor

Sessão encerrada a pedido para continuação em outra IA. Implementação parcial não commitada; não liberada para teste manual. Ponto de retomada e pendências reais em docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/retomada-bg030.md. A tarefa permanece em execução no CLI, sem fechamento, commit ou push.

## Retomada em 28/09

Retomada a partir do handoff, sem novo Portão 1 (plano integral já aprovado) e sem sair dos 10 arquivos declarados.

- **Classificação em três categorias quebrou dois testes antigos do mapa.** Eles assumiam a regra anterior do laboratório: sem pista de tipo, o endereço virava residencial por exclusão. O plano manda o contrário ("ausência de pista não vira residencial"), então as asserções passaram a esperar Indefinido (cinza) e os rótulos sem emoji do app normal. O anel verde do início fixado continua conferido.
- **Expansão da referência:** o mapa usava o primeiro ID de um `Set` que admite vários, e o duplo clique numa segunda parada não trocava a expansão. Agora a referência tem estado próprio de uma parada por vez, como no app normal; duplo clique num membro recolhe. Regressão confere as coordenadas renderizadas em cada passo.
- **Histórico:** o caminho legado sem cenário embutido associava rodada por título **ou** contagem de entregas, o que ligava arquivo errado com a mesma quantidade de pontos. Passou a exigir título **e** contagem. As consultas assíncronas (histórico e pacote) ganharam um contador de carga de cenário: se outro arquivo for aberto durante a consulta, a resposta antiga é descartada antes de tocar no estado.
- **Escape duplo nos trechos a pé:** os rótulos dos nós do circuito já recebiam `escapeHtml` na montagem e de novo no tooltip; um ID com `&` apareceria como `&amp;amp;`. O escape ficou só no sink. A regressão adversarial foi conferida por mutação: reintroduzindo o escape duplo, ela falha.
- **Regressões novas na página:** alternar a referência não chama o runner nem muda indicadores; reavaliar com outra fórmula não recalcula o perfil humano; START_RUN recebe cenário sem `referenceRoute`, `importOrigin` e `stops`, com extremos livres e o mesmo universo; histórico reabre o snapshot com referência da mesma revisão; importação inválida preserva o cenário e trocar para cenário sem referência remove os indicadores humanos; o roteiro humano não aparece como receita no catálogo.
- **Auditoria dos sinks HTML do mapa:** o restante das interpolações em tooltips/ícones são números, constantes internas ou rótulos de classificação; texto importado (notas, IDs, vias, justificativas, motivos de descarte, rótulos de nós) passa por `escapeHtml`. Nome da referência e de receitas vão por JSX. Tooltips da referência e do bruto vêm de `buildPointTooltipHtml` do app normal, que já escapa.

## Desfecho e Validação Real

### Smoke da IA no navegador (não é validação humana)

Laboratório servido em modo `laboratory` na porta 5174 (a 5173 estava ocupada por outro servidor). Par real de 25/09 (JSON exportado e planilha bruta do mesmo dia), carregado pelo campo de importação.

- **JSON antes de calcular:** referência aberta automaticamente no mapa (13 paradas P1–P13, início e traçado do veículo), cards com 65/65 endereços planejados e indicadores estimados em linha reta pelo perfil do roteiro; dossiê disponível sem rodada.
- **Bruto:** 65 pontos livres, sem número de visita (apenas os selos de pacotes múltiplos), sem referência nem dossiê herdados. Três cores na paleta do app normal: 27 Comercial, 24 Residencial, 14 Indefinido. **Contagem errada, corrigida depois:** ver REV-005-B01 e a ampliação de escopo abaixo; após a correção o bruto dá 31/21/13, igual ao app normal.
- **Equivalência controlada:** mesmas três receitas padrão, extremos livres, nos dois arquivos. Resultados idênticos: Vizinho Mais Próximo e 2-opt 9,96 km / 3h16; Ordem Original de Importação 26,22 km / 3h55. A ordem original opera na ordem bruta, não no roteiro humano. A importação do segundo arquivo zerou a tabela da rodada anterior antes de calcular.
- **Alternância:** após a rodada, "Mostrar referência" troca o mapa para o roteiro humano (14 marcadores) e "Ocultar" volta ao candidato (65 paradas numeradas), sem nova rodada.
- **Histórico:** com cenário sintético aberto, reabrir a rodada do bruto não trouxe referência; reabrir a rodada do JSON trouxe referência e as 3 tentativas.
- Console sem erros. Capturas de tela do painel falharam de forma intermitente; a conferência foi feita pelo DOM.

### Armadilhas e limites

- O teste de reabertura pelo histórico passava isolado e falhou na suíte completa: o IndexedDB falso demora mais sob carga e o `findByRole` desiste em 1 s. Prazo da espera ampliado; não é defeito do produto.
- Estimativa da referência é em linha reta e identificada como tal; refinamento por malha viária não foi implementado (opcional no plano).
- A legenda do mapa usa as cores do laboratório (azul/verde/cinza), enquanto os pinos da referência e do bruto usam o registro neon do app normal (ciano/verde/cinza). As categorias batem; o tom difere.
- Achado classe 4, fora do escopo: a tabela de passos (`StepNavigator`) diz "mais próximo que a escolha humana" mesmo para romaneio bruto, onde não há escolha humana; a comparação é com a ordem importada. Pertence à coordenadora TASK-BG-028 ou a tarefa própria; não corrigido aqui.

### Gates

Bateria pelo CLI (`task gates`) na árvore final, após a ampliação de escopo: tipos APROVADO (`TASK-BG-030-tipos-1790627609059.log`), lint APROVADO (`TASK-BG-030-lint-1790627633908.log`), testes APROVADO (`TASK-BG-030-testes-1790627822818.log`), build APROVADO (`TASK-BG-030-build-1790627848409.log`). As baterias anteriores são de outras árvores e não valem como prova: a de `…1790626322753`…`…1790626561313` passou antes da ampliação; a de testes `…1790626257807` FALHOU pelo tempo de espera descrito acima. Vermelho TDD registrado antes da implementação (`TASK-BG-030-testes-1790624565380.log`). Os quatro critérios de aceite têm evidência de comando registrada pelo CLI, todos com código 0.

Validação manual humana: pendente.

### Revisão independente REV-006: APROVADO

Subagente novo, sem participação na implementação nem na REV-005; vinculada à REV-005 pelo CLI e registrada em 28/09/26 17:46. B01 conferido como corrigido, sem efeito nos algoritmos (nenhum código em `core/` lê os campos novos; a impressão digital do cenário não os inclui), sem vazamento da referência e com todos os sinks HTML escapados uma única vez. Achados não bloqueantes:

- **R01:** bordas do formato ainda montam a linha do pacote com regras diferentes entre referência e demais vistas: ponto de JSON legado sem pacotes, pacote com endereço vazio, fallback de coordenadas fora do Rio. No export V1 com pacotes e no par real de 25/09 as três vistas coincidem.
- **R02 / R03:** repetem REV-005-R02 (a/b) e R03, não feitas nesta fatia.
- **O05:** ao reabrir rodada legada sem cenário correspondente, a referência do cenário atual continua nos cards e no dossiê ao lado de tentativas de outro romaneio.
- **O06:** tons diferentes entre pinos de tentativa (paleta do laboratório) e referência/bruto (paleta neon do app); `typeColor` compara pelo texto do rótulo.
- **O07:** restauração dos mocks do Leaflet fora de try/finally; alguns testes declarados antes do `beforeEach`.

Proposta de destino, a decidir pelo mantenedor: R01, R02, R03, O05 e O06 como pendências da coordenadora TASK-BG-028; O07 como observação.

### Revisão independente REV-005: REPROVADO

Subagente novo, sem participação na implementação. Veredito registrado pelo CLI em 28/09/26 17:24.

- **B01 (bloqueante), confirmado no código:** a classificação de endereço diverge do app normal. `resolveLocationType` usa a coluna `Location Type` como fallback quando a inferência pelo complemento fica indefinida; o laboratório não guarda essa coluna em `NormalizedPackage` (perde-se em `scenarioImport.ts`), e `deliveryPointForPresentation` grava só a inferência pelo texto. Efeito: no bruto e nos pinos de candidatos, endereço sem complemento reconhecível vira Indefinido onde o app normal mostra Residencial/Comercial; o mesmo endereço muda de cor entre referência (que conserva a coluna em `sourcePoints`) e candidatos. Contraria o critério 3. A correção exige `core/types.ts` e `browser/scenarioImport.ts`, fora dos arquivos declarados: volta a PLANEJAR, decisão do mantenedor.
- **R02 (recomendação):** snapshot com referência em registro único por `scenario.id`; `saveLabRun` sobrescreve com a projeção. Reimportar o mesmo JSON ou reimportar o pacote exportado faz rodadas antigas reabrirem sem referência. `saveScenario` rejeitado (cota) fica sem tratamento dentro de `void`.
- **R03 (recomendação):** requisição de malha superada devolve `null`, indistinguível de "sem malha"; a rodada pode seguir com fingerprint sintético. A guarda em `handleStartRun` compara só `baseScenario`, não o escopo.
- **O04:** reabrir rodada legada sem cenário correspondente mantém `showReference` do cenário anterior.
- **O05:** o dossiê Markdown escapa `&` como `&amp;` no texto cru; sem risco de segurança. Nenhum sink do mapa sem escape ou com escape duplo.
- **O06:** testes novos declarados antes do `beforeEach`; o teste "hostis" troca a implementação de `L.marker`/`L.polyline` sem restaurar.

Sem vazamento da referência para START_RUN, ranking ou manifesto.

## Ampliação de escopo autorizada (opção 1) e correção de B01

O mantenedor escolheu a opção 1: ampliar a BG-030 com `core/types.ts`, `browser/scenarioImport.ts` e `browser/scenarioImport.test.ts` (13 arquivos). Plano, riscos e proporcionalidade atualizados no JSON da tarefa.

- `NormalizedPackage` ganhou `locationType` opcional (coluna "Location Type" como veio). A importação passou a guardar em cada pacote o **próprio** endereço da linha original e essa coluna, nos dois caminhos (linhas/planilha e fallback por pontos do JSON). A apresentação entrega os dois ao `resolveLocationType` do app normal, sem pré-calcular a inferência.
- **A causa real no par de 25/09 não era a coluna.** Uma sonda no par real mostrou a coluna vazia nos 85 pacotes. O que divergia: 10 pontos têm pacotes com complementos diferentes (ex.: um apartamento e uma sala no mesmo prédio), e a importação atribuía a todos o endereço do ponto. O app normal classifica cada pacote pelo próprio endereço, com "comercial vence". Com o endereço por pacote, o bruto passou de 27/24/14 para **31 Comercial / 21 Residencial / 13 Indefinido**, igual ao app normal. A coluna continua necessária para romaneios que a trazem preenchida (o app usa como fallback).
- Regressões: o teste do par real compara, por digest, o tipo de cada endereço no bruto e no JSON com os pontos do app normal (`sourcePoints`) como oráculo; teste sintético cobre endereço por pacote e coluna preservada; apresentação cobre complemento que manda, coluna como fallback e ponto misto; mapa cobre pinos de tentativa com a coluna. Mutações conferidas: tirar o fallback da coluna derruba os testes sintéticos da apresentação e do mapa; voltar ao endereço do ponto derruba o teste do par real e o da importação.
- Campos só de apresentação: a equivalência de cálculo JSON × bruto foi repetida no navegador após a mudança, com os mesmos resultados (9,96 km NN e 2-opt; 26,22 km ordem original). Cenários, rodadas e pacotes já salvos não foram migrados; os importados antes desta mudança seguem classificando só pela inferência do endereço do ponto.
- Dentro do escopo, a partir da revisão: O04 corrigido (reabrir legado sem cenário oculta a referência para mostrar as tentativas carregadas); R02c corrigido (falha ao gravar rodada/snapshot é registrada em aviso, sem rejeição solta); O06 parcial (o teste "hostis" restaura os mocks do Leaflet). R02 (a/b), R03 e o restante de O06 não foram feitos: ficam como recomendação para a coordenadora TASK-BG-028.

## Uso real pelo mantenedor e redução de escopo aprovada (28/09)

O mantenedor usou o laboratório com o roteiro `romaneios/2/2025-12-15-HWGA-LAGOA.json` (33 paradas, 59 endereços, 77 pacotes), em **modo agrupado**, fórmula de tempo balanceado com ponderação de caminhada e malha carregada. O smoke da IA tinha coberto só o modo individual; os defeitos abaixo apareceram fora dele.

| Relato | Causa | Destino |
|---|---|---|
| Referência sem malha, sem navegação, foco, desagrupar e popups do laboratório | desenhada por caminho paralelo (`referencePresentation.ts`); esses recursos só existem para tentativas avaliadas | fatia nova de tela |
| Referência fora da lista comparativa | fora por projeto (plano da BG-028: "sem score, sem tentativa") | fatias novas |
| Card da referência parado em 6,41 km / 1,71 km / 2h43 contra 13,1 km / 3,6 km / ~2h19 no app | estimativa em **linha reta** com o perfil do JSON, nunca refeita com malha ou com os parâmetros da bancada | fatias novas |
| Receitas agrupadas muito piores que o app (15 paradas, 6,49 km a pé, 3h41+) | diferenças de modelo: raio de agrupamento da bancada 150 m (app: 30 m e escolhas humanas por parada), caminhada 1,0 m/s (app: 5 km/h), custo de parada da bancada (60 s; o app não tem); partição diferente da humana. Se há também defeito de cálculo só a referência avaliada com os mesmos parâmetros vai isolar | fatia nova de núcleo |
| Todas as receitas "sem candidato elegível" | **a rodada do mantenedor rodou sem malha**: todas as pernas estimadas/sintéticas. Reprodução da IA com o mesmo arquivo, modo agrupado, tempo balanceado e malha pronta (4.191 nós): as 6 receitas elegíveis, 0 pernas e 0 trechos a pé sem prova, mesma partição (15 paradas, 6,49 km a pé), ordem original 16,63 km contra 17,82 km no relatório dele. Causa provável: clicar em Executar durante "Baixando malha…" faz `handleStartRun` iniciar um segundo download em vez de aguardar o que está em andamento; se ele falha, a rodada segue sintética sem aviso evidente. O perfil estrito desclassificar pernas sintéticas é o comportamento projetado | fatia nova de tela (aguardar a carga em andamento; rodada sem malha explícita na tela e no dossiê) |
| "Ordem Original de Importação" ainda no catálogo | é receita sobre a ordem das linhas da planilha, não o arquivo; nome confunde | fatia nova de tela: remover do catálogo |

A análise levou a uma revisão do desenho: a referência humana deve ser **reavaliada pelo mesmo motor** das receitas (mesma malha, mesmos tempos e velocidades), prática consolidada em benchmark de roteirização. O isolamento necessário é só não ser **entrada** das receitas. O mantenedor aprovou:

1. **A BG-030 fecha com o que já funciona:** bruto em paridade com o app (três categorias, endereço por pacote), escape de HTML, isolamento do START_RUN, guardas do histórico. A referência visual atual fica **provisória**, substituída pela fatia de tela. A validação humana desta tarefa cobre o bruto.
2. **Duas filhas novas da TASK-BG-028:** núcleo (avaliar a solução humana fixa pelo avaliador agrupado, com malha, parâmetros da bancada e fórmula ativa, como tentativa de referência fora da disputa de campeão) e tela (referência como tentativa no mapa, na tabela com deltas, nos cards e no dossiê).
3. **"Ordem Original de Importação"** sai do catálogo de receitas. A referência aparece sempre no mapa, carregada com a malha e com os dados do JSON; o card mostra os valores avaliados com as variáveis ativas, que podem diferir do app.
4. **Parâmetros do app** carregados automaticamente do JSON na importação. O laboratório não é limitado pelo app: parâmetros só dele continuam dele.

### Validação humana do bruto (28/09)

O mantenedor importou o romaneio bruto de 25/09 no laboratório: pontos livres sem numeração, em três cores, com a malha em cache; rodou no individual e respondeu "individual está ok". A barra de navegação que ele sentiu falta é a da **referência inicial** do JSON, que só aparece depois dos cálculos porque a referência provisória não é tentativa; ele mesmo esclareceu. Os demais pontos do mesmo teste (grupo da referência sem malha, popup com um só endereço, sem aviso de carga junto ao mapa, "Ordem Original" no catálogo) ficam nas TASK-BG-032 e TASK-BG-033. Validação registrada pelo CLI. A IA confirmou no navegador que, depois de rodar no individual, a navegação por trechos e passos e a seção de explicabilidade aparecem normalmente.

Nos números da rodada agrupada do JSON de 25/09 feita por ele (melhor receita: 5,78 km de veículo, 5,61 km a pé, 3h14) contra o app (4,7 km, 5,7 km a pé, ~2h41), a maior parte da diferença de tempo vem da caminhada a 1,0 m/s na bancada (1h34 para 5,61 km) contra 5 km/h no app (cerca de 1h08). É exatamente o que a TASK-BG-032 corrige ao levar os parâmetros do JSON até os provedores.

### Achados obrigatórios (§6)

- **Classe 4, requisito contradito pelo código (app normal):** a tela do app usa `estimateConfig = {...config do roteiro, ...preferência global}` (`src/pages/MapPage.tsx:183`, RF-007.2), mas a exportação grava `toPlannedRoute(builderState).config` (`MapPage.tsx:1223`), sem a preferência global de tempo de entrega. Um JSON exportado não prova quais tempos estavam ativos. Os seis JSONs do corpus trazem exatamente os padrões do código. Correção proposta ao mantenedor como tarefa própria do app normal.
- **Classe 4, regra declarada contradita:** o laboratório grava o cache da malha OSM no banco do produto (`eu-roteirizo-routing`, via `src/services/graphCache.ts`), contra o isolamento declarado em `routing-lab/browser/storage.ts`. Só avisado; pertence à coordenadora TASK-BG-028.
- Os achados não bloqueantes da REV-006 (R01, R02, R03, O05, O06) foram incorporados ao planejamento das filhas novas; R01 e R02 tendem a desaparecer com a referência avaliada no manifesto.

