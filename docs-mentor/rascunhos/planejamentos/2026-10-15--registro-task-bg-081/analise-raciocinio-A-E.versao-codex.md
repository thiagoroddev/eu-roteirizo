> Arquivo histórico da TASK-BG-081 (Codex), preservado sem alterações de conteúdo em 15/10/2026. Os links locais viraram texto porque os arquivos de origem foram descartados. O resumo e o destino de cada ideia estão no `README.md` desta pasta.

# Novos testes A a E: raciocínio humano e hipóteses de reprodução algorítmica

## Escopo e método desta revisão

Esta análise usa **somente os novos romaneios A, B, C, D e E**, com as duas opções de D. Os testes numéricos antigos não integram a evidência nem os critérios de aceite. A tarefa de referência continua sendo TASK-BG-081; este registro trata de análise e planejamento.

Foi aplicada a habilidade `analisar-raciocinio-de-roteirizacao`, instalada em `/home/th/.codex/skills/analisar-raciocinio-de-roteirizacao/SKILL.md`. Os seis vídeos foram decodificados e observados por amostragem de um quadro por segundo ao longo de toda a duração, em conjunto com capturas e exports. Isso não equivale a examinar todos os quadros originais. Os intervalos nas análises locais são aproximados; os JSONs definem as coordenadas e os grupos salvos.

As fontes de resultados são as rodadas já exportadas pelo usuário. Nesta revisão não houve execução de solver, recálculo de rotas ou alteração de código do produto. Os dossiês gerados permanecem como registros das rodadas; as conclusões e propostas foram revistas neste arquivo e detalhadas nas análises locais.

| Caso | Análise do vídeo e hipóteses | Decisão principal observada |
|---|---|---|
| A | Análise A (`A/analise-algoritmica.md`) | Agrupar dois pares e mover a âncora de um grupo para manter a continuação na Barão |
| B | Análise B (`B/analise-algoritmica.md`) | Encadear duas mudanças de âncora, incluindo uma parada de um único endereço |
| C | Análise C (`C/analise-algoritmica.md`) | Mover a primeira âncora e servir três braços próximos de um cruzamento numa parada |
| D, opção 1 | Análise da opção boa (`D/opcao-1-melhor/analise-algoritmica.md`) | Adiar o endereço 1 para a passagem posterior pela Redentor |
| D, opção 2 | Análise da opção ruim (`D/opcao-2-ruim/analise-algoritmica.md`) | Expor a perda de uma escolha inicial que economiza veículo, mas exige mais caminhada |
| E | Análise E (`E/analise-algoritmica.md`) | Mover duas âncoras e inserir 5+6 antes de 1, conservando a continuação pela Redentor |

**Observado** é o que aparece nas fontes. **Registrado pelo operador** são as respostas preservadas adiante. **Hipótese** explica o possível raciocínio ou a causa de uma falha. O benefício potencial de uma ação não prova que a pessoa tenha feito conscientemente aquele cálculo.

## O problema que deve ser representado

A decisão é conjunta: **quais entregas agrupar, onde estacionar para cada grupo, em que ordem caminhar e em que sequência visitar as paradas**. A âncora interfere na chegada e na saída do veículo. Cada posição pode favorecer uma próxima candidata diferente. O sistema precisa conseguir comparar futuros completos ou manter alternativas suficientes para não descartar cedo a melhor continuação.

Uma representação útil para investigar é:

`entregas ainda pendentes + grupos/âncoras escolhidos + ordem a pé + sequência + estado de chegada/saída do veículo`

B e D tornam essa necessidade observável de formas opostas: em B, o humano atende 1 cedo com outra âncora e vence a saída da dinâmica que o deixa para o fim; em D, a opção humana melhor adia 1 para a Redentor. A regra transferível é comparar posição, agrupamento e continuação; priorizar ou adiar sempre falha em uma dessas situações.

