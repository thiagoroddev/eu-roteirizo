# TASK-RF-079 · Traçar circuitos pedestres em calçadas aproximadas com continuidade lateral e travessias explícitas

## Portão 1 — Plano técnico integral aprovado

Li o registro e os JSONs das últimas tarefas, especialmente TASK-RF-077 e TASK-RF-078, e conferi o código. A caminhada já acompanha o eixo viário; falta a fatia I2, que deslocará o traçado para as calçadas. O épico ainda tem H2 e I1 pendentes.

Há uma correção importante: esquerda/direita não determina automaticamente par/ímpar. O lado depende da orientação do segmento. Proponho priorizar a posição física do endereço e manter o lado consistente quando o percurso inverter o sentido.

O plano para I2 é:

1. Geometria em metros: deslocar apenas os segmentos viários aproximadamente 3,5 m, tratando curvas, vértices repetidos e retornos sem produzir pontas exageradas.
2. Continuidade: seguir pela mesma calçada entre endereços do mesmo lado. Na troca de lado, inserir uma travessia perpendicular explícita; nas interseções, conectar os trechos com travessias inferidas da malha.
3. Ambiguidade: quando o endereço estiver sobre o eixo, preservar o lado conhecido do circuito; sem referência suficiente, indicar que o lado foi estimado. Não inventar uma associação fixa “ímpar = esquerda”.
4. Proveniência: separar geometria de calçada, travessia e acesso ao endereço. O offset será identificado como aproximação, pois o grafo atual não certifica calçadas ou faixas de pedestres.
5. Compatibilidade: acrescentar geometria de exibição aos segmentos, preservando inicialmente os custos atuais. A penalização temporal de travessias pertence à I1.

Arquivos previstos, dentro de `__utilidades-back-office__/routing-lab/`:

- `providers/sidewalkGeometry.ts` e testes: cálculo geométrico puro.
- `providers/localWalkingProvider.ts` e testes: geração e continuidade do circuito.
- `core/types.ts`: campos opcionais de geometria e travessias.
- `core/evaluateGrouped.test.ts`: retenção desses dados nos resultados.
- `browser/components/LaboratoryMap.tsx` e testes: renderização, foco e identificação da aproximação.

