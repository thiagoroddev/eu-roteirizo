# TASK-BG-041 · Laboratorio: caminhada desenhada na calcada do lado do endereco, nos motores A* e Valhalla

## Problema

Pedido do mantenedor (04/10/26): as entregas ficam do lado direito ou esquerdo da rua (lado par ou impar);
a caminhada era desenhada deslocada para a calcada desse lado, para ser vista, ter os dados no mouse e nao
se sobrepor ao tracado do veiculo. So funcionava no A*; agora em nenhum motor.

## Diagnostico

- A calcada vem da TASK-RF-079: "separacao par/impar" implementada pela geometria. O lado de cada trecho e o
  lado em que o endereco (o pino) fica em relacao ao vetor da rua; nao ha regra de numero par/impar no
  codigo, e nem precisa: o pino ja esta no lote do lado certo.
- A*: `buildSidewalkGeometry(streetPath, from, to)` decide o lado por `from` e `to`. Desde a TASK-BG-043 a
  rede vai ate o ponto em frente ao endereco, que fica no eixo da rua: `from` e `to` caem na zona morta e o
  lado se perde (fica o lado por continuidade ou o padrao).
- Valhalla: desde a TASK-BG-040 o trecho a pe tem o tracado do /route, mas sem calcada: e desenhado no eixo,
  por cima da rota do veiculo.
- Mapa: as linhas nao tem camada propria; a ordem de desenho decide quem fica por cima.

## Plano tecnico

### `__utilidades-back-office__/routing-lab/providers/sidewalkGeometry.ts`

- `buildSidewalkGeometry` ganha `sideReference: { from?, to? }`: o lado de origem e de destino vem do pino do
  endereco em relacao a rua; `from`/`to` continuam sendo os pontos da rede para o desenho. Sem referencia,
  o comportamento de hoje.
- Com referencia de destino, o trecho termina na calcada em frente ao endereco (sem ir ao eixo e voltar);
  o trecho final ate o pino sai dali.

### `__utilidades-back-office__/routing-lab/providers/localWalkingProvider.ts`

- `findWalkingCircuit(ancora, pontos, { sideHints })` e `findWalkingSegment(..., sideHints)`: as referencias
  (pinos, alinhados aos pontos) chegam ao construtor da calcada. A ancora nao tem pino: vale a continuidade
  e o lado do primeiro endereco.

### `__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts`

- `ValhallaWalkingProvider` monta `sidewalkGeometry` sobre o tracado do /route (ou a linha reta quando nao
  houver tracado), com o mesmo construtor, as mesmas referencias e a continuidade entre trechos do circuito.
- Bracos de esquina: com a malha OSM local (sempre carregada para as ancoras), os vertices do tracado que
  coincidem com cruzamentos da malha viram janelas de travessia, como no A*.

### `__utilidades-back-office__/routing-lab/core/evaluateGrouped.ts` e `core/referenceEvaluation.ts`

- Passam os pinos dos enderecos como referencia de lado do circuito. Distancias e tempos nao mudam.

### `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` e `node/run.ts`

- Repassam a malha OSM local ao provedor a pe do Valhalla.

### `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`

- Linhas a pe (calcada, travessias, trecho final) numa camada propria acima da rota do veiculo, com tooltip.
- Trecho final desenhado a partir da calcada em frente ao endereco.

### Testes (TDD)

- `providers/sidewalkGeometry.test.ts`: lado pelo pino quando o ponto da rede esta no eixo; travessia ao
  trocar de lado; termino na calcada em frente.
- `providers/localWalkingProvider.test.ts`: circuito com pontos no eixo usa o lado dos pinos.
- `providers/valhallaProvider.test.ts`: tracado do /route desenhado na calcada do lado do endereco.
- `core/evaluateGrouped.test.ts`: pinos chegam como referencia; caminhada nao muda.
- `browser/components/LaboratoryMap.test.tsx`: linhas a pe na camada acima da rota do veiculo.

## Alternativas

