# TASK-BG-049 · Planejamento de importação única e endereços visíveis

Status: proposta para aprovação do Portão 1. Este documento refaz o planejamento; não autoriza implementação, fechamento, commit ou publicação. A tarefa existente e seu worktree permanecem sem alterações desta sessão.

## Pedido e problema

Pedido original: “refaça o planejamento. com a solução ideal visto o problema. Os 3 deve importar igual, sem causar problemas por causa da solução. O usuario não pode ser confundido levado ao engano, nenhum endereço pode ficar escondido, nem sobreposto no mapa.”

Problema canônico: resolução de identidade de endereços, conservação de dados em migração, agrupamento espacial determinístico e separação de marcadores sobrepostos (spiderfying). Hoje o roteiro, o Original e o laboratório derivam entidades diferentes dos mesmos dados. Coordenada, endereço, unidade de atendimento e parada são usados como se fossem a mesma coisa. Isso altera contagens, atendimento, cobertura e caminhada.

Solução sugerida anterior: rua e número como identidade; proximidade de 5 m para corrigir erros e juntar coordenadas; migração de cada ID antigo para um ponto novo; leque de aproximadamente 30 px.

Discordância e recomendação: coordenadas próximas não provam erro de digitação nem identidade. Um endereço deve conservar seus pacotes e seu estado mesmo quando compartilha um ponto. Um ID antigo pode corresponder a vários endereços e a vários pontos novos. Não se deve ajustar a regra para obter uma contagem previamente desejada. A importação deve produzir um único modelo, que os três modos apresentam segundo suas funções.

## Evidência examinada e limites

Base de código examinada: worktree do épico BG-036, HEAD 0509049, com TASK-BG-049 aberta. Foram examinados importadores, modelos, agrupadores, cálculo de atendimento, caminhada, reducer, leitura/autosalvamento e resumos persistidos.

Fontes reais na pasta principal: `__utilidades-back-office__/romaneios/06-07-26/06-07-2026.xlsx`, `2026-07-06-V6CY-IPANEMA.json` e `ORTOOLS-V6CY-Ipanema-83.json`. Não movimentar, publicar ou incluir esses arquivos em commit por consequência desta tarefa.

Observado:
- XLSX: 83 linhas. Ambos os JSON contêm 83 linhas e 56 pontos antigos.
- “Minha rota”: 23 paradas, 56 referências a IDs antigos distintos.
- OR-Tools: 26 paradas, 56 referências a IDs antigos distintos.
- 444: dois pacotes residenciais em um pino e um pacote comercial em outro. 437: um pacote comercial na coordenada desse segundo pino.
- Considerando os pacotes da própria 444, vence o pino residencial. Ele está a 10,925 m do pino da 437: não satisfaz o limite de menos de 5 m.
- O parser precisa tratar também “611a” e “S/n”, presentes na fonte.
- Projeção exploratória com identidade de prédio, seleção de pino por endereço e tipo resolvido pelo código atual encontrou 48 endereços e nenhum par de pinos vencedores a menos de 5 m: expectativa de 48 pontos.

Esta projeção orienta os testes; não é gate nem certificação do parser definitivo. A implementação deve produzir uma tabela auditável de cada endereço, fontes, pino escolhido e ponto associado. Qualquer diferença precisa ser explicada por essa tabela, nunca por alteração para satisfazer um número.

## Alternativas profissionais consideradas

| Prática | Pegaria o caso? | Custo e decisão |
|---|---|---|
| Manter cada importador e aplicar a mesma chave em todos | Corrige algumas variantes; ainda permite divergência de pinagem, estados, referências e contas | Menor patch inicial, manutenção recorrente alta. Rejeitada |
| Modelo canônico de importação com adaptadores de entrada e projeções de apresentação | Conserva as linhas e distingue pacote, endereço, atendimento, ponto e parada. Os três consumidores recebem as mesmas entidades | Maior mudança inicial; elimina a duplicação da regra. Recomendada |
| Clustering genérico, fuzzy matching de nomes ou geocodificação externa | Pode auxiliar sugestões, mas proximidade/texto semelhante não comprovam endereço único e podem introduzir chamadas externas e novas localizações | Custo operacional e risco sem necessidade demonstrada. Fora do escopo |
| Leaflet.markercluster com spiderfying | Oferece separação visual, mas sua apresentação habitual inclui clusters e expansão por interação | Dependência e adaptação adicionais para exibir cada endereço permanentemente. Não adotada nesta proposta |
| Layout compartilhado de marcadores em pixels sobre o Leaflet existente | Permite separar a apresentação das coordenadas reais, medir colisões e manter seleção própria por endereço | Implementação focal com testes geométricos e verificação visual. Recomendada, sem dependência nova |

