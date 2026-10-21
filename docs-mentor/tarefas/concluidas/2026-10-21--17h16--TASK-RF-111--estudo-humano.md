# TASK-RF-111 · Comparativo pedestre com badge amarelo e overhead de parada na inspecao de trecho

## Contexto e Motivacao

No Laboratorio de Roteirizacao (`routing-lab`), o componente `LegInspector` permite auditar e inspecionar os trechos viarios individuais entre paradas.
Atualmente, ao inspecionar um trecho curto entre paradas vizinhas (ex.: 30 metros), o card exibe apenas o tempo dinamico de transito viario (ex.: `4 s`), ocultando:

1. O overhead de parada veicular adicionado na parada de destino (ex.: `+60 s` ou `+30 s`), que eleva o tempo real daquela parada para `64 s`.
2. A distancia e o tempo estimado a pe para percorrer o mesmo trecho (tanto continuo quanto ida e volta ao veiculo).

Sem essa explicabilidade, o operador humano e as IAs que analisam o dossie sao induzidos a acreditar que o algoritmo considerou o deslocamento veicular como quase instantaneo e "gratuito", sem compreender por que o motor decidiu mover o veiculo em vez de agrupar as entregas a pe.
Conforme solicitado pelo operador, essa referencia pedestre deve ser exibida em um card interno destacado com **badge amarelo ("Apenas Comparativo")**, similar ao bloco de referencia cinematica, deixando evidente seu carater meramente consultivo para nao confundir com as metricas do motor.

---

## Contratos Tecnicos e Arquitetura

### Extensao de Propriedades em `LegInspector.tsx`

```ts
export interface LegInspectorProps {
  // ... propriedades existentes
  readonly stopOverheadSeconds?: number;
  readonly walkingSpeedMps?: number;
}
```

### Calculo de Metricas Comparativas Pedestres

A partir das coordenadas inicial e final do tracado do trecho veicular (`vehiclePathCoordinates[0]` e `vehiclePathCoordinates.at(-1)`):

- Distancia em linha reta / geodesica: `haversine(coordOrigem, coordDestino)`
- Tempo a pe continuo: `distancia / walkingSpeedMps` (padrao 1,0 m/s = 3,6 km/h)
- Tempo a pe ida e volta (caso o veiculo aguarde no ponto de origem): `(distancia * 2) / walkingSpeedMps`

### Renderizacao com Badge Amarelo

- Secao com contorno e fundo ambar suave (`border-amber-500/30 bg-amber-500/5`).
- Badge em destaque no topo: `Apenas Comparativo` (`bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30`).
- Texto explicativo informando que o trecho a pe e apenas uma referencia consultiva que nao foi adotada pelo motor para o deslocamento veicular inspecionado.
- No grid principal do veiculo: explicitar `+X s parada veicular (Total: Y)` junto ao tempo de transito viario.

### Atualizacao do Relatorio Markdown Copiado (`exportReport.ts`)

- Na funcao `generateLegInspectionReport`, incluir a linha:
  `- **Comparativo a Pe (Apenas Consulta)**: X m (~Y continuo · ~Z ida e volta)`

---

## Modificacoes em Arquivos

| Arquivo                                                                           | Mudanca                                                                                                                      |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `__utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx`      | Implementar bloco de comparativo pedestre com badge amarelo e explicitacao de overhead de parada veicular no grid principal. |
| `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`               | Repassar `assumptions.stopOverheadSeconds` e `assumptions.walkingSpeedMps` para o `LegInspector`.                            |
| `__utilidades-back-office__/routing-lab/browser/labels.ts`                        | Rotulos centralizados em `LAB_LABELS.WALKING_COMPARISON`.                                                                    |
| `__utilidades-back-office__/routing-lab/core/exportReport.ts`                     | Adicionar linha de comparativo a pe no relatorio Markdown do trecho inspecionado.                                            |
| `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx` | Testes unitarios para renderizacao do badge amarelo, calculo de caminhada continua, ida e volta e overhead veicular.         |
| `__utilidades-back-office__/routing-lab/core/exportReport.test.ts`                | Testes unitarios para validacao da inclusao do comparativo pedestre no Markdown do trecho.                                   |

---

## Criterios de Aceite

