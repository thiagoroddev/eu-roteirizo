# TASK-BG-104 · No Meu roteiro o carro puxa o trilho, a captura vira parada numerada e o toque curto abre parada no ponto parado

Plano aprovado em 03/12/2026, a partir de `docs-mentor/rascunhos/planejamentos/2026-12-02--roteiro-carro-e-parada-aqui.md`.

## Problema

O operador pensa a rota pela via: por onde o veículo passa e onde ele estaciona. Depois anda até os endereços.

No clássico, a parada nasce de um endereço. Para estacionar numa rua sem entrega, é preciso clicar num endereço de outra rua e arrastar a âncora.

No de gestos, o trilho andava numa bolinha. Os quadrados âmbar `P1`, `P4`, `P5` eram captura temporária (`capturedGroups`) e só viravam parada em **Aplicar ao roteiro**. O canvas cobria o mapa enquanto o modo trilho estava ligado, então o toque no endereço não chegava. Ligar o trilho era um botão do menu.

## Desenho aprovado

1. A ponta é o ícone do carro. A bolinha branca e os quadrados âmbar saem.
2. Pressionar o carro puxa o trilho. Soltar para. O menu não alterna isso.
3. Endereço capturado pelo trilho, no raio que a captura já usa, vira parada numerada na hora. Recuar o trilho desfaz essa parada. Não há **Aplicar**.
4. Toque curto no carro, ou o botão **Criar parada aqui**, abre o rascunho de raio no ponto do carro, sem endereço. Arrastar e soltar não cria parada: é pausa para pensar. Duplo toque não entra.
5. **Salvar** continua desligado até haver um endereço. O primeiro endereço vira a semente. O nome dessa parada é a rua da aresta e a distância até o endereço do romaneio mais próximo. Exemplo: `Rua Visconde de Pirajá, a 40 m de Visconde de Pirajá, 623`. Sem API.
6. O laço continua num botão. Fora do laço, toque, seleção e arraste de âncora chegam ao mapa.
7. Fora desta leva: comparar este roteiro com a rota do algoritmo.

## Decisoes tomadas

O traço e a parada no ponto parado são dois gestos. A captura do trilho grava parada clássica enquanto o dedo puxa, e o recuo manda os ids dessa sessão em `releasedStopIds` de `APPLY_GESTURE_STOPS`. O toque curto, com movimento menor que 8 px, não mexe no trilho e abre `OPEN_PARK_DRAFT`.

O canvas só come o mapa no laço. O carro é um botão sobre a ponta. Pressionar esse botão chama o mesmo `stepRailCursor` de antes. O modo trilho do menu saiu. O `subMode="rail"` ficou só para os testes que já dirigiam o canvas.

O rótulo da parada estacionada é `anchorLabel`, calculado na tela com `nearestWayName` e `haversine`. O redutor não vê o grafo. Sem endereço, `COMMIT_STOP` segue recusando.

Na parada criada fora de um endereço há um carro só. Ele fica branco enquanto o traço anda e preto enquanto essa parada está em edição. O marcador de âncora do mapa não é desenhado nesse caso, e o traço não recebe o dedo até salvar ou cancelar. A âncora não se arrasta: o ponto escolhido é o da parada. Parada nascida de um endereço continua com a âncora móvel.

Os endereços dentro do raio do carro entram na parada na hora, e de novo quando o raio cresce. Com um endereço, salvar grava esse endereço. Sem nenhum, salvar continua recusado. Abrir a parada troca o menu para a mão e ergue o painel; no laço o painel ficava escondido.

## O que nao foi feito, e por que

- API de endereço inverso. A malha não tem número de porta e o aplicativo é local.
- Duplo toque. No telefone o segundo toque atrasa e erra. O toque curto e o botão do menu cobrem o mesmo ato.
- Unificar o laço com a parada clássica. O laço continua gravando grupo neutro pelo fluxo que já tinha.
- Comparar este roteiro com a rota do algoritmo. O roteiro passa a ser o dado; a comparação é outra tarefa.
- Estacionar fora da malha. O trilho continua bloqueando contramão, conversão proibida, via fechada e calçada.

