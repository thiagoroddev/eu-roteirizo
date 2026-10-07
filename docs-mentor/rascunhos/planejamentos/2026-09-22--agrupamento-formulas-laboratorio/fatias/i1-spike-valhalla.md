# I1-S · Viabilidade do Valhalla no PC — TASK-SPIKE-004

Fatia do épico TASK-RF-059. Aprovada pelo mantenedor em 30/09/26 como **teste de viabilidade antes de mudar o plano da TASK-RF-083**. Não autoriza integração no laboratório nem promete esforço ou resultado. Saída do tipo `relatorio`, em `.mentor-saidas/valhalla-viabilidade/`, fora do git (`contexto.laboratorio.saidas`).

## Pergunta

O Valhalla, rodando no PC com o recorte do Rio, serve como provedor de rotas e matriz do laboratório, para carro e pedestre, e como se comporta em semáforos e travessias?

## Por que não integrar direto

Revisão aceita em 30/09/26, corrigindo a proposta anterior da IA:

- **Carro:** o impacto de parada (semáforo ou placa de parada) entra em `c.cost`, que só pesa na escolha do caminho (`src/sif/autocost.cc:605`, `AutoCost::TransitionCost`). A duração `c.secs` recebe outra função, `OSRMCarTurnDuration` (`:558`), cujo conteúdo não foi verificado. "Evitar semáforo" e "somar a espera ao tempo" precisam ser medidos separadamente.
- **Pedestre:** a travessia de interseção soma em `c.secs` e em `c.cost`, de 0 a 15 s conforme o impacto de parada (`src/sif/pedestriancost.cc:85` e `:809-813`).
- **Semáforo no impacto de parada:** o impacto (0 a 7) é calculado na construção dos ladrilhos pela classe das vias e vai a pelo menos 4 com semáforo ou placa de parada (`src/mjolnir/util.cc:344-345`). Os valores são constantes no código, não opções de consulta.
- **Integração:** `RoadRoutingProvider.findRoute` (`providers/localRoadProvider.ts:27`) e os circuitos pedestres são síncronos. Chamar o Valhalla por HTTP exige preparar matriz, circuitos e proveniência de forma assíncrona. É trabalho próprio, sem estimativa até o teste passar. A divergência Worker/CLI (`node/run.ts:125-126`) não se resolve sozinha com a troca de motor.
- **Android:** o Valhalla no celular (`2026-09-14--base-final-motor-e-app-mobile.md`) é hipótese de integração, não pacote pronto.

## Fase 1 · PC (esta tarefa)

Critérios de aprovação:

1. **Montagem:** Valhalla em Docker com o recorte do Rio. Registrar tempo de construção dos ladrilhos, disco e memória parado e em uso.
2. **Rotas e matriz:** nos romaneios de 25/09 (Ipanema, `__utilidades-back-office__/romaneios/25-09-26/`) e 29/09 (`29-09-26/`), carro e pedestre por `/route` em todos os pares consecutivos e pela matriz `/sources_to_targets`. **Passa** se a duração da matriz e a da rota divergirem no máximo 2% em cada par.
3. **Semáforo, caminho e tempo em separado:** em 3 casos com semáforo no caminho e alternativa próxima, verificar se o caminho muda, se a duração muda e comparar com o Google Maps. **Registra fato** (por exemplo, "carro: muda caminho, não tempo"), sem nota de passar ou falhar.
4. **Desempenho:** matriz 66×66 em até 5 s, no carro e a pé. **Passa** se ambas cumprirem.
5. **Comparação com o A* atual:** diferença de distância e duração por par entre Valhalla e `LocalRoadProvider`/`LocalWalkingProvider`, para saber o quanto os resultados das receitas mudariam. **Registra fato.**

Os limites de 2% e 5 s foram propostos pela IA e aprovados pelo mantenedor em 30/09/26.

## Fase 2 · M35 (pendência registrada, fora desta aprovação)

Provar a viabilidade nativa do Valhalla no Samsung M35 antes de tratá-la como caminho do produto. Referência: discussão de integração móvel no repositório do Valhalla (`github.com/valhalla/valhalla/discussions/4509`). Tarefa própria quando priorizada.

## Desdobramento

- **Passa (1, 2 e 4):** planejar o Valhalla como provedor do laboratório (preparação assíncrona, circuitos, proveniência, paridade Worker/CLI) e reescrever o plano da TASK-RF-083 a partir do fato registrado no critério 3. Mantém a D1: receitas individuais passam a decidir por tempo.
- **Não passa:** a TASK-RF-083 segue o plano de `i1-penalizacao-semaforos.md`, corrigindo o A* atual.

Em ambos os casos, as receitas individuais que decidem por distância (`algorithms/nearestNeighbor.ts`, `cheapestInsertion.ts`, `twoOptDirected.ts`, `relocate.ts`) continuam precisando decidir por tempo para que qualquer punição mude as escolhas.

## Fora do escopo

Integrar no laboratório, alterar receitas, alterar o app, compilar versão própria do Valhalla, servidor em VPS.
