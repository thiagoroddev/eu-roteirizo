# Servidores locais do laboratório: OR-Tools e Valhalla

Os dois rodam na própria máquina, só em `127.0.0.1`, e cada um fica num terminal próprio. O laboratório
(`npm run dev:lab`) os encontra sozinho:

| Servidor | Endereço                | Onde aparece no laboratório                                                    |
| -------- | ----------------------- | ------------------------------------------------------------------------------ |
| OR-Tools | `http://127.0.0.1:5050` | receitas "Google OR-Tools"; o catálogo mostra "Serviço Python: Online/Offline" |
| Valhalla | `http://127.0.0.1:8002` | motor de rotas "Valhalla (Local)"                                              |

Os comandos abaixo usam caminho completo e funcionam de qualquer pasta, inclusive de dentro de um worktree. Rode
sempre os scripts da pasta principal: os servidores não dependem da versão do código do laboratório, e os dados do
Valhalla (`valhalla/.local/`, fora do git) só existem nela.

Conferido em 17/10/2026: OR-Tools 9.15.6755 respondeu em `/health` e Valhalla 3.9.0 respondeu em `/status`.

## OR-Tools

**Subir** (Ctrl+C encerra):

```bash
/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/.venv-ortools/bin/python /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/providers/ortoolsServer.py --port 5050
```

**Conferir** (em outro terminal): deve responder `"ortoolsAvailable": true` e a versão.

```bash
curl http://127.0.0.1:5050/health
```

O Python usado é o ambiente `eu-roteirizo-wt/.venv-ortools` (Python 3.14, OR-Tools 9.15.6755 e pyosmium). Ele fica fora
de qualquer worktree de propósito, para não sumir quando um worktree é apagado. É o mesmo que os testes usam em
`ROUTING_LAB_PYTHON` e que o `npm run lab:malha-local` precisa.

**Recriar o ambiente do zero** (só se a pasta `.venv-ortools` sumir):

```bash
python3.14 -m venv /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/.venv-ortools
```

```bash
/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/.venv-ortools/bin/python -m pip install -r /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/requirements-ortools.txt
```

Detalhes do contrato e dos testes: [`routing-lab/README.md`](routing-lab/README.md), seções 2.5 e 2.6. Aquelas seções
ainda citam o caminho antigo `/tmp/roteirizo-ortools`; o ambiente em uso é o daqui.

## Valhalla

**Subir** (Ctrl+C encerra):

```bash
node /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/valhalla/servir.mjs
```

Usa todos os núcleos menos dois. Para outro número de threads, passe-o no fim do comando (ex.: `... servir.mjs 4`).
No início o log mostra linhas `[ERROR] (stat): No such file or directory`; mesmo com elas o serviço respondeu
normalmente na conferência de 17/10/2026.

**Conferir** (em outro terminal): deve responder com `"version":"3.9.0"`.

```bash
curl http://127.0.0.1:8002/status
```

**Se a porta 8002 continuar ocupada depois de fechar:** o serviço do Valhalla pode ficar no ar sozinho se o processo
do Node for encerrado de outro jeito que não o Ctrl+C no terminal dele. Encerre-o com:

```bash
pkill -f valhalla_service
```

**Preparar do zero ou atualizar o mapa** (só se `valhalla/.local/` sumir ou para baixar o OSM de novo; pare o
servidor antes):

```bash
node /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/valhalla/preparar.mjs
```

Opções (`--atualizar-recorte`, `--atualizar-fronteira`, `--reconstruir`), a mão de direção do Brasil e as armadilhas
conhecidas estão em [`valhalla/README.md`](valhalla/README.md).

## Malha do laboratório sem Overpass

Quando a Overpass falha e o laboratório não carrega a malha, gere um arquivo de malha a partir do extrato OSM do Rio
que já está no disco e use o botão "Carregar malha de arquivo" no laboratório:

```bash
ROUTING_LAB_PYTHON=/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/.venv-ortools/bin/python npm --prefix /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu run lab:malha-local -- --pbf /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/valhalla/.local/rio-municipio.osm.pbf --romaneio <romaneio.xlsx ou .json> --saida /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/valhalla/.local/<nome>.json
```

Precisa do `tsx` instalado na pasta principal. Em 17/10/2026 o `node_modules` dela estava desatualizado e sem ele
(`sh: tsx: not found`); nesse caso rode uma vez `npm ci` na pasta principal, com nenhum laboratório aberto.

A malha já gerada do romaneio de 06/07/2026 (Ipanema e Leblon) é
`valhalla/.local/malha-romaneio-06-07-2026.json`.

A malha que o laboratório baixa fica guardada no navegador por endereço e porta, e vence em 7 dias: abrir o
laboratório em outra porta começa sem malha guardada.
