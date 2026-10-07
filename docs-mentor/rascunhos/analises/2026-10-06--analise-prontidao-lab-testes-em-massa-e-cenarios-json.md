# Análise da prontidão do laboratório para testes em massa e cenários JSON

Registrado em: 2026-10-06T23:49:36.630Z.

Estado: análise exploratória. Não é tarefa, plano de implementação aprovado, autorização para corrigir código ou alteração da fila. As referências a tarefas abaixo servem para localizar assuntos existentes, sem iniciar, fundir ou replanejar essas tarefas.

## Objetivo do mantenedor

O projeto é um protótipo para confirmar um motor automático eficiente que atenda às regras de negócio. A roteirização manual já foi validada; seu aprimoramento e a reconstrução do produto ficam para o mobile. A investigação busca saber se o laboratório já permite testes em massa por IA, o que realmente precisa ser feito antes e se o criador de romaneios permite formar cenários padronizados salvos como JSON.

## Síntese da análise

Há base para exploração automatizada: runner sem navegador, receitas individuais e agrupadas, avaliação separada dos algoritmos, referência humana, relatórios e verificações de completude/elegibilidade. Isso não certifica os cálculos nem a qualidade das rotas reais.

A direção sugerida é corrigir os extremos das receitas afetadas, conferir a medição e a identidade dos dados e preparar um piloto antes de uma bateria maior. BG-044/BG-047 apontam a mesma causa. BG-039 deve ser avaliada pelo que ainda falta reconciliar nos números, sem exigir todo o acabamento visual. BG-019 é relevante para certificar restrições no motor local; usar outro provedor também exige validar seus casos e configuração. Nenhuma dessas sugestões está aprovada para execução.

O ranking operacional atual usa tempo modelado. O objetivo de conversões D3 previsto na RF-031 é diferente e precisa ser tratado explicitamente antes de declarar atendimento à RF-029. A preparação experimental pode ser estudada antes da certificação do motor completo prevista na TEST-004, sem alterar agora sua dependência de RF-032.

Modo de execução, integração do botão/worker no produto, melhorias de gestos, mutirão de UI, observações persistidas, acabamento de mapa/cards, logs estruturados, lint com tipos, Worker TypeScript e documentação não são pré-requisitos gerais para esta investigação. BG-048 ajuda a inspecionar candidatos no mapa, mas não impede comparar custos da matriz. TEST-005 depende dos exportadores usados na bateria; TEST-006 pode compor a verificação pontual de âncoras.

## Cenários padronizados e JSON

O criador visual já permite marcar pontos, escolher residencial/comercial e salvar no IndexedDB. A exportação direta do romaneio é XLSX; o JSON da interface é um pacote de experimento dependente de uma rodada. No Node, já existem funções para criar, salvar e carregar Scenario em JSON.

A recomendação em estudo é reutilizar esses modelos para exportação/importação independente de rodada, com contrato validado comum entre interface e executor. Um caso reproduzível precisa conservar os parâmetros aplicáveis e vincular a malha congelada e as expectativas verificáveis; o romaneio sozinho é apenas a entrada.

Para volume, a IA pode montar cenários por código; o navegador serve à inspeção espacial e ao fluxo visual. Casos de uma entrega, múltiplos pacotes, ausência de malha e limiares exatos são mais adequados à construção por código do que a cliques. Não é necessário ampliar todo o editor para iniciar essa coleção.

## Evidências e limites

Inspeção do código e testes diagnósticos sobre a base 2073dd6. npm run test:lab passou 68 arquivos e 560 testes. A chamada direta de runLabCli com 15 entregas sintéticas completou três receitas e não produziu vencedor estrito sem malha real. Foram reproduzidas em memória a identidade de hash entre grafos com conexões distintas e a perda de extremos na importação de JSON simples pela interface.

