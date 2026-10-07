# TASK-SPIKE-004 · Testar a viabilidade do Valhalla no PC como provedor de rotas e matriz do laboratório

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/i1-spike-valhalla.md

## Ajuste aprovado no início da execução (30/09/26)

O mantenedor exigiu que o Valhalla seja usável no laboratório sem recriar a interface e reproduzível em qualquer sistema (Ubuntu incluído) a partir de um clone. Sem Docker no PC, a montagem passou a ser versionada no repositório: `__utilidades-back-office__/valhalla/` com `preparar.mjs`, `servir.mjs`, `medir.ts` e `README.md`, tudo em Node, usando o pacote oficial `pyvalhalla` (Valhalla compilado para Windows e Linux). Ambiente, recorte e ladrilhos ficam em `.local/`, fora do git. O `package.json` não foi alterado: os scripts rodam com `node`. Prova no Ubuntu: feita pelo mantenedor a partir de um clone. Critério 6 acrescentado: uso no laboratório sem tela nova, avaliado, não implementado.

## Desfecho e Validação Real

Medição em Windows 11 com `pyvalhalla` 3.9.0, recorte BBBike do Rio (sha256 `d48a2bee69d8…`), romaneios de 25/09 (65 pontos) e 29/09 (66 pontos). Relatório: `.mentor-saidas/valhalla-viabilidade/2026-09-30T18-17-47-586Z/` (`relatorio.json` e `resumo.md`); a rodada anterior deu os mesmos números.

**1. Montagem: passa.** Ambiente Python 75 MB, recorte 38 MB, ladrilhos 59 MB construídos em 16 s. Serviço com 4 threads: cerca de 370 MB parado, 425 a 450 MB em uso.

**2. Matriz × rota: reprova pela letra, passa pelo que mede.** 31 e 32 pares de carro e 17 a 19 de pedestre passam de 2%, com máximo de 100%. Todos os casos têm diferença de até 1 s: a matriz devolve segundos inteiros, e um trecho de 0,7 s vira 0 s. Nenhum par diverge mais de 2% **e** mais de 1 s. Nos totais, a matriz fica 0,5% a 1,5% abaixo da rota. Em 30/09/26 o mantenedor aceitou ler o critério como "≤ 2% ou ≤ 1 s": **passa**.

**3. Semáforo, caminho e tempo (fato registrado):**

- Duração no carro: semáforo não acrescenta tempo. Tempo médio de transição nos nós com semáforo 1,3 a 2,4 s, contra 1,1 a 2,2 s nos demais. Confirma o código: o impacto de parada vai para o custo, não para `secs`.
- Caminho no carro: em 129 pares não houve desvio para evitar semáforo (nenhum caso com rota mais longa e menos semáforos que o A*). Comparar custo e tempo por nó não isolou o semáforo, porque outras punições do Valhalla dominam. Efeito no caminho não confirmado nem descartado.
- Pedestre: a espera depende do cruzamento, não do semáforo (0,2 s com semáforo contra 0,3 a 1,7 s sem).
- Google Maps, 3 casos do romaneio de 25/09 com mais semáforos:

| Par | Google Maps | Valhalla | A* do laboratório |
|---|---|---|---|
| 59 | 2 min, 400 m pela Vieira Souto | 259 s, 2.631 m | 254 s, 1.766 m |
| 13 | 6 min, 1,1 km | 117 s, 1.091 m | 157 s, 1.090 m |
| 14 | 6 min, 1,1 km | 118 s, 1.103 m | 159 s, 1.102 m |

Nos pares 13 e 14 o caminho coincide nos três; o tempo do Google é cerca de 3 vezes o do Valhalla, que usa até 60 km/h na Visconde de Pirajá e nenhuma espera de semáforo. No par 59 os dois motores dão uma volta grande numa avenida de pista dupla, provavelmente encaixando o ponto na pista do sentido oposto: problema de encaixe, não de semáforo.

**4. Desempenho: passa.** Matriz completa em 1,2 a 1,3 s no carro e 0,3 s a pé; a primeira requisição a pé, com cache frio, levou 1,6 s.

**5. Comparação com o A* atual (fato registrado):**

- Carro: distância total parecida (−5% e +1%); tempo do Valhalla 27% a 31% menor, porque usa velocidades padrão por classe de via, contra 25 km/h fixos da bancada.
- Pedestre: Valhalla anda 14% a 21% menos e leva cerca de 40% menos tempo (5,1 km/h contra 1,0 m/s da bancada). A malha pedestre do laboratório é a de vias de veículo; o Valhalla usa calçadas e caminhos de pedestre.

**6. Uso no laboratório sem tela nova (avaliado):** viável como provedor atrás de um seletor de motor na bancada. A matriz inteira sai numa chamada, o que permite preparar tudo de forma assíncrona antes das receitas e manter a consulta síncrona que elas usam (há `buildDirectedDistanceMatrixAsync` em `providers/matrix.ts`). Os circuitos a pé precisam de preparo próprio. CORS: o serviço devolve `Access-Control-Allow-Origin: *`, mas responde 405 à pré-checagem; o navegador deve chamar com `Content-Type: text/plain` ou `GET ?json=`.

### Armadilhas encontradas

- `python -m valhalla <exe>` falha no Windows fora do venv ativado (`which()` no PATH, pyvalhalla 3.9.0): os scripts rodam com o PATH do venv.
- `--quiet` precisa vir depois do nome do executável.
- Matriz com mais de 2.500 pares exige elevar `max_matrix_location_pairs`.
- Com `clear_reserved_memory: false`, o costmatrix passou a responder "bad allocation" já com 45 pontos depois da primeira falha; com `true`, 5 repetições de 65 pontos estáveis nos dois perfis.
- `trace_attributes` com `edge_walk` falhou em uma rota; `walk_or_snap` resolve.
- O Overpass público devolveu 504; a medição alterna espelhos com espera.
- O Ubuntu do WSL do mantenedor não tem Node nem `python3-venv` (`sudo apt install`), então a prova no Ubuntu fica com ele.

### Pendência registrada

Prova no Ubuntu a partir do remoto: adiada pelo mantenedor em 30/09/26 até instalar o Ubuntu numa partição (o WSL atual não tem Node nem `python3-venv`, e a instalação exige `sudo`). Fechamento autorizado só com a prova no Windows. Os scripts não têm nada específico de Windows além dos caminhos do venv, já tratados.

### Conclusão para a RF-083

O Valhalla roda, é rápido e reproduzível, mas **não modela a espera de semáforo na duração do carro**, e suas velocidades padrão ficam longe do tempo real observado (cerca de 3 vezes menos que o Google nos trechos medidos). Adotá-lo não resolve a I1 sozinho: a espera de semáforo precisaria entrar por outro caminho (velocidades próprias, compilação com outros custos ou acréscimo por semáforo sobre a rota do Valhalla), e isso é decisão do mantenedor.

Decisão do mantenedor em 30/09/26: testar o Valhalla no laboratório sem compilar antes de considerar um fork. A RF-083 foi reescopada em duas partes: I1a, provedor Valhalla no laboratório (tarefa própria), e I1b, calibração de velocidade e espera de semáforo sobre a matriz (a própria RF-083).


Exclusao explicita de entradas locais no fechamento: 2 artefato(s) local(is) nao rastreado(s) fora da tarefa e do commit: Arquivos do mantenedor criados durante a SPIKE-004 (experimento OR-Tools), sem relação com o Valhalla; ficam fora desta tarefa e do commit, intocados.
