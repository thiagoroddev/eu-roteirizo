# I1a · Valhalla local como motor de rotas do laboratório — TASK-RF-084

Requisito RF-71; fatia do épico TASK-RF-059 (Standard, esforço M/G). Plano para o Portão 1, preparado em 30/09/26 depois da TASK-SPIKE-004. **Não autoriza execução.** A calibração de velocidade e espera de semáforo fica na TASK-RF-083 (I1b), que depende desta.

## Pedido

Testar o Valhalla no laboratório sem compilar, usável sem recriar a interface. Decisões do mantenedor em 30/09/26: começar pelo que o Valhalla aceita por consulta; compilar só se a calibração mostrar necessidade.

## Levantamento no código

1. **Os provedores são síncronos e chamados muitas vezes.** `RoadRoutingProvider.findRoute` (`providers/localRoadProvider.ts:27`) monta a matriz das entregas (`core/runner.ts:203`) e a das paradas (`:246`), e reconstrói as tentativas (`:377`). `LocalWalkingProvider` (`findWalkingSegment`, `findWalkingCircuit`) é chamado no agrupamento, dentro de laços de grupos candidatos (`grouping/preRouting.ts:198`, `:221`, `:405`, `:433`), e na avaliação (`core/evaluateGrouped.ts:135`, `core/runner.ts:398`). O runner tipa o provedor pedestre como a classe concreta (`core/runner.ts:55`).
2. **O circuito a pé é soma de trechos** âncora → membros → âncora (`providers/localWalkingProvider.ts:208`).
3. **Todos os pontos são conhecidos antes da rodada.** Âncoras de parada são a projeção da entrega na rua ou o extremo fixo (`grouping/preRouting.ts:224`, `:238`, `:432`, `:452`); a referência humana traz as próprias âncoras. O universo é: coordenadas das entregas, projeções, extremos e âncoras da referência. No romaneio de 66 entregas, cerca de 170 pontos, 28.900 pares, dentro do limite de 40.000 já configurado.
4. **A matriz do Valhalla sai numa chamada** (SPIKE-004: 1,2 s no carro e 0,3 s a pé para 66 pontos). O navegador precisa chamar com `Content-Type: text/plain`, porque o serviço responde 405 à pré-checagem CORS.
5. **Seletor sem tela nova:** o status da malha fica no card da fórmula e do botão "Executar Receitas" (`browser/LaboratoryPage.tsx:301-312`). As velocidades da bancada vivem em `OperationalAssumptions` (`core/types.ts:142`), editadas no `FormulaEditorModal`.
6. **Paridade Worker/CLI:** o Worker cria provedores com as velocidades da bancada (`browser/lab.worker.ts:51-60`); o CLI os cria sem elas (`node/run.ts:125-126`).

## Nome canônico e alternativas

Provedor de rotas com **matriz pré-calculada e cache** (padrão de VROOM, OR-Tools e demais solucionadores: consultam uma matriz, não o motor, durante a busca).

- **Recomendada: preparo em lote + consulta síncrona.** Um `preparar(pontos)` assíncrono antes da rodada busca a matriz de carro e de pedestre; `findRoute`, `findWalkingSegment` e `findWalkingCircuit` respondem do cache. Mantém receitas, agrupamento e avaliação como estão.
- Tornar provedores e runner assíncronos: toca agrupamento, avaliação e receitas; milhares de chamadas HTTP no agrupamento. Descartada.
- Usar o Valhalla só nas matrizes e o A* no resto: números misturados entre agrupamento, sequência e avaliação. Descartada.

## Decisões para o Portão 1

- **D1. Geometria do mapa.** Recomendação: buscar o desenho (`/route`) só dos trechos das tentativas finais, num segundo preparo antes da reconstrução, em paralelo limitado. Sem isso, o mapa mostra linhas retas. No modo Valhalla, a calçada deslocada da RF-079 não se aplica: o desenho a pé é o do Valhalla, que usa calçadas e caminhos mapeados.
- **D2. Serviço fora do ar.** Recomendação: não iniciar a rodada e mostrar como subir (`node __utilidades-back-office__/valhalla/servir.mjs`) ou trocar para o motor local. Sem troca silenciosa. Par ausente no cache durante a rodada (não deveria ocorrer) usa o A* local para aquele par e fica contado na evidência.
- **D3. Velocidades na I1a.** Recomendação: pedestre recebe a velocidade da bancada (`walking_speed` do Valhalla); carro fica com as velocidades do Valhalla, registradas como tal. Teto ou velocidade fixa do carro é calibração da I1b.
- **D4. CLI.** Recomendação: `--motor valhalla` no `node/run.ts`, e o CLI passa a usar as velocidades da bancada nos dois motores, fechando a divergência atual.

