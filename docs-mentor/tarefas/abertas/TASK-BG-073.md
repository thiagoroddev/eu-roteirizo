# TASK-BG-073 · Valhalla local: ladrilhos com banco de paises para mao de direcao a direita no Brasil (hoje calcula conversoes como mao inglesa)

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
