# TASK-DOC-013 · ADR: testes automatizados não usam rede real nem serviço externo (restrição reconfirmada em três tarefas, entre elas TASK-RF-097 e TASK-RF-098; a regra M3 do mentor exige ADR na terceira reconfirmação)

## Plano (Portão 1)

**Problema.** A restrição "não usar rede real nos testes" foi reconfirmada em várias tarefas (TASK-RF-097, TASK-RF-098, TASK-RF-099, TASK-BG-082), em duas redações: "Não usar rede real nos testes automatizados." e "Testes automatizados de rede não dependem de serviço externo." A regra M3 do mentor exige ADR na terceira reconfirmação. O Overpass está fora do ar desde 15/10/26 (502, fila cheia), o que mostra o custo de um teste depender dele.

**Estado do código.** Não há guarda global. Oito arquivos de teste trocam o `fetch` por stub por conta própria. Todo acesso à rede do código passa por `fetch` (o único outro cliente, `__utilidades-back-office__/consultaRiscoCorreiosAPI.ts`, é um script sem teste). Os testes do OR-Tools (`routing-lab/providers/ortoolsClient.test.ts`, `ortoolsServer.test.ts`, `spikes/ortools/spike.test.ts`) sobem um servidor Python local e falam com `127.0.0.1`: é loopback com processo do próprio teste, não serviço externo.

**Nome canônico.** Testes herméticos (hermetic tests).

**Alternativas.**
1. Só a ADR em texto: cumpre a M3, mas é lei sem mecanismo, que o núcleo não aceita.
2. **Guarda no `fetch` global do setup de testes (adotada):** cobre todo o código, porque nada usa outro cliente HTTP, e não traz dependência nova.
3. msw ou nock com `disableNetConnect`: mais completos, mas são dependência nova para o que uma guarda de cerca de 20 linhas resolve.

**O que muda, arquivo por arquivo.**
- `docs-mentor/arquitetura/ADR/ADR-013.md`: nova ADR. Testes automatizados não acessam rede externa (Overpass, Valhalla, OSRM, Nominatim, proxies). É permitido o loopback (`127.0.0.1`, `localhost`, `[::1]`) com um processo que o próprio teste sobe e encerra. Dados de malha vêm de fixtures versionadas.
- `src/setupTests.ts`: guarda que embrulha o `fetch` global. Um host fora do loopback lança erro com o host e a ADR-013. URL relativa resolve contra o `location` do jsdom, que é localhost, e passa.
- `src/__tests__/setupTests.network.test.ts`: casos "barra host externo", "deixa passar o loopback" e "stub substitui a guarda".
- `docs-mentor/contexto.json`: acrescenta "ADR-013: testes herméticos, sem rede externa." em `arquitetura.adrs`.
- `TASK-DOC-013.json` e `.md`: registro.

**Critérios de aceite.**
1. A ADR-013 registra contexto, decisão, consequências e alternativas descartadas.
2. Um `fetch` para host externo dentro de um teste lança erro que nomeia o host e a ADR-013.
3. Um `fetch` para `127.0.0.1`, `localhost` e `[::1]` chega ao `fetch` original.
4. `vi.stubGlobal('fetch', ...)` continua substituindo a guarda.
5. A suíte inteira passa com a guarda ligada (`task gate TASK-DOC-013 testes`, com `ROUTING_LAB_PYTHON`).

**Riscos.** Um teste que hoje bata na rede sem ninguém perceber passa a falhar. É exatamente o que a guarda deve mostrar: se acontecer, corrijo o stub nesta tarefa e registro.

**Proporcionalidade.** Pediram uma ADR. Proponho a ADR, uma guarda de cerca de 20 linhas e o teste dela. É do tamanho do pedido, porque a lei precisa de mecanismo e este é o mais barato.

**Achado fora do escopo (§6, item 4).** O `contexto.json` cita as ADR-001 a ADR-011, mas `docs-mentor/arquitetura/ADR/` só tem o arquivo da ADR-012. Não corrijo aqui.

**Avaliação.** Planejamento e execução são P, de complexidade baixa (dimensão: validação discriminatória). Perfil econômico, effort baixo.

## Decisoes tomadas
PREENCHER: o que foi decidido durante a execucao, e por que

## O que nao foi feito, e por que
PREENCHER: escopo recusado, adiado, ou impossivel agora

## Testes de descoberta
PREENCHER: bordas que so apareceram ao implementar e viraram teste. "Nenhuma" e' resposta

## Aprendizados
PREENCHER: o que a proxima tarefa deveria saber. "Nada" e resposta legitima

## Roteiro Sugerido de Validacao Manual (Usuario)
PREENCHER: o que ja esta pronto para testar e sugestoes de passos praticos para o operador verificar no app (orientativo/sem bloqueio em prototipo)

## Desfecho e Validacao Real
PREENCHER: resultado da validacao manual e comportamento real observado no app, armadilhas de ambiente/concorrencia/UX e conclusao dos gates