O acesso ao prédio fica fixo. Mover a âncora altera a caminhada desde o veículo e o circuito de retorno; não muda o lado da quadra nem a entrada do endereço. O último circuito também retorna ao veículo conforme a operação registrada. Rota aberta significa não obrigar o veículo a voltar à origem depois do atendimento final.

O objetivo humano é menor **tempo de veículo + caminhada**, incluindo custos variáveis de parada e de trânsito. Para comparar sem dupla contagem:

`J = trânsito veicular + caminhada + overhead por parada`

Conversões, retornos e semáforos entram no trânsito quando o motor os modela. O overhead de parar e retomar não deve repetir penalidades já cobradas. O serviço das mesmas entregas é constante: pode sair do ranking e continuar no total exibido. As respostas registradas especificam caminhada de 1 m/s, overhead de 30 s por parada e término livre. Não há autorização para impor novamente um limite rígido de caminhada só para reduzir o espaço de busca.

## Correções à interpretação anterior

1. **“Laço primeiro” é hipótese/gerador de sementes.** A e E têm um percurso veicular parecido, mas isso não prova que o problema seja cobrir obrigatoriamente todas as ruas com entregas. Atender uma transversal a pé é justamente uma razão para o veículo não percorrê-la. Fixar um laço antes de decidir os grupos pode excluir uma solução melhor.
2. **“Até o próximo cruzamento” descreve uma preferência de investigação do humano, condicionada ao tempo.** Não transformá-la em proibição universal. Pode orientar prioridade, expansão adaptativa e coleta de novas variantes. Uma poda definitiva exige requisito explícito ou prova de que a alternativa não pode vencer.
3. **O objetivo tem a forma desejada, mas sua suficiência ainda precisa de avaliação.** Geração, busca, configuração de caminhada, viabilidade de estacionamento e continuidade entre pernas têm lacunas distintas. Não reduzir a conclusão a “falta apenas gerar candidatas”.
4. **Nós de grau alto não fornecem o contorno do cruzamento.** Eles ajudam a localizar interseções, mas não dão largura da via ou limite operacional. A exclusão deve representar a área proibida, com aproximações declaradas quando faltarem dados. A posição transitória do ícone durante um arrasto também não define a âncora final.
5. **Mais pacotes não torna automaticamente melhor entrar de veículo.** É preciso distinguir pacotes adicionais no mesmo endereço de novos endereços naquela direção. O serviço constante não altera sozinho a escolha de trajeto; capacidade de carga e novos deslocamentos podem alterar.
6. **Referência humana não é ótimo comprovado.** Uma solução diferente e operacional com tempo igual/melhor atende ao objetivo. Distância da âncora humana, partição e ordem são medidas de semelhança úteis para diagnóstico, não critérios suficientes de qualidade.
7. **Limite atingido não identifica sozinho a causa.** A geração truncada e as poucas avaliações da Busca Conjunta sustentam uma investigação de cobertura. Não provam quais alternativas foram excluídas, nem que reintroduzir um teto de caminhada resolveria a falha.

## Leitura das rodadas por tempo

Os exports usam caminhada de **1,3889 m/s**, overhead de 30 s e score comum com caminhada **×1,5**, além do serviço. A Busca Conjunta usa seu próprio objetivo de tempo puro na busca. Comparar o score comum com o objetivo interno sem separar as parcelas pode diagnosticar incorretamente a falha.

O valor `J exportado` abaixo é a soma das três parcelas físicas já registradas, sem serviço e sem peso adicional. **Não é uma rodada nova a 1 m/s.** Os valores locais preservam também o score comum para permitir a reconciliação.

| Caso | Referência: J (s) | Dinâmica: J (s) | Conjunta: J (s) | Fonte da rodada |
|---|---:|---:|---:|---|
| A | 355.44 | 339.44 | 610.73 | `A/experimento-lab-A-tempo.json` |
| B | 282.85 | 321.20 | 382.90 | `B/experimento-lab-B-tempo.json` |
| C | 300.01 | 286.93 | 479.01 | `C/experimento-lab-C-tempo.json` |
| D — opção 1 (melhor) | 298.72 | 281.63 | 420.72 | `D/opcao-1-melhor/experimento-D-opcao-1-tempo.json` |
| D — opção 2 (ruim) | 312.61 | 281.63 | 420.72 | `D/opcao-2-ruim/experimento-D-opcao-2-tempo.json` |
| E | 399,45 | 506,58 | 665,03 | `E/Dossie-E-tempo.md`; sem JSON correspondente |

