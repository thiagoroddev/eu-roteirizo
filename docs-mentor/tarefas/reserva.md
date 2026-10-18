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
| `TASK-BG-086` | Laboratório: calibrar com o operador a folga de cruzamento da receita Âncoras na Rota do Operador (junctionClearanceMeters = 8 m é estimativa; as âncoras dele ficaram a 10-17 m do nó) com romaneios de teste de âncora perto da esquina | - | BG | desejavel | M/P | titulo-autossuficiente |
| `TASK-BG-091` | Laboratorio: trecho de veiculo sem caminho na malha (tracejado no mapa, estimativa urbana) entre paradas proximas ao Jardim de Alah; visto na receita Ancoras na Rota do Operador com malha em cache de 855 nos (16/10/26); descobrir se a ancora caiu fora da malha de carro, se a malha em cache nao cobre a area ou se o map matching liga a ponta errada | - | BG | importante | P/M | titulo-autossuficiente |
| `TASK-BG-094` | Laboratório: a seção 2.2 do dossiê (core/exportReport.ts) diz sempre 'Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x)', mas desde a TASK-BG-093, com malha OSM, par sem caminho não é estimado e a tentativa falha com o motivo; a estimativa (linha reta x 1,35) só vale sem malha (provedor sintético). A linha passa a dizer o que a rodada usou: com malha, sem estimativa; sem malha, estimativa geodésica x 1,35 | - | BG | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-008` | Remover service worker legado public/sw.js | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-009` | Comprimir capturas de docs/imagens | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-045` | Passar o Worker de tiles do Cloudflare (infra/cloudflare-tile-worker/worker.js) para TypeScript com @cloudflare/workers-types, dentro do typecheck e do lint, conferindo o deploy | - | CHORE | importante | P/P | titulo-autossuficiente |
| `TASK-CHORE-046` | Lint com tipos: avaliar typescript-eslint recommendedTypeChecked (promessa sem tratamento, acesso inseguro a JSON) e corrigir ou catracar a leva inicial de avisos | - | CHORE | importante | P/M | titulo-autossuficiente |
| `TASK-CHORE-072` | Mentor: task revisar recorta o escopo pela base da RF-091 (baseDoEscopoDaTarefa) depois de integrar a main no ramo; achado da TASK-CHORE-060, que listou 1.492 arquivos de outras tarefas | - | CHORE | importante | P/P | titulo-autossuficiente |
| `TASK-CHORE-074` | Mentor: task iniciar nomeia o que carregar (processos/tarefa.md, processos/planejamento.md, skill planejamento; estado da arte em G/XG) e a narrativa nasce com o bloco do plano (mentor:plano) e as secoes do processo marcadas PREENCHER, para o verificar barrar plano fora do formato; visto em 16/10/26 nas BG-087, BG-085 e BG-088 | - | CHORE | importante | P/M | titulo-autossuficiente |
| `TASK-CHORE-075` | Mentor: o task finalizar avança a main na pasta principal mas não reinstala dependências; quando o intervalo integrado muda o package-lock.json, rodar npm ci na pasta principal (ou avisar com o comando, se houver laboratório ou servidor rodando dela), porque o node_modules da pasta principal ficou de 07/10 a 17/10/26 sem o tsx declarado desde a TASK-RF-094 e o npm run lab:malha-local falhava com 'tsx: not found'; corrigir em .mentor/ e registrar em docs-mentor/melhorias-do-pacote.md | - | CHORE | importante | P/P | titulo-autossuficiente |
| `TASK-CHORE-076` | Atualizar mentor-agent para v0.17.0 e retirar as correcoes locais que a versao trouxe | - | CHORE | importante | M/M | titulo-autossuficiente |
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
| `TASK-RF-105` | Calcular referência cinemática e equivalências no inspetor do Lab | - | RF | importante | M/G | RF-75 |
| `TASK-RNF-001` | Logs estruturados com pino (RNF-21): ADR da adocao (confirmar redact no build de navegador, uso no Worker do Cloudflare e peso no PWA), modulo src/utils/logger.ts com categorias e serializadores sem dado pessoal, ESLint no-console com catraca, migracao dos fluxos de importacao, armazenamento, migracao de endereco e laboratorio, e fim do log do nome do arquivo do romaneio (useRouteUploader) | - | RNF | importante | M/G | RNF-21 |
| `TASK-TEST-002` | Testar zoom minimo do mapa para detalhe de rua a pe | - | TEST | importante | P/M | RNF-15 |
| `TASK-TEST-004` | Validar o motor com corpus sintetico e romaneios reais locais | 6/6 de TASK-RF-029 | TEST | importante | M/G | RF-34 |
| `TASK-TEST-005` | Cobrir na INV-001 todo exportador de roteiro importavel do laboratorio, a comecar pelo gerador de roteiro ficticio (gerar-roteiro-classificacao.ts), que nao tem teste de contrato nem entrada em laboratorio.artefatos_importaveis | - | TEST | importante | P/P | AUD-003-R04 |
| `TASK-TEST-006` | Prender em teste a folga de desempate de 10 m (ADDRESS_STREET_TIE_METERS) da parada padrao do veiculo, com casos logo abaixo e logo acima do limite | - | TEST | importante | P/P | AUD-003-R06 |
