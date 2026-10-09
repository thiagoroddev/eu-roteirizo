# TASK-BG-073 · Valhalla local: ladrilhos com banco de paises para mao de direcao a direita no Brasil (hoje calcula conversoes como mao inglesa)

<!-- mentor:plano:inicio sha256="4226e4eabd98fd11628c30be0cebe27375085ef091d96f5502f8680130e3e375" -->

## Plano (09/10/26)

### Investigacao (09/10/26)

- Servico em uso: `valhalla_service` deste repositorio (`__utilidades-back-office__/valhalla/.local/valhalla.json`), porta 8002. O repositorio `valhalla-teste` e o piloto OR-Tools (Flask, porta 5050); nao e tocado.
- Codigo do Valhalla: com `use_admin_db`, `dor = drive_on_right[admin_index]` (`graphbuilder.cc`); sem pais, padrao zerado (`OSMWay` faz memset 0). Sem o banco, so `driving_side=right` na via ligaria a mao a direita (`pbfgraphparser.cc`). Desligar o banco nao resolve.
- `valhalla_build_admins` sobre o recorte BBBike do Rio: banco vazio (fronteira cortada).
- Fronteira do Brasil pela Overpass (`relation(59470);(._;>;);out body;`, exige User-Agent): 12 MB XML, 1.185 vias -> PBF 868 KB (pyosmium 4.3.1) -> `admins.sqlite` com **Brasil, BR, drive_on_right=1**.
- Ladrilhos do Rio com esse banco: 9 s, 60 MB. Servico de teste na 8003, 24 trechos da rota OR-Tools do romaneio 06-07-2026:

| | mao | direita (22) | esquerda (7) | /route | matriz |
|---|---|---|---|---|---|
| atual (sem pais) | false | 117 s (5,3 s cada) | 11 s (1,6 s cada) | 700 s | 691 s |
| com Brasil | true | 52 s (2,4 s cada) | 29 s (4,2 s cada) | 653 s | 643 s |

### Desenho

- `preparar.mjs`: novo passo **banco de paises** antes dos ladrilhos: baixa a fronteira (Overpass, com User-Agent e espelho de reserva) para `.local/fronteira-brasil.osm` (cache; `--atualizar-fronteira` baixa de novo), converte para PBF com `osmium==4.3.1` instalado no venv, roda `valhalla_build_admins`, confere no `admins.sqlite` que o Brasil esta com `drive_on_right=1` (falha se nao) e registra fonte, hash e paises no manifesto. Banco novo forca reconstruir os ladrilhos. Comentario errado corrigido.
- `README.md`: passo, flag, medicao antes/depois e armadilhas.
- Aplicacao no servico em uso (depois do fechamento): parar o 8002, `preparar.mjs --reconstruir` na pasta principal, subir `servir.mjs`.

- `__utilidades-back-office__/valhalla/preparar.mjs` - novo passo antes dos ladrilhos: baixa a fronteira do Brasil (relacao OSM 59470, Overpass com User-Agent), converte para PBF com pyosmium fixo no venv, gera admins.sqlite (valhalla_build_admins), confere que o Brasil e mao a direita (falha se nao) e registra fonte/hash/paises no manifesto; banco novo forca reconstruir os ladrilhos; corrige o comentario "Brasil ja e mao a direita no padrao"
- `__utilidades-back-office__/valhalla/README.md` - passo do banco de paises, flag --atualizar-fronteira, medicao antes/depois e armadilhas (recorte cortado gera banco vazio; Overpass recusa sem User-Agent)

Avaliacao: M/M, moderada (incerteza resolvida por teste real). Habilidade: `roteirizacao-geoespacial`. Gates via `node mentor.mjs task gates TASK-BG-073`; revisao leve antes do Portao 2.

<!-- mentor:plano:fim -->

## Escopo anotado antes do plano (achado da TASK-BG-063, 09/10/26)

O plano tecnico vem quando a tarefa for puxada.

**O defeito (medido):** o `trace_attributes` do Valhalla local (3.9.0) devolve `drive_on_right: false` em todas as ruas do Rio e `admins: [{country_text: "None"}]`. O Valhalla trata o Rio como mao inglesa: conversao a esquerda "favoravel" (~1,6 s) e a direita "desfavoravel" (~5,3 s), o inverso do real. Isso entra no tempo do veiculo e na escolha do caminho de toda rodada Valhalla (rodada Valhalla do romaneio 06-07-2026: direitas 20-25 com ~5,3 s cada, esquerdas 1-7 com ~1,6 s).

**A causa:** `__utilidades-back-office__/valhalla/preparar.mjs` (~120) aponta `mjolnir.admin` para `.local/admins.sqlite` mas nunca o gera; o comentario assume "Brasil ja e mao a direita no padrao". No codigo do Valhalla (github.com/valhalla/valhalla):
- `src/mjolnir/graphbuilder.cc`: com `use_admin_db` (nosso caso), `dor = drive_on_right[admin_index]`; sem pais, cai no padrao.
- `valhalla/mjolnir/osmway.h`: `OSMWay` zera a memoria no construtor, entao `drive_on_right_` comeca `false`.
- `src/mjolnir/pbfgraphparser.cc`: com `use_admin_db` desligado, so a etiqueta `driving_side=right` da via liga a mao a direita (quase nenhuma via tem). **Desligar o banco nao resolve.**

**Ja testado (09/10/26):** `valhalla_build_admins` sobre o recorte BBBike do Rio gera banco **vazio** (0 paises): o recorte corta as fronteiras e nao traz o poligono do Brasil.