Em B, a dinâmica tem score comum 956,20 e a referência 956,35, quase um empate; pelo tempo físico, a referência ganha aproximadamente 38 s. Em D, os dois exports têm grafo, entregas, partida, final e premissas compatíveis: a opção 1 vence a opção 2 também pelo tempo físico registrado, por aproximadamente 14 s. No E, a fonte por tempo disponível é o dossiê Markdown: falta o JSON correspondente para uma inspeção completa do snapshot e dos diagnósticos.

Os resultados por distância são controles históricos destes **mesmos novos casos**, com outra régua. Não misturar seus custos com A* por tempo para estabelecer um vencedor. Trocar a velocidade de caminhada ou o motor pode mudar o ranking e exige nova comparação de todas as candidatas.

## Reuso e lacunas confirmadas no código

Inspeção do código, sem alterar os arquivos. Os caminhos a seguir são relativos a cada checkout. Os módulos experimentais estão no worktree `/home/th/.codex/worktrees/anchor-refinement/eu-roteirizo-ubuntu`; não assumir que já existem na main.

| Componente | Capacidade observada | Limite relevante para A–E |
|---|---|---|
| `__utilidades-back-office__/routing-lab/core/evaluateGrouped.ts` | Avalia pernas veiculares, circuitos a pé, acesso, serviço e overhead | É reutilizável; a consistência depende dos provedores e das premissas |
| `src/utils/routing/autoRouteAnchors.ts` | Gera alternativas sobre segmentos da malha | Conectividade não comprova que o local permite parar operacionalmente |
| Worktree: `algorithms/refineAnchors.ts` | Refina âncoras mantendo partição e sequência | Controle útil para A/B/C; sozinho não resolve a troca de ordem de D/E |
| Worktree: `algorithms/dynamicGrouping.ts` | Compara alternativas de agrupamento/âncora ao longo de uma ordem base | Fixar essa ordem pode deixar 5+6 depois de 1 no E |
| Worktree: `algorithms/jointRouteSearch.ts` | Representa partição, âncoras, sequência e circuitos; objetivo `routeScore` é trânsito + overhead + caminhada | Pool e vizinhança truncáveis; sementes e orçamento não demonstraram boa cobertura nestas rodadas |
| Worktree: `core/registry.ts`, receita `joint-route-search-v1` | Catálogo fornece os parâmetros efetivos | Limites registrados de 150 avaliações para a etapa exata e 500 totais; os defaults internos maiores são sobrescritos |
| Worktree: `providers/timeAwareAStar.ts`, `searchByTime` | Conta custos de trânsito dentro de cada busca | Estado inicial de cada perna usa `fromNode: null` e restrição pendente nula; verificar a continuidade na fronteira da parada |
| Worktree: `providers/valhallaProvider.ts` | Usa custos de matriz preparados para coordenadas conhecidas | Não oferece `anchorSearchGraph` nessa integração; novas âncoras precisam de custos/grafo disponíveis para serem comparáveis |

A* por tempo é a referência escolhida pelo humano. A inicialização sem aresta anterior não invalida todos os seus custos, mas impede afirmar que a soma de pernas já cobre toda manobra na parada. Parar exatamente num nó pode esconder uma conversão entre chegada e saída. A solução pode requerer estado dirigido da âncora e ligação entre pernas, ou uma avaliação final contínua; somar uma penalidade avulsa sem verificar duplicação não resolve o contrato.

