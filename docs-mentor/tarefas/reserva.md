# Reserva

<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->

> Lembretes sem compromisso. Nao entram no contexto: puxe com `mentor task puxar <ID>`.
> Requisito pendente nao precisa de tarefa aqui: `requisitos/pendentes.md` ja e o lembrete dele.

| ID | Titulo | Fatia | Tipo | Valor | Esforco H/IA | Origem |
|---|---|---|---|---|---|---|
| `TASK-BG-019` | Respeitar as restricoes de conversao do OSM (no_* e only_*) no roteamento veicular | - | BG | importante | M/G | titulo-autossuficiente |
| `TASK-BG-020` | Sumario carregar a malha viaria com o ponto inicial, igual ao mapa | - | BG | importante | P/P | titulo-autossuficiente |
| `TASK-BG-025` | Registrar proveniência dos caminhos e estimativas | 1/19 de TASK-RF-059 | BG | importante | P/G | RF-64 |
| `TASK-BG-026` | Separar validade cobertura e elegibilidade das tentativas | 2/19 de TASK-RF-059 | BG | importante | M/G | RF-64 |
| `TASK-BG-027` | Reconciliar relatórios com o snapshot executado | 3/19 de TASK-RF-059 | BG | importante | M/G | RF-64 |
| `TASK-CHORE-008` | Remover service worker legado public/sw.js | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-009` | Comprimir capturas de docs/imagens | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-023` | Atualizar esbuild para corrigir GHSA-g7r4-m6w7-qqqr (leitura de arquivo pelo servidor de desenvolvimento no Windows) | - | CHORE | importante | P/P | titulo-autossuficiente |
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
| `TASK-RF-059` | Evoluir o laboratório para comparar receitas individuais e agrupadas sobre romaneios brutos e referências humanas completas ou parciais | epico, 18 fatias | RF | importante | G/XG | RF-64 |
| `TASK-RF-061` | Preservar domínio de paradas e referência humana completa ou parcial | 5/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-062` | Derivar recortes comparáveis sem alterar a referência humana | 6/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-063` | Avaliar caminhada atendimento e custos das paradas agrupadas | 7/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-064` | Definir métricas extensíveis e fórmulas com ativação por termo | 8/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-065` | Compor agrupamento inicial configurável com as receitas | 9/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-066` | Aplicar objetivo efetivo nos construtores sobre paradas | 10/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-067` | Refinar sequências dirigidas de paradas pelo objetivo comum | 11/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-068` | Persistir pacotes configurações e resultados versionados do laboratório | 12/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-069` | Executar receitas configuráveis com paridade entre Worker e CLI | 13/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-070` | Controlar orçamento progresso e cancelamento durante preparação e busca | 14/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-071` | Integrar editor de fórmulas e controles executáveis de agrupamento | 15/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-072` | Inspecionar grupos e exportar dossiê reconciliado | 16/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-073` | Estudar referências humanas e comparar vencedores por modalidade | 17/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-074` | Adaptar algoritmos em receitas com custos pedestres completos e compatibilidade validada | 18/19 de TASK-RF-059 | RF | importante | M/G | RF-64 |
| `TASK-RF-075` | Exibir compatibilidade efetiva das receitas e preservar selecao por modalidade | 19/19 de TASK-RF-059 | RF | importante | P/G | RF-64 |
| `TASK-TEST-002` | Testar zoom minimo do mapa para detalhe de rua a pe | - | TEST | importante | P/M | RNF-15 |
| `TASK-TEST-004` | Validar o motor com corpus sintetico e romaneios reais locais | 6/6 de TASK-RF-029 | TEST | importante | M/G | RF-34 |
| `TASK-TEST-005` | Cobrir na INV-001 todo exportador de roteiro importavel do laboratorio, a comecar pelo gerador de roteiro ficticio (gerar-roteiro-classificacao.ts), que nao tem teste de contrato nem entrada em laboratorio.artefatos_importaveis | - | TEST | importante | P/P | AUD-003-R04 |
| `TASK-TEST-006` | Prender em teste a folga de desempate de 10 m (ADDRESS_STREET_TIE_METERS) da parada padrao do veiculo, com casos logo abaixo e logo acima do limite | - | TEST | importante | P/P | AUD-003-R06 |
