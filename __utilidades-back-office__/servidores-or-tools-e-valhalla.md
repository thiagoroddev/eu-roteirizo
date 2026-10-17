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
que já está no disco e use o botão "Carregar malha de arquivo" no laboratório.

**1. Dependências da pasta principal em dia (uma vez, ou depois de integrar tarefas que mudaram dependências).** O
gerador roda com o `tsx`, que está no `package.json` desde 09/10/2026, mas a pasta principal só recebe as
dependências quando alguém roda `npm ci` nela. Sem isso aparece `sh: 1: tsx: not found`. Com nenhum laboratório aberto
a partir da pasta principal:

```bash
npm ci --prefix /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu
```

**2. Gerar a malha do romaneio.** A área é a das entregas com 600 m de margem, a mesma que a tela usa ao baixar da
Overpass; `--margem <metros>` muda. Exemplo com o romaneio de 06/07/2026:

```bash
ROUTING_LAB_PYTHON=/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/.venv-ortools/bin/python npm --prefix /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu run lab:malha-local -- --pbf /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/valhalla/.local/rio-municipio.osm.pbf --romaneio "/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/romaneios/06-07-26/06-07-2026.xlsx" --saida /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/valhalla/.local/malha-romaneio-06-07-2026.json
```

Para outro romaneio, troque o arquivo em `--romaneio` (`.xlsx` ou o `.json` exportado do app) e o nome em `--saida`.
A pasta `valhalla/.local/` fica fora do git. O comando imprime o resumo da malha (nós, vias, restrições de conversão
e semáforos) e sai com código 0; código 2 é entrada inválida, área fora do extrato ou falha do Python.

**3. Usar no laboratório:** importe o romaneio, clique em "Carregar malha de arquivo" e escolha o `.json` gerado.

A malha do romaneio de 06/07/2026 (Ipanema e Leblon, 1.465 nós) já está gerada em
`valhalla/.local/malha-romaneio-06-07-2026.json`.

**Malha pequena demais gera trecho estimado.** Quando dois pontos não têm caminho dentro da malha, o motor usa uma
estimativa (linha reta × 1,35) e a rota sai do ranking estrito ("pernas viárias estimadas"). Em 17/10/2026, com uma
malha de 150 m de margem (723 nós) para o romaneio de 06/07/2026, todas as receitas tiveram trecho estimado; com a de
600 m, nenhuma. A malha que o navegador reaproveita do cache pode ter margem menor que 600 m.

A malha que o laboratório baixa fica guardada no navegador por endereço e porta, e vence em 7 dias: abrir o
laboratório em outra porta começa sem malha guardada.