No gerador conjunto, configurações de grupo incluem permutações da caminhada e consomem o mesmo limite. Os singletons padrão são preservados; isso não equivale a usar como sementes os roteiros completos bons produzidos pelas receitas simples. A lista de grupos prioriza cardinalidades maiores e a vizinhança também tem limite. Há mecanismos concretos a diagnosticar antes de apenas aumentar o orçamento.

## Hipóteses e variantes para a próxima investigação

As propostas abaixo são alternativas planejadas. Nenhuma foi implementada nesta revisão. A receita anterior fica como referência e controle; não limita quais combinações podem ser estudadas.

| Variante proposta | Propósito | O que medir |
|---|---|---|
| V0 — controles com decisões fixas | Separar falta de âncora, falta de ordem e falta de grupo | Mesmo problema com só uma família de decisões liberada por vez |
| V1 — refinar e reordenar alternadamente | Reutilizar os módulos atuais com intervenções menores | Se mover um grupo e sua âncora em conjunto supera o refinamento isolado |
| V2 — busca conjunta com sementes e diversidade | Alimentar a busca com soluções válidas independentes; distribuir opções por grupo, rua e tamanho | Melhor tempo desde a semente, candidato perdido em cada corte e qualidade por orçamento |
| V3 — construção com várias continuações | Manter mais de uma combinação de grupo/âncora/futuro por estado, por exemplo com busca em feixe | Casos em que a melhor escolha imediata perde para uma conclusão melhor, principalmente D/E |
| V4 — referência discreta para casos pequenos | Comparar a heurística com uma busca de cobertura/ordem controlada | Ótimo apenas no conjunto de candidatos e no estado representados, com limites declarados |

V2 deve preservar o melhor roteiro válido entre as sementes efetivamente fornecidas e todas as soluções avaliadas, pelo mesmo objetivo. Isso evita retornar algo pior que essas sementes; não oferece garantia global. Cotas por cardinalidade/segmento, geração incremental e limites inferiores de custo são hipóteses para conter a explosão sem proibir caminhadas que poderiam compensar.

V4 pode modelar cada opção como `(subconjunto de entregas, âncora, circuito e estado veicular)`, exigindo que cada entrega seja coberta uma única vez. A transição depende da saída anterior e da chegada seguinte. Programação dinâmica sobre subconjuntos ou busca com poda são possibilidades; adaptar um solver existente é outra. Usar apenas disjunções opcionais num roteador de paradas fixas não especifica, por si só, cobertura exata de grupos sobrepostos nem continuidade de manobras.

A prioridade recomendada é localizar a perda de cobertura e corrigir a comparabilidade antes de escolher V1, V2 ou V3. Com as capturas atuais, não há evidência suficiente para prometer que “três correções pequenas” reproduzirão todos os casos. V4 ajuda a medir esse limite, se o conjunto pequeno e a avaliação forem controlados.

## Critérios de comparação e dados úteis

1. Recalcular referência e candidatas no mesmo grafo atual, motor A* por tempo, partida, término e premissas. Usar caminhada 1 m/s e peso 1, com overhead de 30 s conforme as respostas registradas.
2. Conferir cobertura exata, viabilidade dirigida, circuitos pedestres de retorno e âncoras fora das áreas de cruzamento. Preservar o acesso físico aos endereços.
3. Registrar tempo físico e suas parcelas, além de qualquer score de preferência. Registrar pool gerado, opções retidas, sementes, movimentos avaliados e motivo de parada.
4. Fazer o algoritmo gerar alternativas sem receber os grupos, a ordem ou as coordenadas humanas. Usar esses dados apenas nos controles explícitos e na comparação final.
5. Aceitar solução equivalente ou outra melhor; relatar empate e sensibilidade quando a diferença for pequena. Não afirmar ótimo global com amostragem, truncagem ou busca heurística.

Para obter mais informação, priorizar o JSON da rodada E por tempo e um trace das alternativas perdidas na busca. Uma gravação narrada em D pode esclarecer antecipação versus comparação completa. Novas variantes devem alterar uma causa por vez: posição de um endereço, partida, concentração de novos endereços numa transversal ou overhead. Não prometer antecipadamente que mudar alguns metros ou cruzar uma rua obrigará determinada modalidade: o custo total deve decidir.

