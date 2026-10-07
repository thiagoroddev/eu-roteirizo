Data: 2026-10-02

# Roteirização manual por gestos — síntese da conversa

Status: ideia em exploração. Este rascunho não aprova implementação, migração de tecnologia ou abertura de tarefa.

## Problema e intenção do usuário

O fluxo atual exige selecionar cada ponto de entrega para criar paradas. O usuário considera que isso induz um raciocínio sequencial e limita a capacidade humana de observar o conjunto e experimentar um trajeto espacialmente.

A proposta é permitir que o entregador desenhe sua intenção sobre o mapa, com resposta semelhante à de um jogo: agrupar endereços por um contorno livre e traçar um percurso que se ajusta às ruas. A hipótese é reduzir o tempo total de planejamento, incluindo tentativas e correções. Essa vantagem ainda não foi medida.

O diferencial deve permanecer explícito: endereço de entrega, parada do veículo e circuito a pé são elementos distintos. O carro pode parar longe dos endereços e uma parada pode atender várias entregas por caminhada.

O usuário forneceu dois GIFs gerados por IA como referências da experiência desejada. São ilustrações de intenção, não evidência de desempenho ou viabilidade. Os anexos da conversa terminam em `20261002201756.gif` e `20261002201648.gif`.

Durante a discussão, outra IA estava trabalhando no código. A análise foi somente de leitura; nenhuma implementação foi autorizada. O pedido posterior autorizou este documento.

## Interação proposta

1. O usuário envolve endereços com um laço livre fechado, sem precisar desenhar um círculo regular.
2. O app destaca as entregas selecionadas e apresenta a contagem do grupo.
3. O usuário desenha o percurso geral do veículo, podendo levantar o dedo e continuar em outros traços.
4. O app sugere um caminho conectado pelas ruas, preservando a direção e a intenção do desenho.
5. Ao aproximar o percurso de um grupo, sugere uma âncora de parada na via.
6. Apresenta o circuito a pé que sai da âncora, atende ao grupo e retorna.
7. O usuário pode arrastar a parada, puxar um trecho do trajeto ou desfazer um gesto inteiro.

A interpretação de “distância mínima” discutida foi um limite máximo de aproximação para sugerir a ligação. Essa interpretação precisa ser confirmada ao especificar o comportamento. Tolerância visual do dedo, distância geográfica e distância efetiva de caminhada não devem ser confundidas.

Proximidade em linha reta não garante acesso: muros, canais, avenidas e passagens alteram a caminhada. A posição sugerida não comprova disponibilidade ou permissão para estacionar. Se o percurso passar duas vezes perto do grupo, a ligação deve ser visível e ajustável, sem duplicar entregas silenciosamente.

## Alternativas de interação

| Alternativa | Benefício | Limitação |
| --- | --- | --- |
| Laço + trajeto livre | Expressa agrupamentos deliberados e visão geral | Exige dois tipos de gesto |
| Pincel de percurso, com agrupamentos sugeridos | Produz rapidamente uma primeira tentativa | Pode incluir entregas indesejadas |
| Linha que adere às ruas durante o desenho | Feedback imediato de condução | Pode saltar entre ruas paralelas ou escolher mal nos cruzamentos |
| Trajeto elástico, ajustado por arraste | Corrige trechos sem redesenhar tudo | Parte de uma sugestão inicial do sistema |

Recomendação exploratória: combinar laço + trajeto livre com edição elástica. Avaliar o pincel como alternativa posterior. Evitar depender de reconhecimento implícito para decidir se um gesto significa agrupar, traçar ou mover o mapa; modos explícitos “Agrupar” e “Traçar” são uma hipótese mais previsível.

No modo de desenho, um dedo desenha e dois dedos podem controlar o mapa, desde que a arbitragem dos gestos seja validada no celular. Fora dele, manter a navegação usual do mapa.

## Fluidez e interpretação do desenho

Separar a resposta visual imediata do cálculo. Um traço leve acompanha o dedo; uma linha distinta apresenta o percurso sugerido. Trechos estáveis não devem mudar continuamente. Ao terminar o gesto, concluir o ajuste necessário.

Evitar recalcular todo o roteiro a cada movimento. Cálculos atrasados não podem substituir uma tentativa mais recente. Correções devem afetar apenas os grupos e trechos necessários.

Estados a explorar: sem traço/grupo; desenho em andamento; cálculo da sugestão; resultado ajustável; trecho ambíguo ou sem caminho. Falha de cálculo deve preservar o desenho e permitir correção ou nova tentativa.

O ajuste de traços à rede viária é relacionado a map matching. Ferramentas existentes frequentemente interpretam trajetórias de GPS realizadas; um desenho é intenção e pode cortar quarteirões ou omitir detalhes. Portanto, não se deve presumir que um serviço de map matching resolva a interação completa.

## Utilidade do protótipo PWA

A PWA atual serve para testar seleção por laço, desenho com o dedo, entendimento das sugestões, criação de paradas, correção e conflito entre desenho e navegação do mapa. Não é necessário migrar primeiro para React Native.

Teste no celular é indispensável: o mouse pode esconder problemas de precisão, oclusão pelo dedo e ergonomia. Travamento na PWA exige separar causas no desenho, mapa e cálculo; não prova que a interação é inadequada ou que uma migração resolveria o problema.

Dois incrementos sugeridos, ainda não aprovados:

1. Gestos e resposta visual: laço, seleção destacada, traço livre, continuação e desfazer.
2. Assistência real: ajuste às ruas, sugestão de paradas e circuitos a pé; comparação com o método atual.