Fontes primárias: [API Leaflet 1.9.4](https://leafletjs.com/reference.html), [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster). A aplicação já possui Leaflet e modelos de marcadores. A proposta usa suas conversões de coordenadas e eventos; a regra específica de identidade e migração permanece no domínio.

## Modelo único e invariantes

A fonte da verdade são as linhas/pacotes originais e os estados explícitos do roteiro. O modelo normalizado é derivado por uma função pura, versionada e compartilhada, antes de qualquer consumidor agrupar ou calcular.

| Entidade | Responsabilidade |
|---|---|
| Pacote | Uma ocorrência de entrada, com campos originais, índice de origem, endereço e parada de origem |
| Endereço | Prédio reconhecido, seus pacotes, tipos e unidades de atendimento; mantém identidade e estado próprios |
| Unidade de atendimento | Um atendimento residencial/indefinido ou uma loja/complemento comercial dentro de um endereço |
| Ponto de caminhada | Alvo operacional com um ou mais endereços; tem representante explícito e agrupamento espacial limitado |
| Parada original | Grupo e número do arquivo, com referências aos pacotes/endereço que aparecem nele |
| Visita do roteiro | Ponto e conjunto explícito dos endereços atendidos naquela visita |
| Diagnóstico | Informação, aviso ou erro, com referência à origem e consequência conhecida |

Invariantes verificáveis:
1. Toda ocorrência de pacote pertence a exatamente um endereço ou a uma pendência explicitamente visível; nenhuma linha desaparece.
2. Cada endereço localizado pertence a exatamente um ponto de caminhada.
3. Estado planejado/ignorado/pendente pertence ao endereço, não ao ponto.
4. Um ponto visitado aparece uma vez na rota operacional; todos os endereços ativos desse ponto viajam juntos. Ignorados permanecem identificáveis no mesmo local.
5. Atendimento é contado por endereço/unidade; caminhada é contada por ponto visitado.
6. Cada endereço localizado possui um marcador e uma entrada de lista próprios. Seleção é por addressId.
7. Coordenada de origem, pino escolhido do endereço, coordenada operacional do ponto e posição visual são campos diferentes.
8. Avisos de conversão não tornam uma referência completa “parcial”. Erros de cobertura e localização são estados próprios e não são disfarçados de sucesso.
9. Importar o mesmo conteúdo pelos caminhos equivalentes produz a mesma assinatura canônica e os mesmos resultados, independentemente da página aberta.

IDs de endereços e pontos não dependem do pino vencedor. Usar derivação determinística da identidade canônica e dos membros, com namespace de versão; manter aliases dos IDs antigos. ID de pacote identifica a ocorrência, inclusive quando rastreios se repetem. Não deduplicar pacotes apenas porque possuem o mesmo rastreio.

## Identidade e interpretação do endereço

- Escopo da identidade: a rota/romaneio importado; não fundir endereços de outros romaneios armazenados.
- Logradouro e número reconhecidos definem o prédio. Normalizar acentos, caixa, espaços e prefixo de via apenas no início. Preservar o texto original para apresentação.
- Não reutilizar isSameStreetName como identidade: ele aceita nomes vazios e inclusão parcial. Não remover palavras do meio do nome nem todos os espaços de modo que nomes distintos virem a mesma chave.
- Reconhecer número depois do logradouro, com ou sem vírgula. Número que pertence ao nome da rua não é número do prédio. “Rua 7 de Setembro, 100” tem número 100.
- Normalizar números duplicados de forma estrutural, sem consumir o número de sala/loja. “547, 547, sala 702” identifica 547 e complemento sala 702.
- Sufixo faz parte do número: “611a” e “611A” são equivalentes; “611” é outro número.
- Extrair o complemento com o mesmo parser usado pela identidade, classificação e atendimento. “547 lj L, Lj L” tem complemento lj L, sem repetir o mesmo segmento; não fazer aproximação semântica entre complementos diferentes.
- Complementos de comparação ignoram caixa e espaços redundantes. “Sala 224” e “Sala 224 - centro ortopédico” continuam unidades comerciais diferentes.
- Sem número reconhecido: fallback conservador por logradouro/texto aproveitável e coordenada, marcado como identidade não confirmada. Textos diferentes no mesmo local não são apagados por uma chave somente geográfica.
- Sem texto suficiente para identidade: conservar a ocorrência como endereço não identificado. Exibir pendência; não afirmar que diferentes linhas sem endereço são um prédio comprovadamente único.
- Mesmo número em ruas diferentes a menos de 5 m: manter endereços separados e emitir aviso de possível divergência de texto. A antiga “correção de digitação” automática sai da proposta.
- Número antes da rua, km ou gramática ambígua: não inventar interpretação; conservar e informar o fallback.

Mudança de produto proposta para aprovação: proximidade deixa de corrigir automaticamente o nome do endereço. Isso evita que duas ruas legítimas com o mesmo número percam uma entrega.

## Escolha do pino e ponto de caminhada

Pino do endereço:
1. Agrupar candidatos pela coordenada numérica original válida, sem arredondamento usado como identidade.
2. Contar somente pacotes daquele endereço em cada candidato.
3. Ordenar por quantidade de pacotes, presença de comercial, presença de residencial e menor índice original.
4. Usar a classificação resolvida por pacote a partir do parser comum; não usar o tipo dominante do ponto para reclassificar todos os pacotes.
5. Escolher um candidato existente; conservar os demais e registrar distância/motivo. Não criar média de coordenadas.
6. Se não há candidato válido, manter o endereço em “Sem localização”. Não inventar pino nem perder pacotes. Coordenada fora da área suportada tem diagnóstico distinto de coordenada inválida.

Ponto de caminhada:
- Construir apenas depois que todos os endereços têm seus pinos vencedores.
- Ordenar endereços pela quantidade total de seus pacotes, comercial, residencial, índice original e ID para estabilidade.
- O primeiro endereço ainda não atribuído vira representante fixo do ponto.
- Associar os endereços ainda livres que ficam estritamente a menos de 5 m desse representante.
- Nunca expandir o grupo pela distância a um membro e nunca trocar o representante depois de formar o ponto.
- Se um endereço cabe em mais de um grupo, a ordem determinística acima resolve a atribuição.
- Cada endereço conserva seu próprio pino no mapa. O representante é um alvo aproximado compartilhado para caminhada; não é prova de que prédios diferentes são o mesmo prédio.
- Emitir aviso nos pontos compartilhados: “Endereços diferentes com localizações próximas na planilha. Confira a localização antes de seguir.”
- Detectar também colisões das coordenadas de origem entre endereços diferentes, mesmo quando os pinos vencedores ficam separados. Assim, a divergência original de 444/437 continua disponível para conferência.

O caso A–B–C com 4 m entre vizinhos precisa testar dois representantes: com A vencedor, C não entra; com B vencedor, A e C podem entrar, pois ambos ficam a menos de 5 m do representante.

## Os três modos importam a mesma coisa

O fluxo único é: detectar/validar formato → conservar entradas → normalizar endereços, unidades e pontos → migrar referências → verificar invariantes → apresentar relatório → disponibilizar modelo aos três modos.

Romaneio bruto, JSON com rows, JSON antigo apenas com points/packages e JSON novo usam adaptadores para esse mesmo fluxo. Quando rows existem, são a fonte completa e points são usados como aliases/referências; não somar os dois como pacotes duplicados.

O Original mantém os números, a ordem e a associação de pacotes às paradas da planilha. Não mantém um agrupamento de endereços ou uma escolha de pino próprios.

Exemplo 550:
- É um endereço e tem um pino global vencedor, o de seis pacotes.
- No mapa Original aparece um único marcador de endereço, identificado com as paradas 10 e 11.
- A lista da parada 10 mostra os seis pacotes dessa ocorrência; a da 11 mostra os dois dessa ocorrência. O painel explicita “nesta parada” e “total do endereço”.
- Selecionar uma parada realça seus endereços sem remover os demais.
- O cabeçalho global conta o endereço uma vez. Ocorrências por parada não são somadas como novos endereços.

Mudança de produto proposta para aprovação: “Original” passa a significar organização original das paradas sobre a importação normalizada, e não reprodução de cada pino bruto. Explicitar no modo: “Paradas da planilha · localizações agrupadas na importação”. As coordenadas brutas continuam no diagnóstico, nunca são apresentadas como conferidas no GPS.

Igualdade entre modos significa mesmo universo, identidade, pinos, unidades de atendimento e motor de cálculo. Rotas com paradas/ordens diferentes podem ter caminhada e tempo total diferentes. O aplicativo nunca promete igualdade de trajeto entre a rota original e outra rota planejada.

## Atendimento e caminhada

- A chave de unidade sempre inclui addressId. Duas casas no mesmo ponto não compartilham atendimento; duas lojas de endereços diferentes com “Sala 1” também não.
- Residencial e indefinido: uma unidade por endereço.
- Comercial: uma unidade por endereço e complemento; vazio é uma unidade comercial sem complemento.
- Endereço misto: unidades residenciais e comerciais coexistem. Não transformar o prédio inteiro em comercial porque uma loja está presente.
- Unidade com N pacotes: base + (N − 1) × adicional.
- Ignorados continuam no universo importado, mas não entram nas contas do roteiro ativo.
- 444/437: três unidades e quatro pacotes. Com base 120 s e adicional 30 s, atendimento conjunto 390 s, estejam ou não no mesmo ponto.
- Cada visita passa uma vez pelo representante operacional; acesso à rua, ida/volta e lado da calçada são resolvidos uma vez por ponto. Preservar a fonte do endereço representante para a projeção, sem misturar a coordenada vencedora com o texto de outro endereço.
- Compartilhar as regras de projeção e de decomposição da caminhada existentes na BG-050/BG-043. O leque jamais entra nesses dados.
- Laboratório usa um elemento operacional por ponto, contendo seus endereços. O contrato atual NormalizedDelivery poderá manter uma compatibilidade interna transitória, mas seu conteúdo operacional será explicitamente um ponto. Contagens de endereço e unidades deixam de ser derivadas do comprimento desse array.
- Singleton, agrupamento sequencial e hierárquico, extremos fixos, comparações por subconjunto e refinadores operam sobre pontos indivisíveis. Subconjunto de endereço seleciona seus pontos e mantém a lista explícita de endereços ativos.
- Limite de pacotes não pode dividir um ponto nem apagar um endereço. Um ponto isolado acima do limite é mostrado com exceção explícita de capacidade, conforme a política atual de limite aplicado às junções; não alegar cumprimento do limite nesse caso.
- Comparação de caminhada exige mesma rota migrada, âncoras, ordem, snapshot do grafo, provedor e configuração. A igualdade obrigatória entre app e laboratório vale para o perfil compartilhado. Um resultado Valhalla e outro A* continuam identificados como motores distintos.

## Migração conservadora e persistência

Formato novo: roteiro v2 com versão de identidade, assinatura dos dados, visitas {pointId, addressIds}, ignoredAddressIds e revision. Cada endereço pertence a uma visita, aos ignorados ou aos pendentes; os conjuntos são disjuntos e sua união conserva o universo.

Aliases são multivalorados: oldPointId → addressIds → newPointIds. Um antigo pino de 444/437 precisa poder expandir em dois pontos após a seleção dos pinos vencedores.

Ordem da migração:
1. Ler e validar sem modificar o original.
2. Reconstruir membros pelos pacotes, linhas e aliases; registrar perdas de informação de formatos incompletos.
3. Ordenar paradas por order, com posição no arquivo como desempate. Preservar âncoras manuais, sentido e IDs das paradas que sobrevivem.
4. A primeira atribuição planejada de um endereço vence repetições em paradas posteriores.
5. Para endereço que aparece planejado e ignorado no legado, manter planejado e emitir aviso explícito. Endereços apenas ignorados continuam ignorados.
6. Endereços ativos do mesmo ponto em paradas diferentes passam para a primeira visita desse ponto. Registrar quais paradas foram alteradas.
7. Remover visitas repetidas e paradas sem visitas, renumerando a ordem operacional; conservar número/origem anterior no relatório.
8. Verificar conservação de ocorrências de pacote, todos os endereços, aliases, estados e referências.
9. Só disponibilizar roteiro editável após migração validada, antes do HYDRATE e do Sumário.
10. Migrar novamente o resultado deve produzir exatamente o mesmo conteúdo, sem mover visitas, duplicar avisos ou alterar createdAt.

Persistência:
- Manter o registro v1 intacto como recuperação durante a transição; escrever v2 em armazenamento separado na mesma base IndexedDB, após upgrade estrutural compatível.
- Upgrade apenas cria estrutura. Conversão semântica ocorre com os dados do romaneio disponíveis.
- Ao confirmar a gravação, usar transação e revision para detectar escrita concorrente. Uma aba desatualizada não pode sobrescrever edição posterior.
- Conexões antigas tratam versionchange/upgrade bloqueado com mensagem e pedido de recarregamento/fechamento da aba antiga; não reiniciar a base.
- Autosalvamento aguarda leitura, migração e validação. Falha não grava estado vazio nem dispara deleteRoteiro.
- Apresentar “Roteiro atualizado: …” com mudanças efetivas. Gravação automática de conversão válida faz parte do escopo a aprovar; não esconder alterações de organização.
- Dados que não podem ser reconstruídos ficam em pendência de revisão, com o original recuperável. Não descartar unknown IDs para conseguir cobertura completa.
- Invalidar resumo antigo e reutilizar apenas resumo compatível com versão de identidade, assinatura dos membros/configuração e fonte de cálculo.
- Exclusão de romaneio/roteiro e limpeza de dados alcançam v1, v2, cópias de recuperação e diagnósticos associados. Preservação para migração não significa manter uma cópia invisível depois que o usuário manda excluir. Cobrir deleteManifestRoteiros, clearRoteiros e limpeza equivalente do laboratório.

JSON:
- Ler roteiro v1 e v2; exportar v2.
- Exportar todos os endereços, pontos, estados, linhas e aliases necessários à reabertura independente.
- JSON sem rows recupera endereço e pacote a partir de packages/rawData. Se há só packageCount sem pacotes individualizados, conservar a quantidade como legado não individualizado e informar a limitação; não fabricar rastreios/certeza de cobertura.
- Laboratório reabre sessões/cenários anteriores por adaptação para nova revisão. Pacotes de experimento novos têm versão compatível com o novo domínio; formatos antigos permanecem legíveis.
- Validar checksum do experimento antes de converter. Não reescrever resultados históricos como se tivessem sido calculados com a regra nova. Versão antiga fica identificada e nova comparação exige recálculo.
- Avisos de junção/migração permanecem avisos. “Completa”, “parcial”, “inválida” e “com localização pendente” derivam de fatos separados, não de diagnostics.length.

## Mapa, painel e interação sem ocultação

Árvore proposta, reutilizando os componentes existentes:
- Página → cabeçalho de contagens e estado da importação.
- Mapa → camada de pontos reais/linhas → camada compartilhada de marcadores individuais → seleção por endereço.
- Painel → lista completa de endereços → detalhe de endereço com seus pacotes/unidades → resumo por parada.
- Relatório de importação → junções, localizações divergentes, referências convertidas e pendências.

Regras de visibilidade:
1. Cada endereço localizado tem um marcador desde a abertura nos três modos, inclusive quando a parada está recolhida. Ícone de parada não substitui marcadores de endereço.
2. Planejado, não planejado e ignorado diferem por estado visual e texto; nenhum desaparece automaticamente.
3. Um endereço pertencente a duas paradas originais tem um marcador e vínculos visíveis com ambas; não se duplicam marcadores para fabricar contagem.
4. Selecionar endereço mostra somente seus pacotes. No Original, escopo “nesta parada” é explicitamente indicado.
5. Ações de ignorar/restaurar são por endereço. Ações de organização da rota explicam quando incluem todos os endereços ativos do ponto.
6. Deslocamento visual tem linha fina até o pino real e indicação “Posição do marcador ajustada para facilitar a leitura”. Navegar/GPS, estimativas, raio e gravação usam coordenadas reais.
7. Detectar colisão de retângulos reais dos marcadores, rótulos e áreas clicáveis, não apenas igualdade de latitude/longitude nem distância fixa entre centros.
8. Alvo clicável mínimo de 44 px e margem de 8 px. O espaçamento aumenta com ícone selecionado, rótulo ou badge; os antigos 30 px não são uma garantia de toque.
9. Reposicionar somente marcadores em colisão, em ordem estável por ID. Conferir o resultado global: o leque de um grupo não pode cobrir outro marcador.
10. Recalcular em zoom, mudança de tamanho, seleção/tamanho do ícone e abertura do painel. Durante animação de zoom, atualizar com transformações compatíveis ou estabilizar a camada, sem alvos empilhados.
11. Incluir âncora de veículo, partida e controles/painel como obstáculos. Essas camadas não podem tapar endereços.
12. Rótulos em foco e tooltip não ocultam outros alvos; detalhes extensos ficam no painel.
13. Densidade extrema: uma tela finita não comporta alvos ilimitados. Em vez de esconder endereços num “N”, usar grade individual rolável na superfície do mapa, identificada como “Endereços nesta área”, com quantidade explícita e vínculos até os pinos. Todos os endereços continuam com seu alvo individual e comando Localizar. Nunca anunciar que todos cabem simultaneamente quando há rolagem.
14. Endereço sem coordenada aparece em lista de pendências junto ao mapa, com quantidade no cabeçalho e motivo. Não colocar marcador numa posição inventada.
15. Lista completa de endereços é sempre acessível e permite localizar o marcador correspondente. Filtragem explícita, quando usada, mostra “X de Y endereços” e opção restaurar visão completa.

Tokens e estados:
- Reusar tema, contraste e textos centralizados; aviso não depende só de cor.
- Vazio: explicar ausência de importação ou filtro sem resultados.
- Carregando: progresso de leitura/migração e resumo; edição/autosalvamento aguardam validação.
- Erro: explicar o que não foi convertido, preservar o original e permitir nova tentativa/recuperação.
- Sucesso: contagens separadas, marcadores individuais, avisos acessíveis.
- Armazenamento indisponível: informar que o roteiro está disponível na sessão mas não foi salvo, sem falso sucesso.
- Teclado, Enter/Espaço, foco visível e rótulos de endereço/estado; seleção por lista equivale à seleção por mapa.

Cabeçalho: “Endereços”, “Pontos de caminhada”, “Pacotes”, “Paradas” e, quando necessário, “Sem localização”/“A conferir”. Unidades de atendimento aparecem no detalhamento do tempo. Progresso por endereços ativos; ignorados são informados à parte.

## Arquivos e execução proposta

Os caminhos abaixo se referem ao worktree da tarefa. Arquivos novos são propostas; nomes e conteúdos serão registrados integralmente no plano da TASK-BG-049 após aprovação.

| Arquivos | Mudança |
|---|---|
| Novo `src/types/deliveryImport.ts` | Contratos de pacote, endereço, unidade, ponto, aliases e diagnósticos |
| Novo `src/utils/deliveryImport/normalize.ts` | Parser compartilhado, normalização conservadora, pinagem e modelo canônico puro |
| Novo `src/utils/deliveryImport/migrateRoute.ts` | Conversão v1/v2, aliases multivalorados, estados, deduplicação e conservação |
| `src/utils/complement.ts` e `src/utils/inferLocationType.ts` | Delegar interpretação ao parser comum sem criar dependência circular |
| `src/utils/routing/streets.ts` e `src/utils/routing/vehicleStop.ts` | Distinguir comparação viária de identidade; projetar o representante coerente |
| `src/types/routing.ts` e `src/types/routeExport.ts` | Visitas/endereço, schema novo e contagens explícitas |
| `src/utils/routing/points.ts` | Adaptar pontos a partir do modelo único; retirar agrupamento independente por coordenada |
| `src/utils/routing/builder.ts` e `src/utils/routing/selectors.ts` | Estados por endereço, operações indivisíveis por ponto e seletores de contagem |
| `src/utils/routing/estimates.ts` e `src/utils/routing/routePath.ts` | Atendimento por unidade; acesso/circuito por ponto com detalhamento compartilhado |
| `src/utils/markers/stopGrouping.ts` | Original como associação de fontes/paradas sobre endereços canônicos |
| `src/utils/markers/markerModels.ts`, `roteiroModels.ts` e `panelModels.ts` | Um marcador/seleção por endereço; escopos de pacote e vínculos de parada |
| Novo `src/utils/markers/spreadOverlapping.ts` | Layout em pixels, obstáculos, colisões e fallback denso |
| `src/components/RouteMap.tsx` | Camada visual compartilhada, linhas aos pinos reais e eventos de recalculação |
| `src/components/map/panel/RoteiroPointSection.tsx`, `RoteiroStopSection.tsx`, `RoteiroOverviewSection.tsx`, `StopItem.tsx` e `StopItemList.tsx` | Detalhe/ações por endereço, contagens e agrupamento explícito |
| Novo `src/components/map/ImportDiagnostics.tsx` | Resumo e detalhes de avisos/pendências recuperáveis, reutilizável no laboratório |
| `src/pages/MapPage.tsx`, `SummaryPage.tsx` e `src/components/summary/PlannedRouteInfo.tsx` | Usar importação/rota migradas, seleção addressId e resumo compatível |
| `src/hooks/useRouteUploader.ts`, `src/services/routeExport.ts` e `routeStorage.ts` | Fronteiras de leitura/escrita, relatório uma vez e persistência segura |
| `src/services/manifestStorage.ts` | Conservar as entradas; fornecer contexto da migração sem alterar as linhas de origem |
| `src/constants/uiLabels.ts` | Vocabulário único, novos estados e avisos |
| `routing-lab/core/types.ts`, `scenario.ts` e `grouping.ts` | Um elemento operacional por ponto, endereços internos e invariantes |
| `routing-lab/grouping/constraints.ts`, `sequential.ts` e `hierarchical.ts` | Capacidade e agrupamento por ponto indivisível |
| `routing-lab/core/evaluate.ts`, `evaluateGrouped.ts` e `walkBreakdown.ts` | Contagens/unidades e caminhada por ponto, sem acesso duplicado |
| `routing-lab/core/endpoints.ts`, `comparisonScope.ts` e `referenceEvaluation.ts` | Extremos, subconjuntos e validade segundo modelo novo |
| `routing-lab/browser/scenarioImport.ts` e `referencePresentation.ts` | Adaptadores para importação/migração compartilhadas; retirar identidade própria |
| `routing-lab/browser/importExport.ts`, `storage.ts` e `hooks/useLabStorage.ts` | Leitura de versões antigas, nova revisão e preservação de histórico |
| `routing-lab/browser/components/LaboratoryMap.tsx` e `ScenarioMapEditor.tsx` | Mesma camada de endereço/layout; edição atual conserva referências e invalida derivados |
| `routing-lab/browser/LaboratoryPage.tsx`, `labels.ts` e `components/ComparisonTable.tsx` | Contagens separadas, referências convertidas e estado verdadeiro |
| `routing-lab/core/manifest.ts` e `exportReport.ts` | Versão/assinatura da identidade e métricas compatíveis |
| `src/__tests__/**` e testes adjacentes de `routing-lab/**` nas áreas acima | Casos de aceite, migração, conservação, geometria, integração e regressão |
| Novo script local em `__utilidades-back-office__/routing-lab/node/verifyImportParity.ts` | Comparar XLSX/JSON, referências, unidades e caminhada; saída sem dados pessoais |
| `docs-mentor/tarefas/abertas/TASK-BG-049.json` e narrativa correspondente | Plano integral aprovado, critérios/evidência/achados e desfecho posterior |
| ADR gerada pelo Mentor em `docs-mentor/adrs/` ou diretório de ADR indicado pelo CLI | Registrar domínio canônico, migração e apresentação |

`routing-lab/` na tabela abrevia `__utilidades-back-office__/routing-lab/`. Conferir nomes efetivos antes da alteração; descobertas de novo alcance material exigem atualização do plano.

Etapas na mesma entrega, sem publicar compatibilidade pela metade:
1. Contratos, parser, normalização, invariantes e fixtures.
2. Migração/persistência e cálculos compartilhados.
3. Três consumidores, estados, marcadores/layout e adaptação do laboratório.
4. Validação real, regressões, ensaio manual e registro de desfecho.
Nenhuma etapa parcial é apresentada como solução pronta.

## Critérios de aceite e prova

| Critério | Prova proposta |
|---|---|
| Mesmas entidades para XLSX, JSON com rows e JSON v1 sem rows quando a origem é recuperável | Teste de assinatura canônica, pacote/endereço/ponto/unidade e round-trip v2 |
| Conservação de todas as 83 ocorrências e de todos os endereços | Asserções de conjunto/multiplicidade antes/depois e tabela de proveniência |
| Variantes 547/580; 611a; rua com número no nome; duplicação do número; S/n e casos ambíguos | Testes do parser com número, logradouro, complemento e grau de identificação esperados |
| Pinagem por pacotes do próprio endereço e quatro desempates | Fixtures independentes, inclusive conflito com pacotes de outro endereço na mesma coordenada |
| Endereços diferentes não são fundidos por rua semelhante/número/proximidade | Casos de esquina e possível typo com aviso e dois addressIds |
| Ponto por representante fixo, limite estrito de 5 m e estabilidade | Cadeia A/B/C com cada representante, 5 m exatos e reimportação |
| Expectativa real 48 endereços/48 pontos/83 pacotes | Script de auditoria com parser definitivo; explicar qualquer divergência com proveniência |
| 550 tem pino de seis pacotes nos três modos; Original preserva fontes 10/11 | Integração de modelo, marcador único e painéis com 6/2/8 explicitados |
| 444/437 separados pela pinagem descrita, ambos visíveis e com divergência de origem informada | Testes de pinagem, geometria e painel; três unidades/390 s no perfil 120/30 |
| Um ponto genuinamente compartilhado tem dois marcadores, dois estados e acesso contado uma vez | Fixture sintética residencial/comercial, ignorar um endereço e rota/lab equivalentes |
| Todas as receitas e extremos conservam ponto indivisível | Singleton, hierárquico/sequencial, capacidade, extremos e refinadores |
| OldPointId pode expandir em vários pontos sem perder pacotes/endereço | Fixture real 444/437 e aliases multivalorados |
| Migração idempotente; planned × ignored; unknown ID; vazio; falha; concorrência | Testes puros e IndexedDB, incluindo bloqueio de upgrade e revision desatualizada |
| Minha rota mantém 23 paradas se confirmado pela migração auditada; OR-Tools conserva cobertura | Identidade de âncoras/ordem, tabela de mudanças e cobertura das duas referências; não fixar 26 paradas após deduplicação |
| Referências completas com aviso continuam completas; referências incompletas continuam assim | Integração de coverage/validity e diagnósticos classificados |
| App e lab têm atendimento exatamente igual e caminhada compatível | Mesma rota/configuração/snapshot/provedor; tolerância 1 m por ponto/trecho operacional e conferência dos totais |
| Marcadores não se sobrepõem e não escondem outro endereço/controle | Retângulos de toque disjuntos após layout, seleção, resize/zoom e obstáculos; fallback denso exercitado |
| Lista e mapa selecionam somente os pacotes do endereço | Integração de clique/teclado e escopo no Original |
| Endereço sem localização continua conservado e visível como pendência | Entrada inválida, coordenada ausente e área não suportada, sem falso roteiro completo |
| Resumo antigo não aparece como atual | Reabertura direto no Sumário e lista de rotas após migração |
| Avisos uma vez por importação, sem PII no console | Teste da fronteira de importação e inspeção das chaves do relatório |

Testes seguem o método TDD declarado: vermelhos antes da implementação das regras. Gates do produto pela TASK-BG-049: tipos, lint, testes e build com os comandos declarados no contexto, usando task gate/task gates. Cobertura do modo laboratory deve ser conferida no comando existente; se build padrão não compila/empacota a entrada do laboratório, declarar e registrar sua verificação específica, sem chamar o build do app de prova do lab.

Fixtures versionadas são sintéticas/anonimizadas. O script real recebe caminhos locais por argumento e não publica o XLSX, JSON, rastreios, nomes ou linhas. Relatório persistente de importação conserva proveniência local; console usa identificadores opacos, índice de origem, tipo, distância e motivos, sem dumping de rawData.

## Roteiro de validação manual proposto

A implementação ainda não está pronta para testar. Depois dos gates, validar:
1. Importar o XLSX no app e no laboratório, e abrir o Original: conferir mesmas contagens globais e todos os endereços individualmente selecionáveis.
2. Conferir 547/580 e 550: pinagem, número original das paradas, pacotes por ocorrência e total do endereço.
3. Conferir 444/437: dois endereços localizados, avisos de origem e atendimento de 390 s no perfil indicado.
4. Usar cenário sintético de dois endereços realmente no mesmo ponto: abrir os dois, ignorar/restaurar só um e verificar caminhada única e atendimento separado.
5. Abrir Minha rota diretamente no Sumário antes de abrir o mapa; verificar 23 paradas, cobertura, totais e aviso de conversão. Reabrir depois de salvar.
6. Importar a referência OR-Tools; conferir cobertura completa e mudanças de paradas registradas.
7. Comparar a mesma rota no perfil de caminhada comum do app/lab com o mesmo grafo; verificar distância por ponto/trecho, tempo de atendimento e totais.
8. No celular, variar zoom, girar a tela, abrir painel e selecionar ícones; tocar cada endereço próximo e usar teclado no desktop. Testar densidade extrema e grade rolável.
9. Testar endereço sem localização e falha de armazenamento: nada desaparece, não há sucesso de salvamento falso e o original permanece recuperável.
10. Abrir duas abas, alterar o roteiro em uma e tentar gravar revisão anterior na outra: nenhuma edição é sobrescrita silenciosamente.

Pela combinação de mudança de UI, cálculo e migração de dados pessoais, há risco concreto: pedir validação humana escrita antes do fechamento e registrar o comportamento observado. Não registrar validação nem desfecho como realizados durante o planejamento.

## Impacto, reversibilidade, risco e proporcionalidade

Cerimônia Strict; esforço de IA estimado XG e humano G para conferência. É maior que o plano anterior porque alterar identidade sem adaptar estados, aliases, agrupadores e desenho deixaria os mesmos defeitos em outras telas.

Proporcionalidade: pediram importação igual nos três modos, sem endereço oculto e sem informação enganosa; proponho modelo único, migração conservadora, cálculos por entidade correta e apresentação individual com colisões resolvidas. Cada parte evita uma perda, uma divergência ou uma ocultação concreta. Não entram novo motor, backend, geocoder, dependência de mapa, redesign geral ou os logs detalhados de rodada da BG-039.

Reversibilidade: preservar v1, entradas originais e resultados históricos; publicar v2 com leitor legado. Reverter o executável antigo não implica que ele possa ler v2. A recuperação deve ler a cópia v1/backup; não prometer rollback de rota editada em v2 sem conversão inversa implementada.

Riscos que permanecem:
- Texto ou coordenada errados na planilha não são corrigidos pelo GPS automaticamente. A solução conserva e evidencia divergências.
- Mesmo nome/número a grande distância pode refletir erro de fonte; a identidade adotada agrupa dentro da rota conforme decisão anterior e informa dispersão. Não ampliar isso para romaneios diferentes.
- Formato antigo que não guardou endereço/pacotes individualizados não permite recuperar informação inexistente. Informar a limitação e conservar o dado legado.
- Rotas/motores diferentes não têm garantia de caminhada igual. A comparação controlada usa entradas iguais.
- Uma tela finita requer navegação/rolagem em alta densidade. Nunca substituir endereços por um agregado sem acesso individual.

Varredura da lista obrigatória:
- Segurança/PII: acrescentar relatório de junções pode expor dados se despejar linhas; contrato proíbe esse dumping. Conservar escapeHtml nos textos que chegam a HTML/SVG do Leaflet e validar coordenadas/versões na fronteira. Não houve auditoria nova de dependências; alertas históricos do contexto não são tratados como estado atual verificado.
- Performance: normalização uma vez por importação; indexar chaves e vizinhança espacial. Layout por grupo/componente de colisão com limite de trabalho e fallback denso, sem laço de rede nem pesquisa global quadrática a cada evento. Medir cenário com 500 endereços e dispositivo alvo, sem inventar limiar aprovado.
- Requisito contradito: contagem fixa 47, fusão de possível typo, identidade própria do Original, ignoredPointIds e migração univalorada foram substituídos explicitamente.
- Gates: execução futura deve comprovar que o laboratório e as áreas mudadas foram cobertos; nenhum gate foi executado neste planejamento.

Decisões a aprovar no Portão 1: domínio canônico; proximidade não apaga endereço; seleção de pino conta só pacotes do próprio endereço; Original conserva organização e usa identidade/pinagem únicas; estados por endereço; aliases multivalorados; schema v2 com recuperação; marcadores individuais e fallback denso; critério de paridade controlado por rota/grafo/configuração. Após aprovação, transferir este texto integralmente para a narrativa da TASK-BG-049, gerar ADR pelo CLI e só então iniciar implementação no worktree autorizado.
