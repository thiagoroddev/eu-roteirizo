# Requisitos implementados

<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->

| ID | Tipo | Enunciado | Prioridade | Tarefas |
|---|---|---|---|---|
| `RF-20` | RF | Permitir alternar entre a sequencia Original e Meu roteiro; quando o roteiro for importado sem romaneio, Original fica indisponivel. | essencial | TASK-RF-013 |
| `RF-34` | RF | Oferecer o botao Auto-roteirizar sobre um motor local testavel sem UI. O padrao Menos conversoes combina distancia e penalidade D3 com peso de 400m. O motor escolhe paradas do veiculo em pontos livres das ruas, independentes dos enderecos, agrupa entregas dentro do raio geometrico da ancora e devolve roteiro editavel com caminhos de veiculo e circuitos a pe coerentes. | importante | TASK-RF-029, TASK-RF-030, TASK-RF-031, TASK-RF-032, TASK-RF-033, TASK-RF-034, TASK-SPIKE-001, TASK-TEST-004, TASK-SPIKE-002, TASK-RF-049, TASK-RF-050, TASK-RF-051, TASK-RF-052, TASK-RF-053, TASK-RF-054, TASK-RF-055, TASK-RF-056, TASK-RF-057, TASK-RF-058, TASK-RF-012 |
| `RF-36` | RF | Exportar e importar Roteiro em JSON para compartilhar ou continuar em outro dispositivo. | importante | TASK-RF-013, TASK-BG-031 |
| `RF-44` | RF | A tela inicial deve listar romaneios salvos com cards tipados, roteiros vinculados e atalho para abrir o mapa em Meu roteiro. | importante | TASK-RF-013, TASK-RF-028 |
| `RN-15` | RN | Pn/En representa a nova ordem do Meu roteiro; Shopee Stop/Sequence permanece como identidade historica da planilha original. | essencial | TASK-RF-013, TASK-RF-024 |
| `RN-21` | RN | Cada rota pode ter no maximo um Roteiro vinculado; roteiro importado sem romaneio vira standalone. | essencial | TASK-RF-013 |
| `RF-50` | RF | Permitir inserir nova parada em posicao arbitraria e reordenar paradas existentes no rascunho do roteiro | importante | TASK-RF-035 |
| `RF-51` | RF | Permitir recomecar rascunho no cabecalho e focar ultima parada ao deletar com rotulo Deletar parada | importante | TASK-RF-036 |
| `RF-52` | RF | Garantir que o ponto semente escolhido pelo usuario seja a ancora e primeiro ponto da parada | importante | TASK-RF-037, TASK-RF-030, TASK-SPIKE-002 |
| `RF-53` | RF | Resumo da parada agrupada com endereco completo do veiculo no titulo e selecao automatica da primeira entrega ao desagrupar | importante | TASK-RF-038 |
| `RF-54` | RF | Nome unico para exportacao de roteiros em JSON composto por data do romaneio, 4 ultimos caracteres do AT e bairro predominante | importante | TASK-RF-039 |
| `RF-55` | RF | Permitir ignorar enderecos perigosos ou fora de rota excluindo-os da conclusao do roteiro e agrupando-os no painel | importante | TASK-RF-040, TASK-RF-042 |
| `RF-56` | RF | Inclusao do ponto inicial na malha viaria do mapa para roteirizacao completa ate a primeira parada | importante | TASK-RF-041 |
| `RF-57` | RF | Alternar o tracado do roteiro no mapa entre rota inteira e trecho da parada selecionada, com passagens repetidas distinguiveis por acumulo de opacidade | importante | TASK-RF-043 |
| `RF-58` | RF | Navegar entre paradas firmadas do Meu roteiro com avancar/retroceder ciclico no cabecalho do painel | importante | TASK-RF-044 |
| `RF-59` | RF | Exibir a distancia de deslocamento entre paradas consecutivas na lista completa do roteiro | importante | TASK-RF-045 |
| `RN-23` | RN | A parada padrao do veiculo fica na via em frente ao pino de cada endereco, por projecao geometrica; o planejamento considera possivel parar junto a qualquer endereco e nao procura vaga, permissao nem disponibilidade de estacionamento. | essencial | TASK-BG-016, TASK-BG-022, TASK-BG-035 |
| `RF-60` | RF | Ordenar a lista de romaneios salvos do uso mais recente para o mais antigo, independente da data de importacao | importante | TASK-RF-046, TASK-RF-048 |
| `RF-61` | RF | Guardar o resumo de cada roteiro salvo (paradas, km do veiculo, km a pe, tempo total e progresso de construcao) para exibir e comparar roteiros na lista de romaneios salvos | importante | TASK-RF-047, TASK-RF-048 |
| `RF-62` | RF | Exibir em cada rota da lista de romaneios salvos o nome do bairro com mais entregas, sem a contagem, reaproveitando o calculo de bairros do Sumario | desejavel | TASK-RF-048 |
| `RF-63` | RF | Pesquisar romaneios salvos por nome da rota ou codigo AT, mostrando dentro de cada card apenas as rotas correspondentes (X de N rotas) | importante | TASK-REF-013, TASK-RF-048 |
| `RF-64` | RF | Comparar no laboratório receitas individuais e agrupadas sobre romaneios brutos e roteiros humanos completos ou parciais, com fórmulas extensíveis, parâmetros editáveis e explicação das estratégias | importante | TASK-BG-025, TASK-BG-026, TASK-BG-027, TASK-RF-061, TASK-RF-062, TASK-RF-063, TASK-RF-064, TASK-RF-074, TASK-RF-065, TASK-RF-066, TASK-RF-067, TASK-RF-068, TASK-RF-069, TASK-RF-070, TASK-RF-071, TASK-RF-075, TASK-RF-072, TASK-RF-076, TASK-RF-077, TASK-RF-078, TASK-BG-029, TASK-BG-030, TASK-BG-032, TASK-BG-033, TASK-BG-028, TASK-RF-059, TASK-BG-035, TASK-BG-038, TASK-BG-040, TASK-BG-041, TASK-BG-050, TASK-BG-036, TASK-RF-087, TASK-RF-088, TASK-RF-089, TASK-RF-090, TASK-RF-086, TASK-BG-039, TASK-BG-048, TASK-BG-051, TASK-RF-080, TASK-RF-060, TASK-RF-079, TASK-RF-073, TASK-BG-042, TASK-BG-045, TASK-BG-043, TASK-BG-046, TASK-BG-052, TASK-BG-053, TASK-BG-054, TASK-BG-055, TASK-BG-056, TASK-BG-057, TASK-BG-049, TASK-BG-058, TASK-BG-047, TASK-BG-061, TASK-BG-065, TASK-BG-066, TASK-BG-067, TASK-BG-069, TASK-BG-068, TASK-BG-070, TASK-BG-063, TASK-BG-062 |
| `RF-65` | RF | Explicar receitas e pesos da avaliação do laboratório em português com ajuda acessível e bloqueio de pesos inválidos | importante | TASK-RF-060 |
| `RF-66` | RF | Exibir circuitos pedestres sobre calçadas aproximadas com travessias explícitas entre lados e em interseções | importante | TASK-RF-079 |
| `RF-67` | RF | Comparar tentativas do laboratório por tempo total completo e modalidade com referência visual independente | importante | TASK-RF-073 |
| `RF-69` | RF | Criar no laboratório romaneios de teste nomeados, exportados como romaneio bruto importável no laboratório e no app normal | importante | TASK-RF-082, TASK-TEST-007 |
| `RF-70` | RF | Penalizar semáforos e travessias no custo de trajeto usado pelos algoritmos do laboratório, para veículo e pedestre | importante | TASK-RF-083, TASK-RF-091, TASK-RF-101, TASK-SPIKE-004, TASK-SPIKE-006 |
| `RF-71` | RF | Usar o Valhalla local como motor de rotas do laboratório, selecionável na bancada, com volta ao motor local quando indisponível | importante | TASK-RF-084, TASK-BG-038, TASK-BG-040, TASK-BG-041, TASK-BG-050, TASK-BG-036, TASK-BG-039, TASK-BG-061, TASK-BG-065, TASK-BG-066, TASK-BG-067, TASK-BG-069, TASK-BG-068, TASK-BG-070, TASK-BG-063, TASK-BG-062 |
| `RF-72` | RF | Medir em tempo real a distância em linha reta entre o último ponto criado e o cursor no mapa durante a criação do romaneio | importante | TASK-RF-102, TASK-RF-106, TASK-RF-107, TASK-RF-108, TASK-RF-109, TASK-RF-110 |
| `RF-73` | RF | Registrar tempos observados de percursos veiculares no Laboratório | importante | TASK-RF-103 |
| `RF-74` | RF | Comparar previsões do Laboratório com tempos observados | importante | TASK-RF-104 |
| `RF-75` | RF | Calcular referência cinemática e velocidades equivalentes no inspetor do Laboratório | importante | TASK-RF-105 |
| `RF-76` | RF | Exibir comparativo pedestre de referencia e overhead veicular na inspecao de trechos | importante | TASK-RF-111 |
| `RF-77` | RF | Copiar comando CLI de malha local na interface do laboratório | desejavel | TASK-RF-112, TASK-BG-096, TASK-BG-097 |
| `RF-78` | RF | Roteirização manual por gestos no Meu roteiro: laço livre para agrupar e cursor em trilho rígido na via | importante | TASK-RF-114, TASK-RF-115, TASK-RF-116, TASK-RF-113 |
| `RF-79` | RF | Modo exclusivo de roteirização por gestos, grupos cromáticos neutros e fluidez em cruzamentos | importante | TASK-RF-118, TASK-RF-119, TASK-RF-120, TASK-RF-117 |
| `RF-80` | RF | Configuração persistida de modo, navegação de câmera e completude na roteirização por gestos | importante | TASK-RF-122, TASK-RF-123, TASK-RF-124, TASK-RF-121, TASK-RF-125 |