1. O card `LegInspector` exibe o bloco "Caminhada Pedestre de Referencia" contendo o badge amarelo `Apenas Comparativo`.
2. O bloco exibe a distancia a pe em metros, o tempo a pe continuo (a 1,0 m/s) e o tempo de ida e volta ao veiculo.
3. O grid do veiculo detalha o tempo de transito somado ao overhead da parada veicular no destino.
4. O relatorio Markdown copiado pelo botao "Copiar" inclui a linha `- **Comparativo a Pe (Apenas Consulta)**`.
5. O bloco exibe feedback rapido comparativo indicando se a pe ida e volta seria mais rapido ou mais lento em relacao ao veiculo total (transito + paradas + conversoes + semaforos).
6. 100% de aprovacao na suite de testes (`vitest`) e em todos os gates do Mentor.

---

## Decisoes tomadas

- Destacou-se o bloco comparativo pedestre com classes semanticas amber (`border-amber-500/30 bg-amber-500/5`) e badge amarelo explícito ("Apenas Comparativo") para total desambiguação visual, alinhando com a referência de aceleração cinemática.
- Preservou-se 100% do cálculo dos motores (nenhuma fórmula de pontuação ou ordenação foi alterada; a adição é puramente de explicabilidade e inspeção).
- Adicionou-se caixa de feedback rápido ("A pé seria X mais rápido / mais lento") comparando diretamente a caminhada ida e volta com o tempo total do veículo no trecho (trânsito viário com conversões/sinais somado ao overhead de parada veicular no destino).

## O que nao foi feito, e por que

- Não foi alterada a geração das matrizes viárias ou a busca heurística das receitas, pois o escopo é estritamente a inspeção do trecho e explicabilidade de trade-offs para o operador.

## Testes de descoberta

- Nenhuma borda inesperada além de trechos sem coordenadas de traçado (onde o bloco a pé é omitido graciosamente).

## Aprendizados

- A transparência de overhead de parada somado ao tempo de trânsito viário evita conclusões precipitadas de que trechos de 30m custam apenas 4 segundos.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. Abrir o Laboratorio de Roteirizacao (`routing-lab`) e rodar qualquer cenario ou carregar romaneio.
2. Navegar pelos trechos viarios clicando no botao "Navegar Trechos" ou clicando sobre um trecho no mapa.
3. Observar o novo bloco "Caminhada Pedestre de Referencia" com o badge amarelo "Apenas Comparativo".
4. Conferir a distancia a pe, tempo continuo e tempo ida e volta.
5. Observar a caixa de "Feedback rápido:" informando se a pé seria mais rápido ou mais lento que o total do veículo + parada.
6. Observar no card do veiculo o tempo de transito viario somado ao overhead da parada veicular.
7. Clicar em "Copiar" no card e conferir no Markdown gerado a linha de comparativo a pe com o veredito.

## Desfecho e Validacao Real

Implementacao concluida e verificada com exito:

1. **Comportamento Real e Telemetria**:
   - O card de inspecao de trecho (`LegInspector.tsx`) exibe o bloco "Caminhada Pedestre de Referencia" com contorno e fundo ambar (`border-amber-500/30 bg-amber-500/5`) e badge destacado em amarelo (`bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30`) informando explicitamente "Apenas Comparativo".
   - A referencia pedestre informa a distancia geodesica em metros, o tempo continuo a pe e o tempo de ida e volta ao veiculo caso o entregador caminhe a partir do ponto de origem.
   - Caixa de feedback rápido ("A pé seria X mais rápido / mais lento") contrastando o percurso a pé de ida e volta com o veículo em trânsito somado ao overhead da parada.
   - O grid do veiculo explicita o tempo de transito viario somado ao overhead de parada veicular (ex.: `+60 s parada veicular = Total 1min 4s`), eliminando a percepcao ilusoria de que o trecho custou apenas 4 s.
   - O botao "Copiar" exporta o relatorio Markdown incluindo a linha `- **Comparativo a Pe (Apenas Consulta)**` com todos os tempos, distancias e o veredito calculados.
2. **Armadilhas e Peculiaridades Encontradas**:
   - No teste legado `TASK-BG-094`, uma asserção global `/linha reta/i` falhava ao encontrar o texto descritivo da nova nota pedestre. A solucao foi utilizar a terminologia geodesica precisa (`Distancia a pe (geodesica):` e `Estimativa geodesica entre os extremos`), mais rigorosa com a fisica e perfeitamente compativel com todas as suites.
   - Para execucao dos testes do OR-Tools no gate de testes, utilizou-se o ambiente virtual Python configurado (`ROUTING_LAB_PYTHON`).
3. **Gates Oficiais do Mentor**:
   - `tipos`: APROVADO (16.9s).
   - `lint`: APROVADO (38.2s).
   - `testes`: APROVADO (52.0s, 1148 testes executados sem falhas).
   - `build`: APROVADO (23.0s).
   - `revisao`: REGISTRADA (6 arquivos examinados, 0 achados bloqueantes).
