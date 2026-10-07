# Desenho por gestos e sensação de jogo no roteiro manual

Status: síntese de conversa de 02/10/26, **não autoriza implementação**. Detalha o modo **"desenho assistido
com agrupamento automático"** já previsto na [base final](../planejamentos/2026-09-14--base-final-motor-e-app-mobile.md)
(A4 "Desenho" e passo 4 do A5) e no [levantamento de ferramentas](../analises/2026-09-14--ferramentas-app-mobile-roteirizacao.md)
(§1 e §6). Respeita a stack registrada (React Native + TypeScript, MapLibre Native, Valhalla): nada aqui
reabre essa decisão.

## 1. O problema, nas palavras do humano

- Hoje se monta o roteiro **tocando em cada ponto de entrega** para criar a parada. Isso induz um raciocínio
  de ponto em ponto, **como um algoritmo**.
- O ser humano consegue **traçar linhas com a visão geral de todos os pontos ao mesmo tempo**.
- Tentativa e erro existe nos dois casos, mas uma linha que **se desenha sozinha nas ruas e cria as paradas
  já agrupando** reduziria muito o tempo perdido nas tentativas.
- O frontend atual é protótipo PWA; o produto final é **app mobile de verdade**.

Dois GIFs gerados por IA ilustraram a intenção (não ficaram guardados no repositório):

1. o traço é desenhado na tela **como num jogo**, e a linha **se ajusta sozinha às ruas**;
2. antes disso, o usuário **agrupa paradas com um gesto de laço** (círculo ou forma livre fechada em volta dos
   endereços);
3. a linha precisa passar a uma **distância mínima** para ligar a parada do veículo ao grupo, sustentando o
   diferencial do app: parar em local diferente do endereço, agrupar e caminhar.

## 2. O problema tem nome? O que já existe

