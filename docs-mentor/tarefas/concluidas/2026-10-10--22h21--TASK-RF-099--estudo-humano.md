# TASK-RF-099 · Capturar chamadas HTTP do OR-Tools no diário incremental do laboratório

<!-- mentor:plano:inicio -->

## Plano técnico · continuação da C2b

### Objetivo

Registrar no mesmo `events.ndjson` a requisição efetivamente enviada a `POST /solve`, a resposta ou falha de transporte, correlacionadas ao `runId` e `attemptId`. O contrato permanece no núcleo puro e a captura é opcional.

### Arquivos e critérios

- `core/runEvents.ts`: evento de provedor OR-Tools com método, path, hash e payload HTTP integral, mantendo o envelope v1.
- `core/recipe.ts` e `core/runner.ts`: propagar publisher e `attemptId` ao contexto da receita.
- `providers/ortoolsClient.ts`: observar somente `/solve`, sanitizar URL/erro e propagar falha do writer sem convertê-la em falha do solver.
- `algorithms/ortoolsRecipe.ts`: correlacionar receitas individual e agrupada.
- `node/run.ts`: atualizar cobertura declarada; testes de client/runner/CLI cobrem sucesso, HTTP não-2xx, transporte, cancelamento, erro de sink, sequência e equivalência com/sem captura.
- `README.md` e `.mentor-saidas/routing-lab/TASK-RF-099/`: documentar e guardar smoke.

Aceite: evento request/response/error do solver com hash, caminho sem host/query e `attemptId`; duração HTTP separada de `solveDurationMs`; captura sem alteração do resultado; health-check não associado a tentativa; testes com fetch fake; endereços/números preservados como dados operacionais; sem nome/telefone/CPF ou identificador vinculado a pessoa; quantidade de pontos não inferida de pacotes.

### Alternativas e riscos

Observador no cliente de domínio associa o pedido à tentativa; interceptador global pode capturar health-check ou tráfego alheio. Pino/OpenTelemetry fornecem transporte, não correlação científica, e adicionam infraestrutura. O corpo da matriz amplia o arquivo em O(n²) e sua cópia afeta o tempo observado; não usar a execução instrumentada como benchmark. Worker/browser, Overpass e decisões internas do solver continuam fora desta fatia.

### Validação

Fakes determinísticos para sucesso, erro HTTP, rede, cancelamento e falha do sink; integração local Python opcional. Executar typecheck, lint, suíte com ambiente OR-Tools fixado e build.

<!-- mentor:plano:fim -->

## Decisões tomadas

- Reusar o diário incremental e envelope da RF-098.
- Correlacionar `POST /solve` pelo `attemptId`, sem interceptador global.
- Manter duração HTTP distinta de `solveDurationMs` interno.
- Preservar integralmente endereço, número e IDs canônicos necessários à reprodução da rota; não persistir host/query/header nem adicionar nome, telefone, CPF ou identificador que vincule a entrega a pessoa. O processo de revisão documenta essa classificação para evitar falsos positivos de privacidade.

## O que não será feito nesta fatia

- Eventos do Worker para UI, IndexedDB ou logs visíveis no navegador.
- Captura Overpass e eventos internos do C++ do OR-Tools.
- Auditoria automática, geração de campanhas ou eficiência.
- Alteração de custos, sequência, agrupamento ou motor.

## Desfecho e Validação Real

PREENCHER após implementação, revisão, smoke e gates.

## Desfecho e Validação Real

A captura foi verificada no runner real contra `ortools-local-bridge` com OR-Tools 9.15.6755. As receitas `ortools-individual-v1` e `ortools-grouped-v1` concluíram com tentativas válidas; o diário tem 60 eventos sequenciais e dois pares de `provider.request`/`provider.response` para `POST /solve`, HTTP 200, com corpos, hashes SHA-256 e `attemptId` correspondentes. O resumo registra 500 m e 672 s modelados em ambas.

Esse resultado não mede precisão nem eficiência: as quatro entregas são sintéticas, a malha é `synthetic_geodesic_v1` e a elegibilidade estrita é falsa. A prova confirma somente a instrumentação e a resposta de transporte. Os casos discriminatórios de sucesso, HTTP não-2xx, erro de rede, cancelamento, falha do writer, sequência e equivalência com/sem observador passam nos testes determinísticos. A suíte do projeto passou com 2.015 testes; também passaram TypeScript, lint e build.

Durante o fechamento, a suíte global coletou inicialmente o harness local e falhou porque o bridge não estava ligado; os 2.015 testes do produto passaram naquela execução. O harness foi renomeado para fora do padrão global e recebeu config isolado. A execução dedicada voltou a passar (1 teste), e a bateria formal completa passou na repetição seguinte. O `tsx` consta no lockfile, mas o binário não estava instalado neste `node_modules`; rodei o mesmo `runLabCli` pelo Vitest, sem instalar dependências. A reprodução e os hashes estão em `.mentor-saidas/routing-lab/TASK-RF-099/smoke-ortools/`.

A revisão final ficou sem achados. O falso positivo anterior que classificava `del_addr` isolado como dado pessoal foi retirado: a regra agora é explícita nos padrões de revisão do projeto. Endereço, número, CEP, coordenada e ID canônico sem associação a uma pessoa são dados operacionais e permanecem nos eventos para reprodução; nomes, telefone, CPF e identificadores que realmente vinculem alguém continuam protegidos. Esta fatia não alterou cálculo, ordenação, agrupamento ou interface. A validação manual de navegador/aparelho foi dispensada porque o gate do projeto é destinado a UI, gestos, PWA, mapa e deploy; a integração do solver foi exercitada localmente.

```json mentor:memoria
{
  "resultado": "TASK-RF-099 conclui a captura correlacionada das chamadas HTTP do OR-Tools no diário do laboratório; todos os gates passaram e a revisão não encontrou defeitos.",
  "aprendizados": [
    "O smoke local precisa ficar fora da descoberta automática global porque depende de um bridge Python ativo; use config dedicado e guarde eventos, resumo e hashes.",
    "Executar receitas com observabilidade mede a chamada e adiciona custo de serialização/gravação; não use esta rodada sintética como benchmark de eficiência.",
    "Endereço, número e ID de localização isolados são dados operacionais neste projeto; revisão deve procurar vínculo real com pessoas, não ocultar a entrada necessária à reprodução."
  ],
  "limites_conhecidos": [
    "Eventos do Worker/browser, tráfego Overpass e decisões internas do solver C++ ainda não são capturados.",
    "O smoke usa grafo sintético e quatro entregas artificiais; não valida a correção do caso de Ipanema nem eficiência de receita.",
    "O ambiente desta sessão não tinha o executável tsx instalado, apesar de estar declarado no lockfile; a reprodução ocorreu por Vitest com Python/OR-Tools local disponível."
  ]
}
```