## Mudança proposta, arquivo por arquivo

Todos em `__utilidades-back-office__/routing-lab/`. **Nenhum arquivo do app (`src/`) muda.**

1. `providers/valhallaProvider.ts` (novo) e teste: cliente HTTP (`text/plain`, tempo-limite, cancelamento), `ValhallaRoadProvider` e `ValhallaWalkingProvider` com `preparar(pontos)`, cache por par ordenado, `preparar trajetos`, evidência com `providerId` `valhalla` e `profileId` com versão, data dos ladrilhos e opções de custo.
2. `providers/localWalkingProvider.ts`: extrair a interface `WalkingRoutingProvider` que a classe já cumpre, sem mudar comportamento.
3. `core/runner.ts`: tipar o pedestre pela interface; chamar o preparo de trajetos, quando o provedor oferecer, antes da reconstrução.
4. `core/types.ts`: motor de rotas na bancada (`local` | `valhalla`), com padrão `local`.
5. `browser/workerProtocol.ts` e `browser/lab.worker.ts`, com testes: motor na requisição; universo de pontos; preparo antes de `executeLabRun`; erro claro se o serviço não responder.
6. `browser/LaboratoryPage.tsx` e teste: seletor "Motor de rotas" no card da malha, com status do serviço.
7. `node/run.ts` e teste: `--motor valhalla` e velocidades da bancada.

Estimativa: 7 grupos, cerca de 12 arquivos com testes, acima do limite de uma fatia. Divisão provável, a confirmar no Portão 1: **I1a-1**, núcleo (itens 1 a 4 e 7, com provedor, runner e CLI); **I1a-2**, bancada (itens 5 e 6). Contrato entre elas: provedor com `preparar` e evidência; a bancada só escolhe o motor.

## Critérios que podem refutar o plano

- Com o cache preparado, nenhuma chamada HTTP acontece durante agrupamento e receitas (teste com cliente falso contando chamadas).
- Motor local selecionado: resultados idênticos aos atuais (prova de que o padrão não mudou).
- Motor Valhalla: tempo e distância de cada par iguais aos da matriz do Valhalla; circuito a pé igual à soma dos trechos.
- Serviço fora do ar: a rodada não inicia e a mensagem diz como resolver.
- Mesmo romaneio, motor e parâmetros no Worker e no CLI: mesma sequência e mesmas métricas.
- Rodada gravada identifica motor, versão e ladrilhos; histórico com motor local continua legível.
- Adicionar ou remover a referência humana continua sem alterar candidatas (invariante da BG-032).

## Riscos

- Preparo de cerca de 170 pontos: estimativa de 8 a 10 s no carro, a medir; mostrar progresso.
- Resultados mudam no modo Valhalla (velocidades otimistas, caminhada mais curta). É o que se quer testar, e o motor fica registrado na rodada.
- Encaixe em avenida de pista dupla pode gerar voltas grandes (par 59 da SPIKE-004); registrar casos, sem corrigir aqui.
- Valhalla e laboratório em processos separados: o laboratório passa a depender do serviço ligado no modo Valhalla.

## Proporcionalidade

Pediram testar o Valhalla no laboratório sem recriar a interface. Proponho um provedor com preparo em lote que responde do cache, um seletor na bancada e o mesmo motor no CLI. É do tamanho do pedido porque as receitas, o agrupamento e a avaliação ficam como estão; muda só a origem dos números. Sem dependência nova, sem compilar, sem mudança no app.

## Fora do escopo

Velocidade do carro, espera de semáforo e receitas individuais por tempo (I1b, TASK-RF-083); correção de encaixe em pista dupla; fork ou compilação do Valhalla; Valhalla no Android.