As chamadas diretas foram feitas pelo carregador do Vite, que emitiu aviso de WebSocket bloqueado pelo ambiente, mas executou as funções e devolveu seus resultados. Não houve validação da interface no navegador, bateria real, auditoria atual de vulnerabilidades ou aprovação de gate de suíte. O doctor foi interrompido sem saída. Artefatos temporários de diagnóstico ficaram em /tmp. Dados reais e saídas privadas não foram copiados para este documento.

## Anotações técnicas preservadas integralmente

As anotações seguintes foram inicialmente colocadas, por erro de classificação da IA, no campo achados da TEST-004. Foram transferidas integralmente para este rascunho por orientação do mantenedor. As referências são somente assuntos relacionados.

### Cenários JSON e preservação de extremos

Referência relacionada: `TASK-TEST-004`.

Complemento sobre cenarios padrao: saveScenarioToJson/loadScenarioFromJson preservam o Scenario integral no Node. Reproducao temporaria com duas entregas, partida externalCoordinate e fim returnToOrigin confirmou ida e volta identica no Node, mas parseScenarioJson no formato deliveries direto recria ambos os extremos como free; tambem nao repassa revision/snapshotId/snapshotHash. Esse caminho importa um romaneio bruto, nao restaura um caso de teste completo. O criador visual do laboratório salva no IndexedDB e exporta XLSX; o pacote JSON de experimento pela UI depende de uma rodada do laboratório. Isso é distinto do JSON de roteiro do app (`eu-roteirizo/roteiro/v1`), que o importador aceita como referência sem depender de uma rodada do laboratório (embora traga seu próprio manifestId do app). Para corpus reutilizavel, propor exportacao/importacao de cenario independente de rodada com validacao e preservacao dos parametros; vincular malha congelada e expectativas do teste. O editor atual exige pelo menos dois pontos, malha OSM disponivel e proximidade de ate 250 m de um no, e cria um pacote por ponto; casos unitarios, sem malha e multipacotes precisam ser montados por codigo ou por futura extensao especifica. Registro somente, sem implementacao autorizada.

### Identidade da malha e reprodutibilidade

Referência relacionada: `TASK-TEST-004`.

Analise de prontidao do routing-lab sobre 2073dd6: computeRoadGraphFingerprint (core/manifest.ts) considera somente IDs/coordenadas dos nos, sem adjacencias, pesos ou perfil pedestre. Reproducao em memoria confirmou fingerprint identico para dois grafos com os mesmos nos, um conectado e outro desconectado. A CLI identifica o grafo Valhalla apenas como valhalla:local. Antes de comparar baterias historicas, identificar o snapshot efetivamente usado, codigo, parametros e orcamento; o hash atual nao comprova igualdade das malhas. Registro de investigacao, sem autorizacao de implementacao ou alteracao do plano.

### Valhalla: matriz e geometria

Referência relacionada: `TASK-TEST-004`.

Valhalla: enrichAttemptWithValhallaRoutes (providers/valhallaProvider.ts) substitui geometria e nomes de vias pelo /route, mas conserva distancia/tempo vindos de /sources_to_targets sem reconciliacao. A CLI nao chama esse enriquecimento veicular. Ha uma lacuna verificavel de validacao, nao uma divergencia numerica real ja medida: conferir matriz versus percurso completo, inclusive chegada/saida nas paradas, antes de tomar o mapa como prova da pontuacao. Os testes existentes do enriquecimento usam valores coincidentes.

### Extremos das receitas agrupadas

Referência relacionada: `TASK-BG-044`.

BG-044 e BG-047 descrevem a mesma causa no construtor agrupado: runNearestNeighborStops escolhe fixedStartStopId ?? stops[0].id e nao usa a partida externalCoordinate. Conferir tambem insercao e refinadores: evaluateTourTotalCost inclui a partida externa e retorno, mas nao o destino externo independente. A avaliacao final incluir um extremo nao garante que a busca tenha considerado seu custo. Nao duplicar o conserto entre as duas tarefas.

### Objetivo operacional e conversões

Referência relacionada: `TASK-RF-031`.