- Escolhida: lado pelo pino (como a TASK-RF-079), um construtor para os dois motores.
- Paridade do numero: exige o sentido da numeracao de cada rua, que o OSM quase nunca traz; o pino ja
  indica o lado.
- Calcadas mapeadas do OSM: cobertura irregular e mudaria o roteamento; desproporcional para visualizar.

## Riscos

- Pino no eixo da rua nao indica lado: vale a continuidade, marcado como "Lado inferido".
- Valhalla sem malha local: sem janela de travessia nas esquinas, so o deslocamento dobrando.
- Deslocamento de 3,5 m pode encostar na rota do veiculo em zoom baixo; a camada acima garante o mouse.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. `romaneio-teste-9-paradas.xlsx` nos dois motores: expandir a parada da esquina Barao da Torre / Garcia
   d'Avila; a caminhada corre na calcada do lado de cada endereco, atravessa ao trocar de lado e dobra a
   esquina pela calcada.
2. Passar o mouse sobre a caminhada perto da rota do veiculo: abre o tooltip da caminhada.
3. Conferir que distancias, tempos e score sao os mesmos de antes.

## Decisoes do Portao 1 (04/10/26)

- Mantenedor aprovou o plano ("aprovado"): lado pelo pino, um construtor de calcada para os dois motores,
  camada propria das linhas a pe no mapa.

## Decisoes tomadas

- A referencia de lado (`sideReference`) fica separada dos pontos da rede: o desenho continua ligado ao
  ponto em frente ao endereco e o lado vem do pino. Com referencia, o trecho comeca/termina na calcada em
  frente ao endereco (sem a perna de acesso ao eixo); sem referencia, o comportamento de antes.
- O trecho de volta a ancora nao tem pino: vale a continuidade da calcada e aparece como "Lado inferido".
- Valhalla: a calcada e montada sobre o tracado do /route com o mesmo construtor; os vertices do tracado que
  caem a ate 2 m de um cruzamento da malha local (3+ vizinhos) viram janela de travessia, com os bracos que
  nao seguem o tracado.
- Mapa: camada `walking` (z-index 450, acima da `overlayPane` da rota do veiculo) para calcada, travessias,
  trecho final e acesso da parada de um endereco.

## O que nao foi feito, e por que

- Lado pela paridade do numero: o pino ja indica o lado; a numeracao exigiria o sentido de cada rua.

## Testes de descoberta

- `core/evaluateGrouped.test.ts` (TASK-BG-043) conferia `findWalkingCircuit(ancora, pontos)` com dois
  argumentos; passou a aceitar o terceiro (as referencias de lado).
- O teste de criterio do Valhalla passava com ids de no em texto, mas a malha OSM real usa ids numericos e o
  codigo convertia para texto antes de buscar a coordenada: nenhuma esquina era achada no navegador. Achado
  na validacao com dados reais; o teste passou a usar ids numericos e o codigo usa os ids como vieram.

## Aprendizados

- Os vertices do /route pedestre do Valhalla coincidem (0 m) com os nos de cruzamento da malha OSM local:
  da para cruzar as duas fontes sem tolerancia grande.

## Desfecho e Validacao Real

- Vermelho registrado com os seis testes de criterio antes da implementacao; suite do laboratorio verde.
- Com a malha OSM real e o Valhalla local (receita hierarquica, limites 200/400 m), trechos das paradas
  agrupadas:
  - romaneio de teste: A* e Valhalla, 8 de 8 trechos com calcada, 5 terminam do lado do pino e 0 do lado
    errado (os outros 3 voltam a ancora), 2 travessias de troca de lado, 6 travessias de esquina nos dois.
  - 06-07: A* 50 trechos, 35 do lado do pino, 0 errados, 16 trocas de lado, 25 esquinas; Valhalla 47
    trechos, 33 do lado do pino, 0 errados, 12 trocas de lado, 22 esquinas.
  - Caminhada igual a de antes (so desenho): 747 m e 3,43 km no A*.
- Gates pelo `task gates`: tipos, lint, testes e build.

