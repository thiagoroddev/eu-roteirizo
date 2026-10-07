# Evidências e achados que condicionam a implementação

## Dados fornecidos e reconciliação

Inspeção local, sem enviar dados de entregas aos serviços pesquisados e sem copiar registros pessoais para este plano.

| Fonte | Resultado observado |
|---|---|
| `__utilidades-back-office__/romaneios/1/19-11-2025.xlsx` | 65 linhas de dados, 65 rastreios distintos, 51 coordenadas distintas arredondadas a cinco casas |
| `2025-11-19-JQJE-LAGOA.json`, na mesma pasta | 51 pontos, 65 pacotes, 36 paradas; todos os 51 pontos atribuídos uma vez |
| Reconciliação XLSX/JSON | Os conjuntos de coordenadas a cinco casas coincidem. Isso não substitui validação de identidade por pacote na implementação |
| Grupos humanos | 26 unitários, 7 duplas, 2 trios e 1 grupo de 5 pontos |
| Raios humanos | 32 paradas com 30 m, 2 com 40 m e 2 com 50 m; 4 âncoras marcadas como não padrão |
| Configuração humana | Caminhada 5 km/h, veículo 25 km/h, base de atendimento 120 s e adicional por pacote 30 s |

São 15 paradas a menos que os 51 pontos individuais (29,4%). É uma diferença de cardinalidade do roteiro salvo, não uma medição de ganho operacional nem prova de que a solução automática deva produzir exatamente 36 paradas.

O exemplo fornecido possui cobertura completa. O esclarecimento posterior do mantenedor exige também JSONs humanos parciais e romaneios brutos sem solução humana. Não houve inspeção de um JSON real parcial nesta sessão; esse fluxo terá fixtures específicas e validação própria. A referência completa analisada não restringe os formatos/coberturas aceitos pelo laboratório.

Peculiaridade da planilha: a dimensão declarada era A1:A1. Leitura `openpyxl` em modo somente leitura precisou de `reset_dimensions()` para percorrer os dados reais: Sheet1, A1:J66. Não concluir que o arquivo esteja vazio só pelo metadado. A planilha original foi preservada.

## Dossiês

Os dois arquivos da pasta `romaneios/1` terminam em `run_2026-09-22T12-44-12-131Z.md` e `run_2026-09-22T12-45-45-603Z.md`. Ambos descrevem 51 pontos/65 pacotes, mesma malha e fórmula de distância, mas **origens externas distintas**. São experiências diferentes, não repetições controladas do mesmo cenário.

O arquivo informado em `F:/Baixados/dossie-roteirizacao-romaneio-03-09-2026-65-paradas-83-pacotes--run_2026-09-22T11-34-36-063Z.md` é outro romaneio: 65 pontos/83 pacotes, circuito fechado e fórmula de tempo. Não combinar seus resultados com os do caso de novembro.

Nesse terceiro dossiê, a inserção tem 1.930,08 s de condução, 3.900 s de serviço e 1.950 s de parada: score de 7.780,08 s, aproximadamente 2 h 9 min 40 s. A coluna “Duração Total” mostra 32 min 10 s, apenas condução. O código confirma a troca de métrica em `core/exportReport.ts`, enquanto a tabela React utiliza `totalModeledTimeSeconds`.

No primeiro dossiê de novembro, NN tem 18,37 km na comparação e 17,35 km no total do itinerário; são reportados 52 trechos para 51 entregas numa rota descrita como aberta com origem externa. Há inconsistência interna a reproduzir. A causa não foi provada: o exportador recebe estado editável da página junto com resultado anterior, e a sequência consome pernas por índice. Testar ambas as possibilidades antes de corrigir.

## Verdade atual do código

