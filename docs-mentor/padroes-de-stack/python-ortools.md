# python-ortools

Papel no projeto: Solver combinatorial avançado e metaheurísticas de roteamento para comparação no laboratório · Versão: Python 3.10+, ortools >= 9.15.0

## Decidido

- Usar `ortools` estritamente como solver matemático consumidor de matrizes dirigidas N x N, sem acoplamento a motores de mapa ou APIs de geocodificação.
- Servir o adaptador local através de `http.server` nativo do Python (porta padrão 5050), sem frameworks externos pesados (Flask, FastAPI, Uvicorn).
- Modelar rotas abertas (open TSP) via dummy end node com custos zero de transição a partir de nós reais.
- Mapear status reais de busca do OR-Tools (`ROUTING_SUCCESS`, `ROUTING_FAIL_TIMEOUT`) sem emitir falso rótulo de `OPTIMAL`.
- Escalar custos de matrizes decimais por fator inteiro no callback de trânsito para evitar truncamento prematuro de precisão.
- Fixar o ambiente de integração em Python 3.14.4 e OR-Tools 9.15.6755, com dependências transitivas em `__utilidades-back-office__/routing-lab/requirements-ortools.txt`. A CI provisiona esse ambiente antes de executar os testes.
- Selecionar o interpretador dos testes por `ROUTING_LAB_PYTHON` ou `python3` do PATH. Não buscar ambientes virtuais em caminhos absolutos de outra máquina. Ausência de dependência ou falha do subprocesso reprova a integração.
- Habilitar CORS local irrestrito (`Access-Control-Allow-Origin: *`) e endpoint rápido `GET /health` para detecção de offline pelo laboratório.

## Por que

- `http.server` nativo elimina necessidade de instalar dependências de servidores WSGI/ASGI, mantendo o ambiente Python enxuto (apenas `ortools` instalado).
- Manter o solver 100% isolado de dados de ruas garante paridade metodológica, permitindo que qualquer um dos 3 motores do laboratório (Local A*, A* por tempo, Valhalla) gere a matriz de entrada.

## Não usamos

- Frameworks Web adicionais (Flask, FastAPI, Django): adicionam overhead de pacotes e complexidade desnecessária para um endpoint local de teste.
- Roteamento viário interno no Python (OSRM, GraphHopper): a malha oficial pertence ao laboratório de `eu-roteirizo`.
- Parsing de planilhas ou manipulação de dados pessoais dentro do serviço: o laboratório já realiza a ingestão e sanitização.

## Exemplo curto

```python
from ortools.constraint_solver import pywrapcp, routing_enums_pb2

manager = pywrapcp.RoutingIndexManager(n, 1, [start_node], [end_node])
routing = pywrapcp.RoutingModel(manager)
params = pywrapcp.DefaultRoutingSearchParameters()
params.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
solution = routing.SolveWithParameters(params)
```

## Revisar quando

- O OR-Tools for compilado oficialmente para WebAssembly (WASM) permitindo execução direta no browser sem runtime Python.
- Surgir necessidade de roteamento com frotas heterogêneas múltiplas (VRP) ou janelas de tempo ativas no produto público.