A regua operacional atual do lab classifica por totalModeledTimeSeconds; o preset SPIKE-003 usa 400 metros por parada, nao por conversao D3. O plano RF-031 exige metros + 400 * D3, cujo contrato nao e demonstrado pelo ranking atual. Antes de certificar atendimento ao objetivo de negocio, decidir explicitamente qual regua sera criterio de aceite; manter tempo, metros, caminhada e conversoes separados. O A* local tambem possui penalidades de retorno e vias de servico, logo distancia veicular pura no ranking nao certifica caminhos globalmente minimos em metros.

### Execução em lote, orçamento e medições

Referência relacionada: `TASK-TEST-004`.

Para testes em massa, medir preparacao e busca separadamente: node/run.ts prepara as matrizes Valhalla antes de executeLabRun, portanto totalDurationMs do manifesto nao inclui essa preparacao externa. O BudgetController do runner e compartilhado entre receitas, podendo esgotar o lote conforme a ordem; usar orcamentos comparaveis por receita ou demonstrar que nao foram atingidos. A CLI padrao executa apenas tres receitas individuais; agrupamento, referencias e matriz de configuracoes exigem um arnes explicito. Diagnostico executado: npm run test:lab passou 68 arquivos/560 testes; chamada direta runLabCli com cenario sintetico de 15 entregas completou tres tentativas e corretamente nao elegeu vencedor estrito. Isso nao e execucao do corpus real nem aprovacao do gate de suite. Doctor interrompido sem saida; diagnostico dele indisponivel. Nao houve verificacao atual de vulnerabilidades; nao foi identificado novo caso de PII exposta nem gate vazio nesta inspecao dirigida. Saidas reais continuam privadas conforme os riscos ja registrados.


## Leitura do dossiê da rodada run_2026-10-07T00-04-20-938Z

O documento anexado é um relatório gerado pelo laboratório, não uma especificação do produto. Ele informa 48 entregas, 83 pacotes e Valhalla local. Seus resultados permitem comparar candidatos sob o modelo declarado, mas não demonstram tempo real de trânsito nem ótimo global.

### O que o resultado Relocate contra a referência humana mostra

Na régua do relatório, Relocate/Or-opt 1 usa 7,33 km de veículo contra 5,75 km da referência humana; a referência economiza 1,58 km de direção. A rota automática usa 2,00 km a pé contra 3,07 km, com menos caminhada. Isso explica como uma opção pode perder em quilômetros de carro e ainda vencer na fórmula que pesa caminhada em 1,5.

Os componentes publicados para Relocate somam 751 s de veículo + 1.436 s de caminhada + 7.980 s de atendimento + 840 s de paradas = 11.007 s, ou 3h03min27s, arredondados para 3h03. A referência soma 598 + 2.213 + 7.980 + 690 = 11.481 s, ou 3h11min21s. Portanto, os 8 minutos de vantagem publicados são vantagem no tempo modelado, sob essas premissas. O score ponderado é outro número: 11.725 s para Relocate e 12.587,5 s para a referência, porque só a caminhada recebe peso 1,5. Não se deve ler esse score como relógio de duração real.

### Inconsistência interna que invalida o empate publicado

A tabela do dossiê declara Relocate e SPIKE empatados com score 11.725 s e duração 3h03. Na decomposição da SPIKE, porém, o trânsito veicular é 861 s. Com os demais componentes publicados — caminhada 1.436 s com peso 1,5, atendimento 7.980 s e paradas 840 s — o score seria 11.835 s, não 11.725 s; o tempo total sem ponderação seria 11.117 s, aproximadamente 3h05min17s. O texto também imprime dois tempos de veículo para a SPIKE, 751 s e 861 s. O delta de -6,9% contra a referência corresponde ao score 11.725; usando 11.835, seria aproximadamente -6,0%.

O exportador atualmente escreve a tabela a partir de `att.scoreBreakdown`/`att.metrics` e imprime novamente o breakdown da mesma tentativa (`__utilidades-back-office__/routing-lab/core/exportReport.ts`). Sem o manifesto JSON bruto desta rodada não é possível atribuir a divergência com segurança ao cálculo executado, aos dados da tentativa ou à geração do relatório. O que já é verificável é que o dossiê, sozinho, não sustenta o empate nem o primeiro lugar compartilhado.

