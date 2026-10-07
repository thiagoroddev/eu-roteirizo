# Reserva

<!-- Gerado por `node mentor.mjs gerar`. Nao edite a mao: a proxima geracao sobrescreve. -->

> Lembretes sem compromisso. Nao entram no contexto: puxe com `mentor task puxar <ID>`.
> Requisito pendente nao precisa de tarefa aqui: `requisitos/pendentes.md` ja e o lembrete dele.

| ID | Titulo | Fatia | Tipo | Valor | Esforco H/IA | Origem |
|---|---|---|---|---|---|---|
| `TASK-BG-019` | Respeitar as restricoes de conversao do OSM (no_* e only_*) no roteamento veicular | - | BG | importante | M/G | titulo-autossuficiente |
| `TASK-BG-020` | Sumario carregar a malha viaria com o ponto inicial, igual ao mapa | - | BG | importante | P/P | titulo-autossuficiente |
| `TASK-BG-039` | Laboratorio: logs dos cards e dossie com a caminhada de cada parada (endereco por endereco, distancia, tempo e vias), totais de veiculo e de caminhada corretos e trechos identificados pela parada | - | BG | importante | M/M | RF-71,RF-64 |
| `TASK-BG-044` | Laboratorio: construtores de rota sobre paradas ignoram a partida independente do veiculo e comecam pela primeira parada da lista (stopConstructors.ts usa stops[0]); no romaneio 06-07-2026 o vizinho mais proximo foi a 1,01 km com outra parada a 133 m da partida, e o 2-opt herdou o inicio | - | BG | importante | P/P | titulo-autossuficiente |
| `TASK-BG-047` | Laboratorio: receita Vizinho Mais Proximo sobre Paradas ignora o ponto de partida do veiculo e comeca na primeira parada do agrupamento (stops[0], ordem da planilha); o 2-opt herda o roteiro. Rodada de teste no Valhalla: 1a parada a 386 m com outra a 117 m do veiculo; 1,26 km contra 820 m da Insercao | - | BG | importante | P/P | RF-64 |
| `TASK-BG-048` | Laboratorio no motor Valhalla: opcoes descartadas pela malha viaria (pontilhado roxo) aparecem em linha reta porque a matriz do veiculo nao tem tracado; ValhallaRoadProvider.prepararRotas existe desde a TASK-RF-084 mas nunca e chamado (no A* funciona) | - | BG | importante | P/M | RF-64 |
| `TASK-BG-051` | Separar marcadores sobrepostos no mapa do roteiro, Original e laboratorio: manter acesso individual a cada endereco, distinguir deslocamento visual do pino real e oferecer lista completa e alternativa para densidade extrema, preservando paradas e escopos de pacotes do Original; planejar em fatias antes de executar | - | BG | importante | M/XG | RF-64 |
| `TASK-BG-059` | Lista detalhada das linhas sem localizacao (endereco como escrito, rastreio e motivo: sem coordenada, invalida, fora da area), com os quatro estados, acessivel pelo aviso no mapa (Original e Meu roteiro), no Sumario e no laboratorio; adiada da F4b (TASK-BG-057) da BG-049 porque o caso nunca ocorreu nos 32 romaneios conhecidos | - | BG | importante | P/M | titulo-autossuficiente |
| `TASK-CHORE-008` | Remover service worker legado public/sw.js | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-009` | Comprimir capturas de docs/imagens | - | CHORE | desejavel | P/P | titulo-autossuficiente |
| `TASK-CHORE-045` | Passar o Worker de tiles do Cloudflare (infra/cloudflare-tile-worker/worker.js) para TypeScript com @cloudflare/workers-types, dentro do typecheck e do lint, conferindo o deploy | - | CHORE | importante | P/P | titulo-autossuficiente |
| `TASK-CHORE-046` | Lint com tipos: avaliar typescript-eslint recommendedTypeChecked (promessa sem tratamento, acesso inseguro a JSON) e corrigir ou catracar a leva inicial de avisos | - | CHORE | importante | P/M | titulo-autossuficiente |
| `TASK-CHORE-047` | Melhorias do mentor (epico): dever de ponderar no nucleo, posse do slot de execucao fora dos arquivos versionados, revisao de task antes do Portao 2 e rascunhos organizados por tipo | epico, 5 fatias | CHORE | importante | G/G | titulo-autossuficiente |
| `TASK-CHORE-048` | Dever de ponderar tudo: reescrever o principio 8 do nucleo (antes O dever de contrariar) e a frase de hipotese do paragrafo 2, com avaliacao obrigatoria desde pedidos curtos e exposicao proporcional ao risco | 1/5 de TASK-CHORE-047 | CHORE | importante | P/P | titulo-autossuficiente |
| `TASK-CHORE-049` | Posse do slot de execucao fora dos arquivos versionados: reserva local atomica por tarefa e por worktree no diretorio git comum, liberada na pausa sem commit, com migracao e recuperacao explicitas | 2/5 de TASK-CHORE-047 | CHORE | importante | M/G | titulo-autossuficiente |
| `TASK-CHORE-050` | Revisao de task, comando e pacote: task revisar com escopo no diff da tarefa, camada mecanica so nas linhas adicionadas e carregamento das habilidades do mentor e dos padroes de stack das areas e ferramentas que a tarefa tocou | 3/5 de TASK-CHORE-047 | CHORE | importante | M/M | titulo-autossuficiente |
| `TASK-CHORE-051` | Revisao de task, registro e trava: task revisar --registrar grava ate 5 achados com o digest do diff como evidencia, e o finalizar avisa em prototipo e barra em estrito sem revisao ou com revisao vencida | 4/5 de TASK-CHORE-047 | CHORE | importante | P/M | titulo-autossuficiente |
| `TASK-CHORE-052` | Rascunhos organizados por tipo: estrutura de pastas em docs-mentor/rascunhos (analises, planejamentos, ideias, decisoes, design, negocio, mentor, anexos, outros), anotar e init criando no lugar certo, doctor avisando rascunho solto, e os rascunhos existentes movidos com as referencias atualizadas | 5/5 de TASK-CHORE-047 | CHORE | importante | P/M | titulo-autossuficiente |
| `TASK-DOC-005` | Decidir destino do status Carregando ruas do grafo OSM | - | DOC | desejavel | P/P | titulo-autossuficiente |
| `TASK-DOC-006` | Aplicar correcoes de custo e backend do plano de infraestrutura | - | DOC | importante | P/M | titulo-autossuficiente |
| `TASK-DOC-008` | Resolver divergencia entre UI_LABELS.SUMMARY.VIEW_MAP e texto renderizado | - | DOC | desejavel | P/P | titulo-autossuficiente |
| `TASK-DOC-011` | Atualizar o RF-57 para o que a TASK-RF-043 entregou (tracado do veiculo por perna, translucido, com rua repetida entre pernas mais escura e destaque da perna que sai da parada selecionada, no lugar da alternancia entre rota inteira e trecho) e propor os criterios de aceite do RF-57 e do RF-59 com os testes da TASK-RF-043 e da TASK-RF-045 | - | DOC | importante | P/P | AUD-004-B01 |
| `TASK-DOC-012` | Escrever os padroes de stack que faltam e sao usados no codigo (React, TypeScript, Leaflet/react-leaflet, idb/IndexedDB, Vitest + Testing Library) e trocar a dispensa generica das outras ferramentas por motivo concreto, para a revisao de task conferir o padrao do projeto e nao o gosto do modelo | - | DOC | importante | M/M | titulo-autossuficiente |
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