| Local sob `__utilidades-back-office__/routing-lab/` | Evidência e consequência |
|---|---|
| `core/evaluate.ts` | A fórmula recebe métricas da rota inteira; `stopCount = deliveryCount`, caminhada das pernas zero e padrões 60 s/entrega, 30 s/parada, 1,2 m/s |
| `algorithms/nearestNeighbor.ts`, `cheapestInsertion.ts`, `twoOptDirected.ts`, `relocate.ts` | Decisões usam `matrix.getDistance`; receber `formula` no contexto não significa utilizá-la na busca |
| `core/capabilities.ts` | Declara `supportsFormulas: true` nos defaults e só permite `grouping: "none"`; capacidades e comportamento não estão alinhados |
| `core/runner.ts` | Calcula `evalResult.integrity` mas não a incorpora ao status/ranking da tentativa. Rota parcial não pode ganhar por percorrer menos pontos |
| `providers/localRoadProvider.ts` e `browser/lab.worker.ts` | Worker ativa fallback haversine ×1,35; esse trecho retorna `isConnected: true`. Distância estimada fica confundida com conectividade comprovada |
| `browser/scenarioImport.ts` | XLSX recebe projeção igual ao pino e acesso zero. JSON humano é expandido em entregas, reaproveitando âncora do grupo e acesso zero: perde-se a estrutura explícita dos 36 grupos |
| `formulas/validate.ts` | Valida nomes/pesos, mas não demonstra consistência dimensional, apesar do comentário. Aviso de `stopCount` não recebe contexto de agrupamento |
| `browser/components/FormulaEditorModal.tsx` | Exibe chaves inglesas; só edita pesos dos termos do preset; não mostra erros nem condiciona o botão Aplicar a `isValid` |
| `browser/workerProtocol.ts` e `lab.worker.ts` | Envio por IDs e resolução no registro do Worker; duplicar objeto com função na UI não basta para executar uma configuração personalizada |
| `core/manifest.ts` | Fingerprint do cenário usa ponto/coordenada/quantidade de pacotes; sozinho não identifica ordem importada, IDs dos pacotes, projeção, grupos e pressupostos |
| `node/run.ts` | Instancia SyntheticRoadProvider e o entrypoint chama runLabCli sem interpretar argumentos. Paridade viária com Worker exige entrada explícita de configuração/grafo, não apenas repetir IDs de receita |
| `browser/lab.worker.ts`, `browser/hooks/useLabRunner.ts` | CANCEL_RUN depende de mensagem processada no Worker, enquanto o cálculo central é síncrono. AbortController sozinho não garante interrupção durante CPU ocupada; exigir teste em Worker real e término pelo host quando não houver cooperação |

Não reescrever a história das tarefas concluídas: os achados descrevem o checkout inspecionado. Gates antigos não cobrem automaticamente estas regressões nem substituem novos testes discriminantes.

## Reuso que merece avaliação

Verificação complementar solicitada pelo mantenedor: o app normal já modela RouteStop com membros/âncora em `src/types/routing.ts`; `src/utils/routing/estimates.ts` calcula circuito, distâncias e tempos de veículo/caminhada/atendimento/total. `src/pages/MapPage.tsx` consome essas funções no rascunho, seleção e totais; `src/pages/SummaryPage.tsx` também usa plannedRouteTotals. Não tratar agrupamento manual como ausente. pointDeliverySeconds confirma base por unidade de atendimento e adicional por pacote além do primeiro; unidades comerciais são separadas por complemento. A hipótese anterior de semântica ainda não conferida foi resolvida por leitura, sem teste manual. Consequências detalhadas em `07-parcelas-e-extensibilidade.md`.

`__utilidades-back-office__/auto-roteirizacao/fundamentals.ts` preserva referência individual imutável. `fundamentalExperiment.ts` já contém variantes individual, grupos fixos e revisável, além de avaliação de caminhada e caches. Reaproveitar funções puras por adaptador com testes de caracterização; não importar o runner completo ou misturar seus parâmetros com os do laboratório sem tradução.

`src/utils/routing/pedestrian.ts` deriva uma rede bidirecional da veicular. Isso é um modelo aproximado, sem garantia de cobertura/atributos de circulação pedestre. Pode apoiar experimento identificado como tal; não virar certificação de caminho caminhável real.

A regra registrada em `docs-mentor/rascunhos/decisoes/2026-09-14--regra-parada-do-veiculo-sem-busca-de-vagas.md` exclui busca de estacionamento. O agrupamento continua permitindo âncora independente, sem exigir vaga ou validar permissão de estacionar.

## Varredura proativa e encaminhamento

- Requisito contradito: fórmula anunciada como objetivo sem orientar a busca; cobertura/validade descartada; encaminhar às fatias de confiabilidade e objetivo.
- Qualidade da evidência: tempos divergentes, possível mistura de configuração/rodada e fallback conectado; encaminhar às fatias de relatório e modelo.
- Dados pessoais: dossiê exporta endereços, observações e coordenadas; IDs podem conter coordenadas. Uso local é autorizado, mas fixtures versionadas devem ser sintéticas. Propor exportação técnica anonimizada, mantendo exportação completa como opção local explícita.
- Performance: matriz de pares é quadrática; dossiês de novembro registram aproximadamente 16 s de processamento. Isso não é benchmark desta sessão. Planejar cache por configuração, medição por fase e cancelamento também na preparação.
- Gates: a assinatura e comentários do validador prometem mais que as checagens de unidades observadas. Não afirmar que todos os gates são inválidos; adicionar testes que distingam os comportamentos ausentes.
- Segurança de dependências: doctor relata auditoria automatizada e ressalvas históricas. Não foi executado novo audit nem identificada vulnerabilidade nova nesta sessão; manter o encaminhamento existente, sem ampliar silenciosamente a tarefa.