### Semáforos, conversões e velocidade veicular

O dossiê apresenta `traffic_signal_penalty = 15 s` como tempo adicionado por semáforo e `maneuver_penalty = 5 s` como custo de conversões. Essa descrição não corresponde ao contrato atual do Valhalla. A referência oficial diz que opções do tipo penalidade afetam somente o custo usado para escolher o caminho, sem adicionar segundos ao tempo estimado; define `maneuver_penalty` especificamente para transição entre vias sem nome consistente, não para cada curva. A tabela atual de opções `auto` não contém `traffic_signal_penalty`, e a implementação C++ atual não contém esse identificador. Além disso, `TASK-BG-039` registra um teste anterior no Valhalla local em que `traffic_signal_penalty` e `crossing_penalty` não alteraram tempo nem custo, enquanto `maneuver_penalty` alterou só a escolha do caminho. A interface e o exportador ainda exibem semáforo como penalidade de tempo (`__utilidades-back-office__/routing-lab/core/types.ts` e `core/exportReport.ts`).

No código do laboratório, o provedor veicular guarda distância e duração recebidas da matriz Valhalla `/sources_to_targets`; o avaliador soma esses tempos e define `waitSeconds = 0` (`providers/valhallaProvider.ts`, `core/evaluate.ts`). Logo, os 751 s desta tentativa não incluem uma espera calculada por semáforos, e `maneuver_penalty` não os acrescenta. Isso é uma estimativa estática de deslocamento, não uma previsão de trânsito real.

O relatório também publica velocidade veicular média de 45 km/h. No caminho Valhalla, `node/run.ts` não passa `vehicleSpeedKmH` ao provedor; a consulta envia as opções `auto`, cujo `top_speed` configurado é 50 km/h. O tempo usa as velocidades atribuídas às vias no grafo Valhalla, limitado por `top_speed`, e não a média de 45 km/h do relatório. A API documenta `fixed_speed` como opção distinta para substituir a velocidade calculada; o código do laboratório não a envia. Para caminhada, o dossiê publica 3,6 km/h nas opções de Valhalla e 5 km/h nas premissas operacionais: a geometria pedestre pode ser escolhida com a primeira, enquanto `walkingSeconds` da avaliação é calculado pela segunda. O relatório deve distinguir os papéis dessas velocidades.

