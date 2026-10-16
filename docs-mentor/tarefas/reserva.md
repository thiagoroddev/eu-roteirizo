# Reserva

<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->

> Lembretes sem compromisso. Nao entram no contexto: puxe com `mentor task puxar <ID>`.
> Requisito pendente nao precisa de tarefa aqui: `requisitos/pendentes.md` ja e o lembrete dele.

| ID | Titulo | Fatia | Tipo | Valor | Esforco H/IA | Origem |
|---|---|---|---|---|---|---|
| `TASK-BG-020` | Sumario carregar a malha viaria com o ponto inicial, igual ao mapa | - | BG | importante | P/P | titulo-autossuficiente |
| `TASK-BG-039` | Laboratorio: vocabulario unico de parada, endereco, entrega e pacote no cabecalho, editor do romaneio, escopo de comparacao, tabela e dossie | - | BG | importante | M/M | RF-71,RF-64 |
| `TASK-BG-048` | Laboratorio no motor Valhalla: opcoes descartadas pela malha viaria (pontilhado roxo) aparecem em linha reta porque a matriz do veiculo nao tem tracado; ValhallaRoadProvider.prepararRotas existe desde a TASK-RF-084 mas nunca e chamado (no A* funciona) | - | BG | importante | P/M | RF-64 |
| `TASK-BG-051` | Separar marcadores sobrepostos no mapa do roteiro, Original e laboratorio: manter acesso individual a cada endereco, distinguir deslocamento visual do pino real e oferecer lista completa e alternativa para densidade extrema, preservando paradas e escopos de pacotes do Original; planejar em fatias antes de executar | - | BG | importante | M/XG | RF-64 |
| `TASK-BG-059` | Lista detalhada das linhas sem localizacao (endereco como escrito, rastreio e motivo: sem coordenada, invalida, fora da area), com os quatro estados, acessivel pelo aviso no mapa (Original e Meu roteiro), no Sumario e no laboratorio; adiada da F4b (TASK-BG-057) da BG-049 porque o caso nunca ocorreu nos 32 romaneios conhecidos | - | BG | importante | P/M | titulo-autossuficiente |
| `TASK-BG-075` | Automatizar campanhas científicas do laboratório: gerar romaneios, executar receitas e motores com evidência ao vivo, auditar matrizes e detectar falhas de integridade, qualidade e eficiência | epico, 1 fatias | BG | importante | M/XG | titulo-autossuficiente |
| `TASK-BG-076` | Honrar a fórmula efetiva e a telemetria de orçamento no OR-Tools | 1/9 de TASK-BG-075 | BG | importante | G/G | titulo-autossuficiente |
| `TASK-BG-084` | Laboratório: reaproveitar a malha OSM em cache quando a área guardada contém a pedida (src/services/graphCache.ts guarda pelo bbox exato e baixa da Overpass a cada romaneio), guardar junto os semáforos do A* por tempo, e botões para salvar a malha da rodada em arquivo e carregar a malha de um arquivo no formato eu-roteirizo/routing-graph-snapshot/v1 (coords, adj, turnRestrictions e perfil com premissas, custos de tempo e semáforos), para calcular sem a Overpass; o botão novo não pode se chamar 'Baixar Malha OSM', nome já usado pelo botão que tenta a Overpass de novo no modo sintético (RunControls.tsx) | - | BG | importante | M/M | titulo-autossuficiente |
| `TASK-BG-085` | Laboratório: avaliar a sequência de paradas no A* por tempo mantendo a direção de chegada entre pernas; hoje cada perna começa sem aresta anterior e a conversão ou restrição na saída de uma parada pode sumir ou ser mal cobrada; afeta a receita Âncoras na Rota do Operador (ideia no registro docs-mentor/rascunhos/planejamentos/2026-10-15--registro-task-bg-081/README.md) | - | BG | importante | M/G | titulo-autossuficiente |
| `TASK-BG-086` | Laboratório: calibrar com o operador a folga de cruzamento da receita Âncoras na Rota do Operador (junctionClearanceMeters = 8 m é estimativa; as âncoras dele ficaram a 10-17 m do nó) com romaneios de teste de âncora perto da esquina | - | BG | desejavel | M/P | titulo-autossuficiente |
| `TASK-BG-087` | Laboratório: a comparação padrão deve refletir o tempo total do operador; hoje a fórmula Tempo Balanceado pesa a caminhada 1,5 e usa 1,39 m/s do JSON do app, e o operador declarou 1,0 m/s e peso 1; decidir o padrão do ranking e da velocidade a pé | - | BG | importante | P/P | titulo-autossuficiente |
| `TASK-BG-088` | Laboratório: malha OSM local só para os testes, sem Overpass: converter um extrato do OSM guardado no HD (Geofabrik região Sudeste ou recorte do Rio no BBBike) para o formato eu-roteirizo/routing-graph-snapshot/v1 com ruas, mão, restrições de conversão e semáforos, carregável pelo laboratório (TASK-BG-084), para validar a receita Âncoras na Rota do Operador nos romaneios reais de outras áreas além de Ipanema | - | BG | importante | M/M | titulo-autossuficiente |
| `TASK-CHORE-008` | Remover service worker legado public/sw.js | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-009` | Comprimir capturas de docs/imagens | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-045` | Passar o Worker de tiles do Cloudflare (infra/cloudflare-tile-worker/worker.js) para TypeScript com @cloudflare/workers-types, dentro do typecheck e do lint, conferindo o deploy | - | CHORE | importante | P/P | titulo-autossuficiente |
| `TASK-CHORE-046` | Lint com tipos: avaliar typescript-eslint recommendedTypeChecked (promessa sem tratamento, acesso inseguro a JSON) e corrigir ou catracar a leva inicial de avisos | - | CHORE | importante | P/M | titulo-autossuficiente |
| `TASK-CHORE-055` | Evoluir habilidades do Mentor para seguranca, roteirizacao e avaliacao | epico, 1 fatias | CHORE | importante | XG/XG | titulo-autossuficiente |
| `TASK-CHORE-058` | Criar habilidades gerais de seguranca, privacidade e observabilidade | 3/4 de TASK-CHORE-055 | CHORE | importante | M/M | titulo-autossuficiente |
| `TASK-CHORE-060` | Mentor: fechamento encerra o que roda no worktree da tarefa e habilidade de investigacao de solvers de roteirizacao | - | CHORE | importante | M/M | titulo-autossuficiente |
| `TASK-CHORE-064` | Mentor: task iniciar não deve semear plano.restricoes_reavaliadas com todas as restrições de tarefas anteriores marcadas reconfirmada:true; isso infla a regra M3 e exige ADR de tarefa que não reavaliou nada (visto na TASK-BG-065 e na TASK-BG-082, anotado em docs-mentor/melhorias-do-pacote.md); corrigir no .mentor/ e registrar em Corrigidas aqui | - | CHORE | importante | P/M | titulo-autossuficiente |
| `TASK-DOC-005` | Decidir destino do status Carregando ruas do grafo OSM | - | DOC | desejavel | P/P | titulo-autossuficiente |
| `TASK-DOC-006` | Aplicar correcoes de custo e backend do plano de infraestrutura | - | DOC | importante | P/M | titulo-autossuficiente |
| `TASK-DOC-008` | Resolver divergencia entre UI_LABELS.SUMMARY.VIEW_MAP e texto renderizado | - | DOC | desejavel | P/P | titulo-autossuficiente |
| `TASK-DOC-011` | Atualizar o RF-57 para o que a TASK-RF-043 entregou (tracado do veiculo por perna, translucido, com rua repetida entre pernas mais escura e destaque da perna que sai da parada selecionada, no lugar da alternancia entre rota inteira e trecho) e propor os criterios de aceite do RF-57 e do RF-59 com os testes da TASK-RF-043 e da TASK-RF-045 | - | DOC | importante | P/P | AUD-004-B01 |
| `TASK-DOC-013` | ADR: testes automatizados não usam rede real nem serviço externo (restrição reconfirmada em três tarefas, entre elas TASK-RF-097 e TASK-RF-098; a regra M3 do mentor exige ADR na terceira reconfirmação) | - | DOC | desejavel | P/P | titulo-autossuficiente |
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
| `TASK-RNF-001` | Logs estruturados com pino (RNF-21): ADR da adocao (confirmar redact no build de navegador, uso no Worker do Cloudflare e peso no PWA), modulo src/utils/logger.ts com categorias e serializadores sem dado pessoal, ESLint no-console com catraca, migracao dos fluxos de importacao, armazenamento, migracao de endereco e laboratorio, e fim do log do nome do arquivo do romaneio (useRouteUploader) | - | RNF | importante | M/G | RNF-21 |
| `TASK-TEST-002` | Testar zoom minimo do mapa para detalhe de rua a pe | - | TEST | importante | P/M | RNF-15 |
| `TASK-TEST-004` | Validar o motor com corpus sintetico e romaneios reais locais | 6/6 de TASK-RF-029 | TEST | importante | M/G | RF-34 |
| `TASK-TEST-005` | Cobrir na INV-001 todo exportador de roteiro importavel do laboratorio, a comecar pelo gerador de roteiro ficticio (gerar-roteiro-classificacao.ts), que nao tem teste de contrato nem entrada em laboratorio.artefatos_importaveis | - | TEST | importante | P/P | AUD-003-R04 |
| `TASK-TEST-006` | Prender em teste a folga de desempate de 10 m (ADDRESS_STREET_TIE_METERS) da parada padrao do veiculo, com casos logo abaixo e logo acima do limite | - | TEST | importante | P/P | AUD-003-R06 |