**Caminho provavel:** gerar `admins.sqlite` a partir de uma fonte com a fronteira do Brasil completa (so a relacao de pais do Brasil, admin_level=2, ou um extrato maior com relacoes completas), reconstruir os ladrilhos pelo `preparar.mjs` (passo `valhalla_build_admins` antes de `valhalla_build_tiles`) e conferir `drive_on_right: true` no `trace_attributes`.

**Muda o motor:** tempos e rotas das rodadas Valhalla mudam (conversoes a direita mais baratas, a esquerda mais caras). Medir antes/depois no mesmo romaneio e registrar; rodadas antigas deixam de ser comparaveis com as novas (registrar no manifesto do Valhalla, `.local/manifesto.json`).

## Decisoes tomadas
- **Fonte da fronteira:** so a relacao do pais Brasil (OSM 59470) pela Overpass, com User-Agent e espelho de reserva; cacheada em `.local/fronteira-brasil.osm` (12 MB). Extrato maior descartado (download grande, fronteira possivelmente cortada).
- **Conversao XML -> PBF com `osmium==4.3.1` (pyosmium)** instalado no venv isolado: o `valhalla_build_admins` so le PBF; `osmium-tool` exigiria sudo.
- **Falha cedo:** se o banco gerado nao tiver o Brasil com mao a direita, o preparo para antes de reconstruir os ladrilhos (nunca mais ladrilho com mao inglesa calado).
- **Banco novo forca reconstruir os ladrilhos**; rodar de novo sem mudancas nao baixa nem reconstroi nada (conferido).
- **O servico em uso e deste repositorio** (`valhalla_service` com `.local/valhalla.json`, porta 8002); o `valhalla-teste` e o piloto OR-Tools (porta 5050) e nao foi tocado.

- **Direita e esquerda separadas no card e no dossie** (mantenedor, na validacao de 09/10/26: "no card nao mostra direita/esquerda, nao tenho como saber"): o card juntava as duas numa linha e a secao 6 somava os segundos; agora sao duas linhas no card e segundos por tipo em cada trecho. So exibicao, sem mudar calculo; vale para A* por tempo e Valhalla.

## O que nao foi feito, e por que
- Reconstruir o Valhalla em uso (8002) fica para depois do fechamento, como aprovado no Portao 1: parar o `servir.mjs`, `preparar.mjs --reconstruir` na pasta principal, subir de novo.
- Fusos horarios (`fusos.sqlite`) continuam sem gerar: nao afetam tempo nem caminho do laboratorio.

## Testes de descoberta
- Com o banco, o caminho padrao do trecho Parada #18 -> #19 mudou (1,03 km/99 s -> 1,59 km/86 s): corrigir as conversoes muda escolhas de caminho, nao so tempos.

## Aprendizados
Ver bloco de memoria.

## Roteiro Sugerido de Validacao Manual (Usuario)
Depois do fechamento e do reinicio do Valhalla: rodar o romaneio 06-07-2026 com o motor Valhalla (Local) e conferir no card que as conversoes a direita passaram a custar menos que as a esquerda (antes ~5 s a direita e ~1,6 s a esquerda; agora ~2,4 s e ~4,2 s) e que o tempo do veiculo caiu. Orientativo, sem bloqueio.

## Desfecho e Validacao Real
Validacao do mantenedor (09/10/26): card com conversoes a direita e a esquerda em linhas proprias conferido em tela. Preparo do zero num `.local` vazio (worktree): venv, pyvalhalla, osmium, recorte, fronteira, banco e ladrilhos em 26 s; manifesto com fronteira (relacao 59470, hash) e banco (Brasil, BR, mao a direita). Segunda execucao: nada baixado nem reconstruido. Servico de teste na porta 8003 com esses ladrilhos: `trace_attributes` com `admins: BR/Brasil` e `drive_on_right: true`; 24 trechos da rota OR-Tools do romaneio 06-07-2026: direita 5,3 -> 2,4 s cada, esquerda 1,6 -> 4,2 s cada, `/route` 700 -> 653 s, matriz 691 -> 643 s, mesma distancia. Opcoes reconferidas com o banco: semaforo, travessia e fator de conversao sem efeito; manobra so no custo (rotulos da TASK-BG-063 continuam validos). Servico de teste parado; o 8002 nao foi tocado. Gates: tipos, lint, testes (suite inteira) e build aprovados via `task gates`. Revisao leve registrada antes do Portao 2.

```json mentor:memoria
{
  "resultado": "O preparar.mjs do Valhalla local gera o banco de paises com a fronteira do Brasil e para se o Brasil nao sair com mao a direita; com ele, o Valhalla calcula as conversoes como mao a direita (direita ~2,4 s, esquerda ~4,2 s) e o tempo do veiculo cai ~7% na rota medida.",
  "aprendizados": [
    "Sem banco de paises o Valhalla zera drive_on_right (memset no OSMWay) e trata qualquer lugar como mao inglesa; desligar use_admin_db nao resolve.",
    "Recorte de cidade (BBBike) corta a relacao do pais: valhalla_build_admins gera banco vazio. A fronteira tem de vir inteira (Overpass, relacao 59470).",
    "Overpass responde 406 sem User-Agent.",
    "Corrigir a mao de direcao muda caminhos, nao so tempos: rodadas Valhalla antes de 09/10/26 nao sao comparaveis com as novas."
  ],
  "limites_conhecidos": [
    "O preparo passa a depender da Overpass na primeira execucao (fronteira em cache depois).",
    "Fusos horarios nao gerados (sem efeito no laboratorio)."
  ]
}
```
