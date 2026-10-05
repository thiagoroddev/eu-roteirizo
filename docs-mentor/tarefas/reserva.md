# Reserva

<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->

> Lembretes sem compromisso. Nao entram no contexto: puxe com `mentor task puxar <ID>`.
> Requisito pendente nao precisa de tarefa aqui: `requisitos/pendentes.md` ja e o lembrete dele.

| ID | Titulo | Fatia | Tipo | Valor | Esforco H/IA | Origem |
|---|---|---|---|---|---|---|
| `TASK-BG-019` | Respeitar as restricoes de conversao do OSM (no_* e only_*) no roteamento veicular | - | BG | importante | M/G | titulo-autossuficiente |
| `TASK-BG-020` | Sumario carregar a malha viaria com o ponto inicial, igual ao mapa | - | BG | importante | P/P | titulo-autossuficiente |
| `TASK-BG-036` | Laboratorio no motor Valhalla: caminhada tracada pelas ruas e distancia a pe coerente com o tracado nos calculos, cards, log e dossie | epico, 2 fatias | BG | importante | M/M | RF-71,RF-64 |
| `TASK-BG-039` | Laboratorio: logs dos cards e dossie com a caminhada de cada parada (endereco por endereco, distancia, tempo e vias), totais de veiculo e de caminhada corretos e trechos identificados pela parada | 2/9 de TASK-BG-036 | BG | importante | M/M | RF-71,RF-64 |
| `TASK-BG-047` | Laboratorio: receita Vizinho Mais Proximo sobre Paradas ignora o ponto de partida do veiculo e comeca na primeira parada do agrupamento (stops[0], ordem da planilha); o 2-opt herda o roteiro. Rodada de teste no Valhalla: 1a parada a 386 m com outra a 117 m do veiculo; 1,26 km contra 820 m da Insercao | - | BG | importante | P/P | RF-64 |
| `TASK-BG-048` | Laboratorio no motor Valhalla: opcoes descartadas pela malha viaria (pontilhado roxo) aparecem em linha reta porque a matriz do veiculo nao tem tracado; ValhallaRoadProvider.prepararRotas existe desde a TASK-RF-084 mas nunca e chamado (no A* funciona) | - | BG | importante | P/M | RF-64 |
| `TASK-BG-049` | Regra unica de endereco no app (roteiro e Original) e no laboratorio: mesmo nome de rua e numero vira um endereco so, sem excecao de tipo ou distancia; o pino do endereco e o de mais pacotes (desempate: tem comercial, depois tem residencial); tempo de entrega pelo endereco e pelos pacotes, nao pela coordenada (residencial e sem tipo: tempo completo no 1o pacote e adicional nos extras; comercial: tempo completo por complemento e adicional nos extras do mesmo complemento). Hoje o roteiro do app conta 56 enderecos por coordenada, o mapa Original junta predio so dentro da parada da planilha pelo pino da 1a linha e o lab junta tudo pelo pino da 1a linha (52); a referencia humana sai Invalida e o atendimento diverge | - | BG | importante | M/G | RF-64 |
| `TASK-BG-050` | Laboratorio: caminhada do app e do lab medida de formas diferentes. Mesmo roteiro (Minha rota, 06-07-2026) na mesma malha A*: app 3,54 km (circuito pela rede pedestre ate cada pino) contra lab 3,28 km (rede ate a frente do endereco + trecho final reto ida e volta); no plano do experimento do lab a diferenca vira +24% (4,21 contra 3,40 km). Explicar a diferenca trecho a trecho e decidir a medida unica | 9/9 de TASK-BG-036 | BG | importante | M/M | RF-71,RF-64 |
| `TASK-CHORE-008` | Remover service worker legado public/sw.js | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-009` | Comprimir capturas de docs/imagens | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-023` | Atualizar esbuild para corrigir GHSA-g7r4-m6w7-qqqr (leitura de arquivo pelo servidor de desenvolvimento no Windows) | - | CHORE | importante | P/P | titulo-autossuficiente |
| `TASK-CHORE-041` | Seguranca: npm audit acusa 5 vulnerabilidades altas (braces, micromatch, fast-glob e chokidar via tailwindcss 3) e 1 baixa (esbuild) e deixa a esteira vermelha; corrigir sem quebrar o visual | - | CHORE | importante | M/M | titulo-autossuficiente |
| `TASK-DOC-005` | Decidir destino do status Carregando ruas do grafo OSM | - | DOC | desejavel | P/P | titulo-autossuficiente |
| `TASK-DOC-006` | Aplicar correcoes de custo e backend do plano de infraestrutura | - | DOC | importante | P/M | titulo-autossuficiente |
| `TASK-DOC-008` | Resolver divergencia entre UI_LABELS.SUMMARY.VIEW_MAP e texto renderizado | - | DOC | desejavel | P/P | titulo-autossuficiente |
| `TASK-DOC-011` | Atualizar o RF-57 para o que a TASK-RF-043 entregou (tracado do veiculo por perna, translucido, com rua repetida entre pernas mais escura e destaque da perna que sai da parada selecionada, no lugar da alternancia entre rota inteira e trecho) e propor os criterios de aceite do RF-57 e do RF-59 com os testes da TASK-RF-043 e da TASK-RF-045 | - | DOC | importante | P/P | AUD-004-B01 |
| `TASK-REF-014` | Ajustar radius do tema para 0.5rem conforme neonflux | - | REF | desejavel | P/P | titulo-autossuficiente |
| `TASK-REF-020` | Redesenhar os enderecos da parada em cards aninhados (StopItemRow/StopItemDetail, usados em Ver detalhes, Ver parada e modo Original), no layout do Stitch aplicado na TASK-RF-045: card por endereco com ordinal, complemento em destaque, rotulo e codigo SPX, tipo e Abrir no Maps, com tokens do tema | - | REF | desejavel | M/G | titulo-autossuficiente |
| `TASK-RF-009` | Modo execucao do Meu roteiro | epico, 5 fatias | RF | critico | XG/XG | RF-37, RF-47, RF-48, RF-49, RN-22 |
| `TASK-RF-024` | [fatia de TASK-RF-009] Modelo e persistencia da execucao | 1/5 de TASK-RF-009 | RF | critico | M/G | RF-37, RN-22 |
| `TASK-RF-025` | [fatia de TASK-RF-009] Shell de execucao e roteiro somente leitura | 2/5 de TASK-RF-009 | RF | critico | M/M | RF-37, RF-33, RN-22 |
| `TASK-RF-026` | [fatia de TASK-RF-009] Marcacao de entrega, insucesso e desfazer | 3/5 de TASK-RF-009 | RF | critico | M/M | RF-37, RF-48, RN-22 |
| `TASK-RF-027` | [fatia de TASK-RF-009] Status visual da execucao no mapa | 4/5 de TASK-RF-009 | RF | critico | P/M | RF-37 |
| `TASK-RF-028` | [fatia de TASK-RF-009] Sumario, retomada e modo lista da execucao | 5/5 de TASK-RF-009 | RF | critico | M/M | RF-37, RF-47, RF-49 |
| `TASK-RF-029` | Auto-roteirizacao por menor numero de conversoes | epico, 5 fatias | RF | importante | XG/XG | RF-34 |
| `TASK-RF-031` | Calcular caminhos e ordenar paradas com custo de conversao | 2/6 de TASK-RF-029 | RF | importante | M/G | RF-34 |
| `TASK-RF-032` | Montar o roteiro automatico completo e tratar trechos inviaveis | 3/6 de TASK-RF-029 | RF | importante | M/G | RF-34 |
| `TASK-RF-033` | Adicionar botao Auto-roteirizar e validar a experiencia no celular | 4/6 de TASK-RF-029 | RF | importante | M/G | RF-34 |
| `TASK-RF-034` | Integrar o motor em worker e preservar o roteiro editavel | 5/6 de TASK-RF-029 | RF | importante | M/G | RF-34 |
| `TASK-RF-080` | Registrar observações hipóteses e resultados de estudos do laboratório | - | RF | importante | M/G | RF-64 |
| `TASK-RF-081` | Identificar a troca de fórmula e desenhar o raio das paradas no mapa do laboratório | - | RF | importante | P/P | RF-68 |
| `TASK-TEST-002` | Testar zoom minimo do mapa para detalhe de rua a pe | - | TEST | importante | P/M | RNF-15 |
| `TASK-TEST-004` | Validar o motor com corpus sintetico e romaneios reais locais | 6/6 de TASK-RF-029 | TEST | importante | M/G | RF-34 |
| `TASK-TEST-005` | Cobrir na INV-001 todo exportador de roteiro importavel do laboratorio, a comecar pelo gerador de roteiro ficticio (gerar-roteiro-classificacao.ts), que nao tem teste de contrato nem entrada em laboratorio.artefatos_importaveis | - | TEST | importante | P/P | AUD-003-R04 |
| `TASK-TEST-006` | Prender em teste a folga de desempate de 10 m (ADDRESS_STREET_TIE_METERS) da parada padrao do veiculo, com casos logo abaixo e logo acima do limite | - | TEST | importante | P/P | AUD-003-R06 |
