# Reserva

<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->

> Lembretes sem compromisso. Nao entram no contexto: puxe com `mentor task puxar <ID>`.
> Requisito pendente nao precisa de tarefa aqui: `requisitos/pendentes.md` ja e o lembrete dele.

| ID | Titulo | Fatia | Tipo | Valor | Esforco H/IA | Origem |
|---|---|---|---|---|---|---|
| `TASK-BG-019` | Respeitar as restricoes de conversao do OSM (no_* e only_*) no roteamento veicular | - | BG | importante | M/G | titulo-autossuficiente |
| `TASK-BG-020` | Sumario carregar a malha viaria com o ponto inicial, igual ao mapa | - | BG | importante | P/P | titulo-autossuficiente |
| `TASK-BG-036` | Laboratorio no motor Valhalla: caminhada tracada pelas ruas e distancia a pe coerente com o tracado nos calculos, cards, log e dossie | epico, 5 fatias | BG | importante | M/M | RF-71,RF-64 |
| `TASK-BG-039` | Laboratorio: logs dos cards e dossie com a caminhada de cada parada (endereco por endereco, distancia, tempo e vias), totais de veiculo e de caminhada corretos e trechos identificados pela parada | 2/7 de TASK-BG-036 | BG | importante | M/M | RF-71,RF-64 |
| `TASK-BG-040` | Laboratorio no motor Valhalla: tracado e vias do /route pedestre na caminhada e distancia exibida igual a do tracado, com metricas, score e vencedores recalculados no worker e na CLI | 3/7 de TASK-BG-036 | BG | importante | M/G | RF-71,RF-64 |
| `TASK-BG-041` | Laboratorio: acesso a pe da parada unitaria e da entrega individual desenhado pela rede nos motores A* e Valhalla, nao em linha reta | 4/7 de TASK-BG-036 | BG | importante | M/M | RF-71,RF-64 |
| `TASK-BG-043` | Laboratorio: caminhada ate o meio-fio em frente ao endereco e trecho final do meio-fio ao pino contado como caminhada, nos motores A* e Valhalla (sem trecho a pe de 0 m quando a rede encaixa o endereco na ancora) | 6/7 de TASK-BG-036 | BG | importante | M/G | RF-64 |
| `TASK-BG-045` | Laboratorio: bugs que afetam o epico da caminhada; primeiro: limite opcional do card de agrupamento com 0 (ou negativo) vira sem limite no agrupamento e maximo 0 na elegibilidade, deixando todas as receitas inelegiveis; decidir se o maximo de entregas por parada conta enderecos ou entregas no atendimento | 7/7 de TASK-BG-036 | BG | importante | P/M | RF-64 |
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