Proporcionalidade: pediu-se explorar a viabilidade da interação; propõe-se um experimento na PWA existente, do tamanho dessa pergunta porque evita uma migração completa antes de validar o benefício.

## Ferramentas para o experimento

| Peça | Recomendação | Situação observada |
| --- | --- | --- |
| Interface | React + TypeScript | Já presentes |
| Mapa | Leaflet + React Leaflet | Já presentes |
| Entrada de dedo, mouse e caneta | Pointer Events e captura do ponteiro | APIs do navegador |
| Traço imediato | Canvas 2D + requestAnimationFrame | APIs do navegador |
| Seleção dentro do laço | Módulos específicos do Turf.js, especialmente points-within-polygon | Nova dependência candidata |
| Cálculo fora da interface | Web Worker | API do navegador; integração a avaliar |
| Caminhos e paradas | Reaproveitar motor atual e desenvolver interpretação do traço | Há peças existentes; solução completa não foi demonstrada |

Recomendação inicial: manter o framework e o mapa; acrescentar somente os módulos de geometria necessários. Desenhar sem atualizar toda a árvore React a cada movimento e consolidar o resultado do gesto no estado do app.

Turf resolve operações geométricas, não roteamento viário. Projetar um ponto numa linha não comprova acesso de veículo nem percurso a pé.

Leitura pontual do código identificou grafo, A*, projeção nas arestas e sugestão de parada em `src/utils/routing/`. Isso indica possibilidade de reaproveitamento, não comprova adequação integral. A interpretação precisa reduzir amostras do gesto, considerar ruas candidatas, conectividade e direção, evitando saltos entre vias. O menor caminho entre início e fim pode apagar a intenção do desenho.

Limitação observada: `src/utils/routing/pedestrian.ts` deriva o grafo de caminhada tornando bidirecionais as ruas do grafo do veículo; `src/utils/routing/osm.ts` exclui vias exclusivamente pedestres na consulta principal. O experimento não certificaria toda a acessibilidade real de caminhada.

Alternativas profissionais para o ajuste às ruas: adaptar o motor local ou integrar Mapbox/OSRM. O primeiro aproveita o projeto e favorece experimentação local, mas exige engenharia da interpretação. Os serviços oferecem recursos prontos, porém envolvem integração e precisam ser avaliados com desenhos livres, não apenas GPS.

## Tecnologia do produto mobile

| Caminho | Razão para avaliar | Custo ou questão |
| --- | --- | --- |
| Android nativo primeiro | Público Android e controle direto da interação | Interface iOS demandaria esforço adicional |
| React Native | Aproveitamento de conhecimento e lógica TypeScript | Desenho, mapa e cálculos precisam de integração cuidadosa |
| Flutter | Interface personalizada em Android e iOS | Validar mapa e desenho trabalhando juntos |
| PWA/interface web empacotada | Menor mudança para validar a experiência | Medir desempenho e comportamento offline no aparelho |

Nenhuma escolha foi aprovada. Recomendou-se comparar Android nativo e React Native quando a interação estiver validada, considerando o foco Android e a base existente. A sensação de jogo não exige automaticamente uma engine de jogos.

## Como avaliar e questões abertas

Comparar o fluxo atual e o proposto sobre o mesmo conjunto de entregas, medindo tempo total, correções, agrupamentos indesejados e fidelidade à intenção do usuário. Usar aparelhos reais e ferramentas de desempenho do navegador; Vitest pode verificar geometria e regras, mas não substitui avaliação do gesto.

Cenários práticos: ruas paralelas; cruzamentos; grupo separado por barreira; percurso que passa duas vezes pelo grupo; muitos pontos na tela; contorno quase fechado ou que cruza a si mesmo; levantar o dedo e continuar; desfazer; grafo indisponível ou incompleto.

Questões ainda abertas: regra de fechamento do laço; tratamento de sobreposição entre grupos; limiar de aproximação; escolha da âncora; manutenção de decisões manuais após recalcular; extensão do uso offline; critérios de desempenho e benefício suficiente para avançar.

Não foram executados gates de produto nem implementados testes nesta discussão. As propostas são hipóteses para investigação, não resultados de um experimento concluído.

## Referências consultadas

- [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
- [Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
- [Leaflet](https://leafletjs.com/reference)
- [Turf: pointsWithinPolygon](https://turfjs.org/docs/api/pointsWithinPolygon)
- [Turf: nearestPointOnLine](https://turfjs.org/docs/api/nearestPointOnLine)
- [Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)
- [Mapbox Map Matching](https://docs.mapbox.com/api/navigation/map-matching/)
- [OSRM](https://project-osrm.org/docs/v5.5.1/api/)
- [Android: desenho de baixa latência](https://developer.android.com/develop/ui/views/touch-and-input/stylus-input/advanced-stylus-features)
- [Flutter: arquitetura](https://docs.flutter.dev/resources/architectural-overview)
- [React Native: threads](https://reactnative.dev/architecture/threading-model)

## Tentativa TASK-RF-085 (cancelada em 07/10/26)

A TASK-RF-085 (pontos viários por endereço e traçado que numera endereços individuais) foi cancelada, e o ramo dela
apagado, para nova tentativa a partir da `main`. O que foi feito e os aprendizados estão na narrativa cancelada da
tarefa, em `docs-mentor/tarefas/concluidas/`. Em resumo: aprovar primeiro o conceito visual de grupo e de parada (e as
âncoras com carro na rua), depois fatiar em conceito, âncoras e traçado, partindo da identidade de endereço da BG-049.
