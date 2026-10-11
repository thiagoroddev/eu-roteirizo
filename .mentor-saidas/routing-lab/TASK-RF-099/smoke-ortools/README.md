# Smoke local do POST /solve · TASK-RF-099

Este artefato verifica a observabilidade de transporte do OR-Tools no runner real: as receitas individual e agrupada chegaram ao bridge local, tiveram request e response correlacionados por `attemptId`, e gravaram corpos e hashes no `events.ndjson`.

## Execução registrada

- Data: 2026-10-10 22:16:22 America/Sao_Paulo (2026-10-11T01:16:22.412Z UTC).
- Bridge: `ortools-local-bridge`, OR-Tools 9.15.6755, `127.0.0.1:5050`.
- Cenário: `TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/scenario-normal-open.json`, quatro entregas sintéticas `TEST-*`, sem dados associados a pessoas.
- Receitas: `ortools-individual-v1` e `ortools-grouped-v1`.
- Resultado: rodada `completed`; dois `POST /solve` com HTTP 200, cada um com request/response body, SHA-256 e `attemptId`; sequência dos 60 eventos contínua. As duas tentativas foram válidas e retornaram 500 m e 672 s de tempo modelado.

## Reprodução

Inicie o bridge local com o ambiente Python/OR-Tools disponível:

```sh
env PYTHONPATH=/tmp/routing-lab-ortools-site ROUTING_LAB_PYTHON=/usr/bin/python3.14 /usr/bin/python3.14 __utilidades-back-office__/routing-lab/providers/ortoolsServer.py --port 5050
```

Em outro terminal, execute o harness que invoca diretamente `runLabCli`:

```sh
./node_modules/.bin/vitest run --config .mentor-saidas/routing-lab/TASK-RF-099/smoke-ortools/vitest.config.ts
```

O harness tem um config Vitest isolado para não ser coletado pela suíte global (ele requer o bridge local). O `tsx` declarado no `package-lock.json` não estava instalado no `node_modules` desta sessão; por isso o runner TypeScript foi carregado pelo Vitest, que já está instalado, sem alterar dependências nem acessar a rede externa. O harness usa o mesmo `runLabCli` e sobrescreve os artefatos desta pasta ao repetir.

## Limite da evidência

O grafo desta execução é sintético (`synthetic_geodesic_v1`) e a elegibilidade operacional estrita é `false`. Portanto, estes números não provam qualidade de rota nem eficiência e não comparam as receitas em termos de precisão. A evidência prova somente que o fluxo real do laboratório captura as chamadas HTTP locais do solver. A suíte fake determinística cobre os casos de sucesso, HTTP não-2xx, transporte, cancelamento, falha do diário e equivalência com/sem observador.

Os payloads preservam os dados operacionais usados para reprodução. Endereços, números e IDs isolados não são tratados como dados pessoais neste projeto sem associação a pessoas.