## Testes de descoberta

A numeração da captura usa o maior `order` das paradas que não são desta sessão. Sem isso, gravar a parada na hora somava o deslocamento de novo no movimento seguinte.

`src/__tests__/utils/routing/builder.test.ts` > park draft on the car

`src/__tests__/components/map/GestureRouteOverlay.test.tsx` > toque curto no carro pede parada e arrastar publica o trilho sem botão de aplicar

## Aprendizados

Soltar o dedo e recuar o traço não são o mesmo ato. Soltar conserva o que o trilho já pegou. Recuar apaga. O rascunho aberto não é cancelado por essa gravação (`preserveDraft`).

## Roteiro Sugerido de Validacao Manual (Usuario)

```
npm --prefix /run/media/thiagorod/HD-Ubuntu/repo-meus-ubuntu/eu-roteirizo-wt/task-TASK-BG-104 run dev
```

No Meu roteiro, método por gestos:

1. Pressione o carro e puxe por uma rua com endereços. A parada numerada aparece sem **Aplicar** e sem quadrado amarelo. Solte. Nada novo nasce no soltar.
2. Puxe o traço de volta antes do endereço. A parada some.
3. Toque o carro sem arrastar, ou use **Criar parada aqui**. O raio abre no ponto. **Salvar parada** fica desligado até incluir um endereço. Com o endereço, a lista mostra a rua e a distância.
4. Com o dedo fora do carro, toque um endereço e uma parada já feita. O laço continua só no botão da esquerda.

## Desfecho e Validacao Real

O operador percorreu o mapa duas vezes e, na segunda, aprovou o envio. Na primeira, criar a parada desenhava um segundo carro e o traço ainda andava com a edição aberta. Na segunda, o raio dizia que havia candidatos, a parada continuava com zero endereços e o painel só aparecia depois do clique na mão. As duas correções ficaram no worktree. Com a aprovação, um carro só: branco enquanto o traço anda, preto enquanto a parada criada fora de um endereço está em edição. O traço não recebe o dedo até salvar ou cancelar. Quem está dentro do raio entra na parada, e salvar sem endereço continua recusado. A âncora desse caso não se move. Parada nascida de um endereço continua com a âncora móvel.

Duas armadilhas. O painel some no modo laço, então criar a parada força a mão e ergue o painel. O aumento de raio exigia um endereço-semente; a parada do carro não tem, então o círculo só contava candidatos. O centro passou a ser o carro, e a abertura já inclui quem está dentro.

Os testes do redutor passaram nesta sessão (65, incluindo a detecção do raio). O overlay passou na rodada anterior, com o carro travado. Neste perfil os gates de suíte e build não bloqueiam o fechamento. Lista fechada do núcleo: nada novo nesta mudança. Sem dependência nova, sem dado pessoal em log ou URL, sem consulta sem limite.

```json mentor:memoria
{
  "resultado": "O operador aprovou no mapa: um carro, branco em movimento e preto na parada fora do endereço, com o traço travado até salvar ou cancelar e os endereços do raio já na parada.",
  "aprendizados": [
    "Soltar o dedo conserva a captura; recuar o traço apaga. O rascunho aberto sobrevive a essa gravação.",
    "No laço o painel não existe. A parada criada no carro precisa trocar para a mão.",
    "Sem endereço-semente, aumentar o raio só mudava o contador. O centro da parada estacionada é o carro."
  ],
  "limites_conhecidos": [
    "Unir o laço sem Aplicar e comparar este roteiro com o algoritmo ficam para outra tarefa.",
    "Parar fora da malha continua impossível. Um rascunho por vez."
  ]
}
```
