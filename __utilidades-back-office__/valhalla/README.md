# Valhalla local do laboratório

Motor de rotas [Valhalla](https://github.com/valhalla/valhalla) rodando na própria máquina, para o laboratório de roteirização. Sem Docker e sem servidor: o pacote Python oficial `pyvalhalla` traz o Valhalla compilado para Windows e Linux. Criado na TASK-SPIKE-004 (teste de viabilidade); o laboratório ainda não usa este motor.

Tudo o que é baixado ou gerado fica em `.local/`, fora do git.

## Pré-requisitos

| | Windows | Ubuntu 24.04 |
|---|---|---|
| Node | 22 ou mais novo | `sudo apt install nodejs npm` (ou nvm) |
| Python | 3.12 ou mais novo, pelo python.org | `sudo apt install python3 python3-venv` |

## Uso

A partir da raiz do repositório:

```bash
node __utilidades-back-office__/valhalla/preparar.mjs
```

Cria o ambiente Python em `.local/venv`, instala `pyvalhalla==3.9.0`, baixa o recorte OSM do Rio (BBBike, ~38 MB) e constrói os ladrilhos (~60 MB, menos de um minuto). Rodar de novo só refaz a configuração. `--atualizar-recorte` baixa o OSM de novo; `--reconstruir` refaz os ladrilhos.

```bash
node __utilidades-back-office__/valhalla/servir.mjs
```

Sobe o serviço em `http://127.0.0.1:8002` (Ctrl+C encerra). Teste: `http://127.0.0.1:8002/status`.

```bash
npx tsx __utilidades-back-office__/valhalla/medir.ts
```

Mede rotas, matriz, semáforos e a comparação com o A* do laboratório nos romaneios de 25/09 e 29/09. Resultado em `.mentor-saidas/valhalla-viabilidade/<data>/` (`relatorio.json` e `resumo.md`). Precisa do serviço no ar e de internet (malha e semáforos do Overpass).

## Armadilhas conhecidas

- **Windows, `python -m valhalla <exe>` falha fora do venv ativado:** o `pyvalhalla` 3.9.0 procura o executável no PATH. Os scripts já rodam com o PATH do venv.
- **`--quiet` vem depois do executável:** `python -m valhalla valhalla_build_tiles --quiet ...`.
- **Matriz com "bad allocation":** com memória reservada entre requisições, o costmatrix degradou e passou a falhar a partir de 45 pontos. O `preparar.mjs` liga `thor.clear_reserved_memory`. Limite de pares da matriz elevado para 40.000 (padrão 2.500 não cabe um romaneio de 66 pontos).
- **CORS no navegador:** o serviço devolve `Access-Control-Allow-Origin: *`, mas responde 405 à pré-checagem (`OPTIONS`). Chamadas do navegador devem usar `POST` com `Content-Type: text/plain` ou `GET ?json=`.
- **Recorte muda toda semana:** o BBBike atualiza o arquivo; o hash do recorte usado fica em `.local/manifesto.json` e em cada relatório.