O problema tem nome: parallel line offset. Comparei [Turf lineOffset](https://turfjs.org/docs/api/lineOffset), que resolve o deslocamento mas exige complementar a lógica de lados e travessias, e [Leaflet.PolylineOffset](https://github.com/bbecquet/Leaflet.PolylineOffset), cujo deslocamento em pixels não atende aos 3,5 m. Recomendo um módulo local pequeno, usando as projeções métricas existentes, sem dependência nova.

Aceite: mesmo lado sem cruzamento artificial; lados opostos com travessia transversal; inversão do percurso preservando a calçada física; curvas e esquinas sem diagonais indevidas; circuito fechado; histórico antigo e caminhos estimados funcionando. Aplicarei TDD e os gates declarados. Para conferir no navegador, o roteiro será expandir uma parada, navegar entre endereços e observar esses casos em zoom próximo.

Proporcionalidade: uma fatia Standard, esforço IA G, concentrada na geometria pedestre e no mapa do laboratório.

Aprovação humana recebida: “aprovado. siga o rito de gerenciamento de tarefa do mentor agent”. Autoriza registro e execução; Portões 2 e 3 permanecem pendentes.

## Contratos de execução

`WalkingRouteSegment.path` continua representando o caminho original e seus custos. `sidewalkGeometry` será opcional, com partes de tipos `sidewalk`, `crossing` e `access`, offset em metros e indicação de lado inferido. Campos ausentes em históricos usam o traçado existente. Projeções de origem/destino são calculadas antes do offset; conectores de acesso não são deslocados como se fossem vias. A vizinhança real do grafo distingue interseção de simples vértice geométrico.

## Achados e descobertas

- O rascunho associa indevidamente ímpar/esquerda e par/direita; corrigido no contrato aprovado desta fatia pela evidência geométrica.
- O comentário do provedor menciona calçadas, mas sua evidência atual é rede derivada do veículo sem certificação pedestre. A nova geometria permanece explicitamente aproximada.
- O AGENTS do back-office aponta para dois padrões legados ausentes; mantidas as regras herdadas e a proibição de expor dados pessoais. Nenhum dado real será adicionado aos testes.

## Roteiro de validação manual sugerido

1. Abrir o laboratório, executar uma receita agrupada e expandir uma parada por duplo-clique.
2. Em zoom próximo, conferir dois endereços no mesmo lado: linha paralela à rua sem ida ao eixo a cada endereço.
3. Conferir endereços em lados opostos: travessia transversal visível, sem diagonal atravessando a quadra.
4. Navegar pelos endereços e conferir esquinas, curvas e retorno ao veículo; alterar zoom para verificar distância métrica estável.
5. Abrir resultado antigo e cenário sem rede: manter traçado compatível, sem apresentar estimativa como calçada certificada.

Executar uma nova rodada é necessário para obter `sidewalkGeometry`; resultados persistidos antes desta fatia continuam mostrando o eixo viário por compatibilidade. Travessias são sólidas, calçadas são tracejadas e acessos usam tracejado mais curto. Os popups indicam aproximação, lado inferido quando necessário e custos calculados no eixo viário.

## Descobertas de implementação e revisão local

- Projeções coincidentes podem gerar dois nós sintéticos com as mesmas coordenadas, em vez de um único nó. Recuperar a tangente quando todo o caminho viário tem extensão nula resolve a travessia entre endereços opostos; a regressão foi reproduzida com teste vermelho e corrigida.
- Uma interseção em T só produz travessia na calçada atravessada pela via lateral. Contar grau do nó isoladamente criaria travessias falsas. O provedor fornece braços não percorridos e a geometria verifica a interseção com o traçado deslocado nas arestas locais.
- O lado é relativo à direção de caminhada. O retorno inverte o sinal, mantendo a posição física; pernas seguintes herdam o ponto de chegada na calçada quando o endereço não fornece evidência lateral. Vértices coincidentes são removidos e junções agudas são limitadas para evitar picos.
- O mapa classificava caminho estimado conectado como malha viária por usar `isConnected` como alternativa à categoria de evidência. A integração usa agora a categoria `network`; trechos indisponíveis não geram uma ligação fictícia. Históricos sem geometria nova mantêm o desenho original; ausência de segmento usa indicação de linha reta/aérea.
- Os dados novos são opcionais e serializáveis, armazenados dentro dos segmentos existentes. Não há migração nem novas dependências, requisições externas ou mudança de velocidade, distância, score e tempo do motor.
- Revisão local: conferidos contratos, mutabilidade do grafo, compatibilidade de históricos, limites geométricos e interação das partes com o mesmo índice de foco. REV independente não executada: o perfil pessoal/protótipo a aconselha para trabalho rotineiro; esta conferência local não é apresentada como revisão independente.

### Varredura obrigatória de achados

- Segurança (fora do escopo): `LaboratoryMap.tsx` já interpolava `stop.notes`, `del.notes` e nomes de vias diretamente em HTML de tooltips/popups, sem escape. Entradas importadas ou externas contendo HTML podem injetar conteúdo nessa renderização. Achado por inspeção; não foi executado payload. Correção não realizada nesta fatia e encaminhamento para tarefa específica depende da decisão do mantenedor.
- Dado pessoal exposto: nenhum novo dado real introduzido em logs, URLs, fixtures ou commits. Cenário visual e testes usam dados fictícios.
- Performance: nenhum novo achado concreto. As junções usam índice de arestas locais; não há busca de malha adicional no caso comum, apenas recuperação da tangente nas projeções coincidentes. Não foi aferido desempenho em aparelho.
- Requisito contradito: associação fixa ímpar/esquerda e par/direita substituída pela evidência física conforme plano aprovado; RF-66 especifica a entrega parcial e não promove o épico RF-64.
- Gate sem verificação: nenhum identificado. Os quatro comandos declarados foram executados pelo CLI; limitações do fingerprint estão registradas abaixo.

## Desfecho e Validação Real

A implementação da I2 está entregue para avaliação, com a tarefa ainda em execução. Foram preservados o caminho e os custos originais, adicionando partes explícitas de calçada, travessia e acesso à geometria de exibição. O épico não foi finalizado: H2 e I1 permanecem pendentes.

Comportamento observado nos testes automatizados: offset de 3,5 m no lado físico do endereço; mudança de lado por travessia perpendicular de aproximadamente 7 m; retorno na mesma calçada física; cruzamento de via lateral em T apenas no lado correspondente; continuidade em curvas, finitude de junções agudas e duplicatas; travessia com projeções coincidentes; circuito retornando à âncora; grafo original não alterado; métricas mantidas; geometria transmitida em StopMetrics; mapa usando partes deslocadas, travessia sólida, indicação de lado inferido e callbacks do trecho selecionado. Quatro arquivos de testes focados passaram com 48 testes.

Validação visual pela IA: o componente real LaboratoryMap foi aberto no navegador do Codex com grafo em T e quatro endereços fictícios, montando mapa, parada expandida e marcadores sem erros no console. O navegador automatizado não permitiu confirmar visualmente mudanças de zoom/seleção; o smoke não comprova ergonomia nem fidelidade visual das travessias em zoom próximo. Na etapa inicial, a validação manual humana ainda não havia sido executada ou declarada aprovada. O roteiro acima é consultivo no perfil pessoal/protótipo e deve ser executado em nova rodada quando o operador desejar.

Armadilhas de ambiente e persistência: o Mentor captura a saída do gate integralmente, sem progresso incremental; a suíte completa levou cerca de 209 s. O fingerprint/cache de gates ficou desabilitado no ambiente restrito; todos os comandos foram executados e seus logs registrados, sem alegar cache válido. A primeira checagem de tipos encontrou duas tipagens implícitas em handlers de teste, corrigidas; a primeira checagem de lint flagrou formatação de testes editados durante sua execução, corrigida antes da bateria final. O smoke temporário foi removido e o build separado do laboratório foi movido para `dist/laboratory`, dentro da pasta de artefatos ignorada pelo Git. Nenhum dado do usuário foi usado na fixture.

Gates finais registrados pelo Mentor: tipos APROVADO; lint APROVADO; testes APROVADO (138 arquivos, 1446 testes); build APROVADO. Build adicional `npm run build:lab -- --outDir dist-lab` também concluiu com sucesso, sem ser confundido com gate declarado. Os builds emitiram avisos de chunks acima de 500 kB, sem falha. `mentor verificar` passou após o registro do plano e novamente após este desfecho. O doctor confirmou fluxo livre de protótipo e nenhuma REV obrigatória pendente.

Portão 1 aprovado e executado. Portão 2 autorizado pela resposta humana “ok validade” à solicitação de finalizar e commitar sem push. Portão 3 não autorizado; nenhum push ou publicação realizado.

### Validação humana e autorização de fechamento

O mantenedor respondeu “ok validade” e anexou a captura `C:/Users/thiag/OneDrive/Imagens/Screenshots/Screenshot 2026-09-28 120803.png`. A captura mostra o circuito laranja desenhado lateralmente às ruas, com conexões em esquinas e trechos transversais, no mapa com as paradas expandidas. A aprovação é registrada como conferência visual humana; não há relato de medição em metros nem de execução detalhada de todos os passos sugeridos. A captura permanece no local fornecido pelo usuário, sem copiar dados da rota para o repositório.

O fechamento e commit estão autorizados, sem push. Os romaneios não rastreados que apareceram após a implementação pertencem ao operador e ficam fora do commit desta tarefa. O achado preexistente de HTML sem escape nos tooltips continua relatado, sem correção ou aceitação de risco implícita.

### Correção de fechamento no Mentor autorizada pelas instruções do projeto

O fechamento revelou que 45 entradas locais novas do operador eram tratadas como código fora do plano. Conforme AGENTS.md, a correção foi feita no `.mentor/` deste projeto e registrada em `docs-mentor/melhorias-do-pacote.md`, sem incluir esses dados no plano de implementação ou no commit. O plano recebeu apenas os dois arquivos do CLI e o arquivo de regressão desta correção de processo.

A exclusão é explícita, por caminhos exatos, somente para formatos de dados não rastreados dentro do laboratório declarado, com motivo obrigatório. Fontes, configurações reconhecidas, dados já rastreados, caminhos externos e curingas continuam bloqueados; nenhuma pasta ou extensão recebe dispensa automática. O CLI registra a quantidade e o motivo na narrativa de conclusão. Proporcionalidade: o problema era a classificação de entradas locais alheias à tarefa; a correção limita-se ao fechamento e sua ajuda, sem alterar a política dos gates, publicação ou seleção de arquivos do commit.

Regressão pontual: `npx vitest run docs-mentor/melhorias-do-pacote.test.ts -t "artefatos locais fora da tarefa"`: três testes aprovados. O primeiro falhou antes da implementação por ausência da função; o teste de integração exigiu corrigir a criação da pasta do projeto fictício, pois `mentor init` não instala o pacote ali. A integração verifica motivo obrigatório, preservação da trava para `app.ts` fora do plano e fechamento mantendo o dado local intacto e não rastreado. `npm run typecheck:mentor` aprovado e `npm run lint:mentor` sem erros, com seis avisos preexistentes. Os gates do produto já registrados permanecem a evidência da implementação de calçadas; esta correção restrita ao Mentor usa a exceção autorreferente do núcleo.


Exclusao explicita de entradas locais no fechamento: 45 artefato(s) local(is) nao rastreado(s) fora da tarefa e do commit: Entradas novas do operador em __utilidades-back-office__/romaneios/, alheias ao traçado de calçadas: 6 XLSX, 37 JPEG, 1 PNG e 1 JSON. Preservadas localmente e excluídas do commit da tarefa.
