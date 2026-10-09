# Valhalla local do laboratório

Motor de rotas [Valhalla](https://github.com/valhalla/valhalla) rodando na própria máquina, para o laboratório de roteirização. Sem Docker e sem servidor: o pacote Python oficial `pyvalhalla` traz o Valhalla compilado para Windows e Linux. Criado na TASK-SPIKE-004 (teste de viabilidade); hoje é o motor "Valhalla (Local)" do laboratório.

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

Cria o ambiente Python em `.local/venv`, instala `pyvalhalla==3.9.0` e `osmium==4.3.1`, baixa o recorte OSM do Rio (BBBike, ~38 MB) e a fronteira do Brasil (Overpass, ~12 MB), gera o banco de países (`admins.sqlite`) e constrói os ladrilhos (~60 MB). Do zero, menos de um minuto. Rodar de novo só refaz a configuração. `--atualizar-recorte` baixa o OSM de novo; `--atualizar-fronteira` baixa a fronteira de novo (e refaz banco e ladrilhos); `--reconstruir` refaz os ladrilhos.

### Banco de países: mão de direção (TASK-BG-073)

Sem o banco, o Valhalla zera `drive_on_right` em toda via e calcula o Rio como **mão inglesa**: conversão à esquerda "favorável" e à direita "desfavorável", o inverso do real, no tempo e na escolha do caminho. O `preparar.mjs` baixa a fronteira do Brasil (relação OSM 59470), converte para PBF com o `osmium`, roda `valhalla_build_admins` e **para com erro** se o banco não tiver o Brasil com mão à direita. Fonte, hash e países ficam no `manifesto.json`.

Medido em 09/10/26 (24 trechos da rota OR-Tools do romaneio 06-07-2026, mesmos pontos):

| | `drive_on_right` | direita (22) | esquerda (7) | `/route` | matriz |
|---|---|---|---|---|---|
| sem banco | false | 117 s (5,3 s cada) | 11 s (1,6 s cada) | 700 s | 691 s |
| com o Brasil | true | 52 s (2,4 s cada) | 29 s (4,2 s cada) | 653 s | 643 s |

Muda o motor: tempos e caminhos das rodadas Valhalla mudam (no trecho Parada #18 -> #19 o caminho padrão passou de 1,03 km/99 s para 1,59 km/86 s). Rodadas anteriores a 09/10/26 não são comparáveis com as novas. Conferido de novo com o banco: `traffic_signal_penalty`, `crossing_penalty` e `turn_penalty_factor` seguem sem efeito; `maneuver_penalty` segue só no custo.

```bash
node __utilidades-back-office__/valhalla/servir.mjs
```

Sobe o serviço em `http://127.0.0.1:8002` (Ctrl+C encerra). Teste: `http://127.0.0.1:8002/status`.

```bash
npx tsx __utilidades-back-office__/valhalla/medir.ts
```

Mede rotas, matriz, semáforos e a comparação com o A* do laboratório nos romaneios de 25/09 e 29/09. Resultado em `.mentor-saidas/valhalla-viabilidade/<data>/` (`relatorio.json` e `resumo.md`). Precisa do serviço no ar e de internet (malha e semáforos do Overpass).

## Armadilhas conhecidas

- **Recorte cortado gera banco de países vazio:** o recorte BBBike do Rio não traz a relação do país inteira; `valhalla_build_admins` sobre ele grava 0 países. Por isso a fronteira vem à parte.
- **Overpass recusa sem User-Agent:** responde 406. O `preparar.mjs` manda o cabeçalho e tenta um espelho de reserva.
- **Serviço no ar ao reconstruir:** pare o `servir.mjs` antes de `--reconstruir` e suba de novo depois.

- **Windows, `python -m valhalla <exe>` falha fora do venv ativado:** o `pyvalhalla` 3.9.0 procura o executável no PATH. Os scripts já rodam com o PATH do venv.
- **`--quiet` vem depois do executável:** `python -m valhalla valhalla_build_tiles --quiet ...`.
- **Matriz com "bad allocation":** com memória reservada entre requisições, o costmatrix degradou e passou a falhar a partir de 45 pontos. O `preparar.mjs` liga `thor.clear_reserved_memory`. Limite de pares da matriz elevado para 40.000 (padrão 2.500 não cabe um romaneio de 66 pontos).
- **CORS no navegador:** o serviço devolve `Access-Control-Allow-Origin: *`, mas responde 405 à pré-checagem (`OPTIONS`). Chamadas do navegador devem usar `POST` com `Content-Type: text/plain` ou `GET ?json=`.
- **Recorte muda toda semana:** o BBBike atualiza o arquivo; o hash do recorte usado fica em `.local/manifesto.json` e em cada relatório.