| Parte | Nome | Pronto no mercado? |
|---|---|---|
| Traço do dedo grudando na rua | *map matching* / encaixe na via | Sim. O [Footpath](https://apps.apple.com/app/id634845718) (iOS) faz exatamente isso com o dedo ou a caneta, com um botão de ímã para ligar e desligar o encaixe |
| Laço para selecionar paradas | *lasso selection* | Sim, em sistemas de despacho ([Routific](https://help.routific.com/en/articles/20-how-to-make-changes-to-your-routes), [Gordon](https://help.gordondelivery.com/en/articles/5882746-lasso-tool), Cigo, Maven). Mas é no computador e serve para passar paradas entre rotas, não para formar grupo a pé |
| Humano traça o grosso, motor completa | *mixed-initiative* / *human-guided search* | Conceito acadêmico consolidado; não achado como produto de entrega |
| Parar longe e caminhar | **Park-and-Loop** | **Não.** É o diferencial e o risco (já registrado na base final) |

## 3. A decisão central: o que o traço significa

| | O traço é… | A favor | Contra |
|---|---|---|---|
| **A** | **o caminho exato**: o traço inteiro passa pelo map matching. É o que o levantamento de 14/09 supôs (§6, `trace_route`) | respeita o desenho ao pé da letra | dedo não é GPS: o traço corta quarteirões e fica em zigue-zague entre ruas paralelas; contramão vira volta no quarteirão; a espera é pelo traço inteiro |
| **B** | **ordem + corredor**: o traço só define quais grupos foram capturados e em que ordem (cada parada projetada ao longo da linha, *referenciamento linear*). As ruas entre um grupo e outro vêm do roteador, preso ao corredor do traço | tolera desenho desleixado, é barato e rápido | o controle de "quero passar por *esta* rua" depende do corredor funcionar bem |
| **C** | **encaixe progressivo**: enquanto o dedo anda, cada quarteirão percorrido já gruda na rua logo atrás dele (*map matching online*) | é exatamente o efeito dos GIFs | é o mais complexo: exige malha local e cálculo a cada quadro |

**Recomendação: B como dado, C como visual.** A linha gruda nas ruas enquanto se desenha (C), mas o motor
guarda só a ordem e o corredor (B). O cálculo definitivo (Valhalla, agrupamento, r60/c120) roda quando o dedo
levanta.

**Por que é viável no aparelho:** a área do dia é pequena. O recorte de Ipanema tinha 1.719 nós
([análise de 01/10](../analises/2026-10-01--fatores-diferencas-motores-e-configuracoes-valhalla.md)). Encaixar a cada
quadro numa malha desse tamanho não precisa de servidor; o Valhalla fica para a passada definitiva.

A base final já avisava que "map matching não faz isso sozinho" (ambiguidade, contramão, desvio). A opção B é
a forma concreta de resolver isso.

## 4. Linguagem de gestos proposta

1. **Modo desenho explícito** (botão de lápis). Dentro dele, um dedo desenha e dois dedos movem e dão zoom,
   como nos apps de desenho. Gesto implícito, sem modo, briga com o arrastar do mapa.
2. **Laço ou caminho decidido pela forma do traço:** termina perto do começo (≈ 40 px, a calibrar) = laço;
   senão = caminho. Sem botão extra.
3. **Laço:** teste de ponto dentro do polígono; o grupo aparece com contorno; laço que começa dentro de um grupo
   soma a ele; tocar numa parada a tira ou põe no grupo.
4. **Tolerância de captura medida na tela, não em metros:** ≈ 24 a 32 dp (a ponta do dedo), convertida para
   metros conforme o zoom. Valor fixo em metros fica grande demais num zoom e pequeno demais no outro.
5. **Efeito ímã:** ao capturar, vibração curta, a parada acende e o número da sequência aparece. O grupo é
   capturado pelo contorno, não pelo centro.
6. **Voltar com o dedo sobre o traço desfaz a captura**, como nos jogos de ligar pontos. Botão de desfazer
   também.
7. **Tela de celular:** 80 a 150 entregas num gesto só não é realista. Levantar o dedo não encerra o traço; a
   ponta fica com uma alça para continuar, e o mapa rola sozinho quando o dedo chega na borda.
8. **Carro no lugar certo:** ao capturar um grupo, o motor escolhe o ponto do trecho que minimiza a caminhada;
   o carro pode ser arrastado, mas desliza só ao longo da rota.
9. **Pendências sempre à vista:** "faltam 7" e os pontos não capturados apagados. Nada descartado em silêncio
   (regra já registrada na base final, A1).
10. **Redesenhar trecho:** desenhar de um ponto da rota a outro substitui só aquele trecho.

## 5. Técnicas de fluidez (servem para qualquer stack)

- **Camadas separadas:** o traço vai num canvas de GPU próprio por cima do mapa. Nunca atualizar a fonte de
  dados do mapa a cada toque.
- **Menos atraso:** eventos de toque agrupados e predição do próximo ponto. Android tem bibliotecas para isso
  ([baixa latência e motion prediction](https://medium.com/androiddevelopers/stylus-low-latency-d4a140a9c982);
  [androidx.ink](https://developer.android.com/jetpack/androidx/releases/ink), 1.0 estável em dez/2025). No
  React Native: gesture-handler + Reanimated + Skia na thread de UI, sem passar pela ponte do JS a cada ponto.
- **Suavizar para desenhar** (Catmull-Rom) e **simplificar antes de encaixar** (Douglas-Peucker).
- **Animação de transição:** o traço do dedo se transforma na linha da rua em ≈ 150 ms.

**Orçamento de tempo proposto (a medir no Samsung M35):**

| Etapa | Meta |
|---|---|
| Traço acompanhando o dedo | 1 quadro (16 ms a 60 Hz) |
| Encaixe na rua atrás do dedo | ≤ 100 ms |
| Cálculo ao levantar o dedo | ≤ 1 s |
| Reotimização completa | nunca durante o gesto (a meta de 5 a 10 s da base final não vale por gesto) |

**Plataforma:** caminho principal = overlay Skia sobre o MapLibre RN. Plano B = módulo nativo de desenho em
Kotlin, só se o M35 não alcançar a latência.

## 6. Gamificação: o que vale e o que não vale

| | O que é | Veredito |
|---|---|---|
| **Sensação de jogo** | ímã, vibração, encaixe animado, desfazer retraçando, resposta em 1 quadro | **Necessário.** É a própria fluidez |
| **Placar ao vivo** | km do carro, caminhada e "faltam N" mudando enquanto se desenha; a proposta do motor como linha "fantasma" por baixo, como em jogo de corrida | **Útil.** É informação: mostra na hora se o traço está melhor ou pior |
| **Gamificação de engajamento** | pontos, medalhas, níveis, ranking, confete | **Desnecessário.** Ferramenta de trabalho diário sob pressa: o enfeite cansa numa semana e ranking incentiva burlar a métrica |

Regras fixas para a sensação de jogo: nenhuma animação passa de ≈ 200 ms nem trava o próximo toque; opção de
reduzir animação e vibração. Contramão e travessia aparecem em laranja com o custo ("+240 m"), nunca aceitas
caladas.

## 7. Game engine (Unity, Godot): descartado

Viável tecnicamente, mas caro e sem ganho sobre a stack atual.

1. **O mapa é o centro do app, e engines não têm mapa maduro.** Mapbox para Unity ficou parado na v2, com a v3
   recente ([Mapbox](https://docs.mapbox.com/unity/maps/guides.md)); Niantic encerrou o dela em 2025
   ([aviso](https://www.nianticspatial.com/products/maps-sdk-notice)); Microsoft desligou o dela em março de
   2025 ([repo](https://github.com/microsoft/MapsSDK-Unity)). Acabaria em redesenhar o mapa a partir dos vector
   tiles, reinventando o MapLibre.
2. **O resto do app não é jogo:** planilha, listas, texto, janela flutuante, notificação, Waze,
   acessibilidade. O híbrido (Unity embutido no React Native) renderiza só em tela cheia e uma instância só,
   o que quebra o layout de mapa com painel inferior, e soma dezenas de MB e uma ponte entre dois mundos
   ([relato](https://gitnation.com/contents/integrating-unity-with-react-native-for-enhanced-app-development)).
3. **Bateria:** engine redesenha a tela o tempo todo; SDK de mapa só quando algo muda.
4. **O que os GIFs mostram é 2D vetorial.** O Skia (motor 2D do Chrome e do Android) faz isso por cima do mapa.
5. **Contraria a decisão registrada** (RN + MapLibre); trocar exigiria revisão por escrito.

Faria sentido só para visão 3D da cidade, realidade aumentada, simulador de treino de entregadores ou mapa
estilizado que não seja mapa real. Nenhum é o produto hoje.

## 8. Riscos e discordâncias

1. **"Desenhar é mais rápido que tocar" é hipótese, não fato.** Medir: cronometrar as 65 entregas de Ipanema
   tocando uma a uma contra laço + traço. No celular pode surpreender; no tablet quase certamente ganha.
2. **O maior ganho talvez seja o gesto como edição de uma proposta automática:** o motor propõe e o humano
   redesenha só o trecho de que discorda. Complementa o modo manual, não o substitui.
3. **Avenida no meio:** um traço entre paradas dos dois lados de uma avenida larga captura as duas. O custo de
   travessia da RF-083 serve para avisar.
4. **Contramão:** o desvio precisa aparecer explícito, nunca aceito em silêncio.
5. **Tela pequena e dedo cobrindo o traço:** daí a continuação em pedaços e a rolagem na borda (§4, item 7).

## 9. Em aberto

- Valor da tolerância de captura e do limiar de fechamento do laço: calibrar com uso real.
- Celular ou tablet como aparelho principal de planejamento.
- Latência real do encaixe progressivo no M35.
- Como o corredor da opção B entra no custo do roteador (penalidade por distância ao traço).

## 10. Destino possível

A linguagem de gestos não depende da stack. O lugar mais barato para errar é o **laboratório web** (Pointer
Events + canvas sobre o Leaflet, `navigator.vibrate` no Chrome do Android). Saída sugerida: **tarefa SPIKE**
com tela mínima de laço + traço + ímã, cronometrada contra o toque a toque, quando o laboratório estiver pronto.
Se a hipótese do §8.1 não se confirmar no celular, reavaliar como ferramenta de edição (§8.2) ou de tablet.

## Fontes

[Footpath](https://apps.apple.com/app/id634845718) ·
[Routific](https://help.routific.com/en/articles/20-how-to-make-changes-to-your-routes) ·
[Gordon lasso](https://help.gordondelivery.com/en/articles/5882746-lasso-tool) ·
[Android low latency](https://medium.com/androiddevelopers/stylus-low-latency-d4a140a9c982) ·
[androidx.ink](https://developer.android.com/jetpack/androidx/releases/ink) ·
[Mapbox Unity](https://docs.mapbox.com/unity/maps/guides.md) ·
[Niantic Maps SDK notice](https://www.nianticspatial.com/products/maps-sdk-notice) ·
[Microsoft MapsSDK-Unity](https://github.com/microsoft/MapsSDK-Unity) ·
[Unity em React Native](https://gitnation.com/contents/integrating-unity-with-react-native-for-enhanced-app-development)