As descrições fictícias “Rua Residencial N” não comprovam o logradouro de acesso nem exercitam o desempate por nome do endereço. Confirmar acesso por dado geográfico/exportado ou nomes reais numa próxima coleta evita atribuir à inteligência do solver um efeito da projeção inicial. Não é necessário renomear os dados existentes para registrar as hipóteses atuais.

## Respostas do operador preservadas da análise anterior

O trecho abaixo preserva as nove respostas registradas no documento anterior, atribuídas ao operador em 14/10/2026. É memória da explicação humana e contém comentários do registro anterior; não é uma nova medição nem demonstração de implementação.

1. **Quando entrar de moto na transversal.** Só se tivesse de passar pelo cruzamento da Visconde de
   Pirajá, ou seja, se o endereço estivesse do outro lado ou se houvesse mais pacotes naquela
   direção. Como não há, prefere andar, contando que seja o mais rápido no tempo total.
2. **Qual esquina.** Olha o nome do endereço para ver o lado da quadra no mapa, porque não dá para
   atravessar a quadra a pé pelo meio. No individual, a âncora de cada pino já decide isso; ela é
   definida na importação, não no motor nem no solver. O app confere o nome só como desempate de
   10 m (ver seção 4).
3. **Círculo de 30 m.** É o valor padrão do usuário. Sempre começa com 30 e pode ser estendido
   conforme a preferência. Não é limite do algoritmo.
4. **Ponto da âncora.** Nunca no cruzamento, para não travar o trânsito. Antes ou depois, o que der
   menos caminhada até o pino.
5. **30 s por parada.** Estimativa de parar, desligar a moto e tirar o capacete (15 s) e depois pôr o
   capacete, ligar e sair (15 s).
6. **Limite a pé e princípio de decisão.** Anda até o próximo cruzamento da rua, se não houver outro
   pacote naquela direção, desde que isso economize tempo. O operador pode errar; o algoritmo deve
   saber pelo cálculo, comparando a hipótese a pé com a hipótese de moto, ainda que precise de mais
   de uma rodada com opções diferentes.
7. **Fim da rota.** Termina onde acabar: rota aberta.
8. **Velocidade de caminhada.** 1,0 m/s.
9. **Distância do cruzamento.** Pode parar até o limite do cruzamento, antes da curva, mas nunca
   dentro dele. Não há distância mínima em metros: a área proibida é o próprio cruzamento.

## Registro desta entrega

Pedido: criar uma habilidade reutilizável e melhorar a análise dos novos A–E. Entrega: habilidade, revisão deste documento e uma análise por caso/opção. A dimensão é proporcional porque cada vídeo recebe decisões, contrafactuais e experimentos próprios, com protocolo comum registrado uma única vez. Reuso: evidências fornecidas, avaliador, gerador de âncoras e módulos experimentais da TASK-BG-081. Dependências novas: nenhuma. Nenhuma decisão de arquitetura do produto foi tomada.

Complexidade dominante do planejamento: alta incerteza sobre intenção humana e causa dos cortes da busca; raciocínio alto pelo acoplamento entre grupos, âncoras e ordem; acoplamento de implementação não executado. A validação desta entrega é documental e estrutural da habilidade. Gates do produto e novos experimentos de solver não foram executados.

Achados no escopo da lista obrigatória do projeto: requisito operacional de não parar no cruzamento ainda sem representação demonstrada; possível perda de custo/restrição de conversão entre pernas; configuração de caminhada/score diferente do objetivo humano. Não foram identificados novos achados de segurança, exposição de dados pessoais ou gate vazio nesta inspeção limitada. A geração combinatória limitada pode afetar qualidade/latência; o impacto das alternativas propostas ainda não foi medido. A tarefa permanece aberta, sem fechamento, commit ou publicação.