Fontes primárias consultadas: [referência oficial da API Valhalla](https://github.com/valhalla/valhalla/blob/master/docs/docs/api/route/api-reference.md) e [código oficial de custos dinâmicos](https://github.com/valhalla/valhalla/blob/master/src/sif/dynamiccost.cc). A constatação empírica local anterior está anotada em `docs-mentor/tarefas/abertas/TASK-BG-039.md`.

### O que o mapa comprova — e o que não comprova

Cada perna é uma rota entre dois pontos de parada; passar por uma ponte não representa, por si só, que o algoritmo esqueceu de parar. O Valhalla não tem registro de onde o veículo já passou nesta execução nem de filas/esperas ocorridas no trajeto. O traçado do mapa também não é uma reconciliação independente das métricas: a matriz fornece distância e tempo, enquanto o enriquecimento `/route` troca geometria e nomes de vias e mantém as métricas anteriores (`providers/valhallaProvider.ts`). Não há, neste dossiê, medição de divergência entre a geometria veicular desenhada e a matriz para provar que a imagem e o número descrevem exatamente o mesmo percurso.

### Conclusão para testes em massa

É razoável usar o laboratório e IA para gerar cenários, descobrir casos extremos e comparar receitas **como experimento do modelo**. Ainda não é seguro tratar seu ranking como confirmação de que uma rota será mais rápida na rua, nem de que é a rota globalmente mais eficiente. Para este dossiê específico, primeiro é preciso reconciliar score, métricas e duração da SPIKE com o manifesto bruto. Antes de usar o ranking como evidência do produto, também são necessários: semântica verdadeira das opções Valhalla refletida na interface e no relatório; calibração de velocidade/esperas com medições reais; e conferência matriz versus geometria veicular. O modo de roteirização e a busca de Relocate continuam heurísticos; a API Valhalla informa que desativar a poda hierárquica é o caminho para obter um ótimo real em certos percursos, com custo e limites, e esta execução não o solicita. Portanto, “melhor desta rodada” é uma conclusão válida; “mais rápida na realidade” ou “eficiente ao máximo” ainda não é.

Este complemento registra análise do dossiê e dos contratos atuais. Não cria tarefa, não reordena a fila e não autoriza correção de código.


## Aprender o raciocínio humano e criar receitas novas

### O que o JSON desta referência já oferece

O arquivo anexado usa o formato versionado `eu-roteirizo/roteiro/v1`, que tem um caminho explícito de importação em `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts`. Ele contém 83 linhas, 56 pontos e uma sequência humana de 23 paradas. Cada parada preserva a ordem, os pontos agrupados e a âncora do veículo; o roteiro também traz início, configuração e pontos ignorados. A composição dos grupos registrada é: 7 paradas com 1 ponto, 9 com 2, 3 com 3, 2 com 5 e 2 com 6. Isso é uma boa referência do resultado final de agrupamento e ordenação. Nenhum endereço ou identificador de pacote foi copiado para esta análise.

A referência não contém as alternativas que você considerou, por que escolheu cada agrupamento, nem o traçado viário que você imaginou entre as paradas. O avaliador da referência conserva a sequência e os grupos, mas recalcula as pernas com os provedores atuais (`core/referenceEvaluation.ts` e `core/evaluateGrouped.ts`). Portanto, esse JSON permite perguntar “o motor chegou a um resultado parecido com o meu?”; não preserva sozinho o raciocínio de rua que produziu a rota.

### O que o laboratório já representa

O laboratório já tem receitas de Vizinho Mais Próximo, Inserção, 2-opt, Relocate e SPIKE, agrupamento hierárquico/sequencial, matriz viária dirigida, métricas de caminhada, referências humanas e trilhas para explicar candidatos. O agrupamento atual usa distâncias a pé e limites de raio/circuito (`grouping/hierarchical.ts`, `grouping/constraints.ts`); depois, as receitas ordenam paradas. Assim, “juntar entregas próximas e fazer a pé” já está parcialmente representado. Ainda não há busca conjunta que escolha simultaneamente a partição de grupos, a âncora de estacionamento e a ordem do veículo para minimizar um compromisso global de direção e caminhada. O agrupamento por si só não considera o custo da sequência veicular.

Há também uma distinção explícita entre `observed_decision` e `reconstructed_sequence` em `core/trace.ts`. A trilha reconstruída compara a escolha final com candidatos calculados depois, principalmente por distância; ela não prova que esses candidatos foram vistos ou ponderados pelo humano daquele jeito. A avaliação da referência atualmente guarda suas métricas, pernas e sequência, mas não captura decisões observadas em cada passo (`core/referenceEvaluation.ts`). Logo, uma explicação gerada depois da rota é uma hipótese para investigar, não uma anotação do que você pensou.

As receitas veiculares leem custos de arcos por uma matriz de distância/tempo. Essa base atende bem a critérios por trecho, mas “não passar duas vezes pela mesma rua” é uma característica global da rota: requer compor os traçados de várias pernas e medir repetição ou retorno ao mesmo segmento dirigido. A matriz e as geometrias podem ser insumos para isso, mas as receitas atuais não usam esse critério. Só contar nomes de ruas seria insuficiente: é necessário definir se “repetir” significa refazer o mesmo segmento, voltar no sentido contrário, entrar de novo em uma via depois de sair, ou usar uma via longa em pontos diferentes.

### O que ainda precisa ser mapeado

1. **Separar imitação de eficiência.** “Parecer com minha rota” e “ser mais eficiente na realidade” são critérios diferentes. Uma receita pode repetir seu padrão e economizar quilômetros; outra pode ser mais barata no modelo e menos parecida. Avaliar separadamente semelhança de ordem/grupos/traçado, distância veicular, caminhada, tempo calibrado e restrições do negócio.
2. **Mapear as decisões em camadas.** Registrar como você divide a área em setores ou corredores; decide em que ponto deixar o veículo; quais entregas transforma em circuito a pé; em que direção percorre as ruas; como ordena setores e paradas; e que situações fazem quebrar uma varredura ou voltar a uma rua. Isso separa o planejamento global “por cima” das escolhas locais de cada parada.
3. **Preservar as entradas e o contexto de cada exemplo.** Além do JSON do roteiro, vincular a mesma versão das entregas, posição inicial, mapa/grafo e restrições de mão/virada. Para aprender o componente de rua, guardar também um trajeto observado — por GPS ou outra representação verificável — quando ele existir. O JSON de referência fornecido descreve paradas, não a linha de rua realmente percorrida pelo humano.
4. **Capturar contrastes, não só rotas vencedoras.** Em regiões onde duas opções são plausíveis, comparar duas propostas no mapa e anotar qual você prefere e por quê: menos retorno, menor repetição de segmentos, corredor contínuo, mais caminhada concentrada, estacionamento melhor ou outra razão. Não é preciso narrar cada decisão óbvia; os casos em que você rejeita o candidato mais curto são os mais informativos.
5. **Montar exemplos variados e uma reserva de validação.** Um roteiro grande é um exemplo útil, mas não revela se a regra generaliza para outras densidades, formatos de bairro, ruas de mão única, pontos iniciais ou distribuição de pacotes. Usar romaneios diferentes e reservar alguns roteiros completos para teste, sem usá-los para ajustar a receita.
6. **Congelar duas verdades de validação.** Comparar a semelhança com a escolha humana e a eficiência calculada/medida separadamente. Como visto na análise anterior, o tempo atual do Valhalla ainda não é tempo real confiável; calibração de sinal, trânsito e velocidade é necessária antes de chamar um ganho de “mais rápido na rua”.

### Alternativas técnicas profissionais

O problema tem nomes na pesquisa: aprendizagem de preferências implícitas para roteirização de veículos, escolha de rota e inversão de preferência/otimização. Há abordagens que aprendem transições prováveis a partir de roteiros históricos e combinam essa preferência com distância. Um estudo publicado de Learn-and-Route relata rotas próximas às dos planejadores e discute explicitamente o compromisso entre semelhança e quilômetros, sem exigir que cada preferência seja formalizada antes; também ressalta a necessidade de mais dados para modelos mais ricos e que restrições duras específicas do domínio precisam continuar explícitas ([artigo](https://link.springer.com/article/10.1007/s10601-023-09363-2)).

Para este protótipo, a direção de menor risco é começar com receitas explicáveis que transformem as hipóteses observadas em critérios testáveis — por exemplo, varrer um corredor, agrupar uma bolsa densa para caminhada e penalizar retorno ao mesmo segmento — e comparar os resultados no laboratório. Em paralelo, guardar exemplos e escolhas pareadas para aprender pesos ou preferências de transição. Isso aproveita o motor e a referência existentes sem esperar descobrir cada regra de cabeça. Uma política de imitação mais complexa pode ser considerada quando houver um conjunto de exemplos diverso e validação confiável; em decisões sequenciais, cada ação muda as opções seguintes, então avaliar como se fossem escolhas independentes pode acumular erros ([Ross, Gordon e Bagnell, 2011](https://proceedings.mlr.press/v15/ross11a.html)).

Conclusão exploratória: o laboratório já serve como bancada de comparação e o JSON anexado é um exemplo válido do resultado humano. Ainda falta instrumentar o conhecimento tácito e distinguir as camadas global, de agrupamento e de sequência. A receita que “pensa como você” não pode ser identificada só pela rota final de um caso; é preciso acumular contrastes e medir tanto fidelidade quanto eficiência. Este registro não cria tarefa nem autoriza implementação.
