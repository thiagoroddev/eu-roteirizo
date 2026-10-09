# TASK-BG-063 · Laboratorio: penalidades do Valhalla mostradas so com o que entra na conta (semaforo e travessia sem efeito, manobra so na escolha do caminho)

<!-- mentor:plano:inicio sha256="b7413bcebac9276ab78d95901bbd5bb24161834052ad3dc84ff1a81ede04da5e" -->

## Plano (08/10/26)

### Investigacao (Valhalla local 3.9.0, medida em 08/10/26)

`trace_attributes` (shape do proprio `/route`, `shape_match: edge_walk`) devolve por cruzamento: `transition_time` (segundos somados no cruzamento), `elapsed_time`, `elapsed_cost`, `traffic_signal` (no e aresta), `begin_heading`/`end_heading` e nomes das vias.

- Trecho Parada #1 -> #2 (Insercao): matriz 89 s, `/route` 89,5 s = ruas + cruzamentos: esquerda p/ Garcia d'Avila 2,2 s; em frente 0,02 s; direita p/ Prudente 5,8 s; direita p/ Anibal 5,3 s. **Conversoes somam tempo real e localizavel.**
- Trecho Parada #18 -> #19 (1.026 m): `traffic_signal_penalty=60`, `crossing_penalty=60`, `turn_penalty_factor=500` -> tempo, custo e caminho identicos; cruzamento com semaforo soma 0,02 s. **Semaforo sem efeito.**
- `maneuver_penalty=60` -> caminho trocou (1,03 km -> 1,59 km), custo subiu, tempo nao ganhou os 60 s. **Manobra so na escolha do caminho.**
- Pedestre: `transition_time` 0 em todo cruzamento, com ou sem `crossing_penalty`/`step_penalty`. **Travessia sem efeito.**

Saida da investigacao: **sim** para conversoes (segundos e posicao reais; o tipo vem do angulo que o proprio Valhalla devolve), **sem efeito** para semaforo e travessia (mostrados como tal), **manobra** sem numero (o Valhalla nao isola o custo por cruzamento).

### Desenho

- `core/valhallaTimeBreakdown.ts`: arestas do `trace_attributes` -> `TimeBreakdown` + `TimeEvent[]` (mesma estrutura do A* por tempo, TASK-RF-091). Deslocamento = tempo das arestas; no fim de cada aresta, `transition_time` vira conversao a direita/esquerda/retorno/em frente pelo angulo (reto < 30 graus, retorno >= 160 graus, positivo = direita); semaforo conta com 0 s. `source: "valhalla"`.
- `ValhallaClient.traceAttributes` + `enrichAttemptWithValhallaRoutes` (ja chama `/route`): le as parcelas de cada trecho do veiculo. Nada muda em distancia, tempo, score ou ranking.
- Card, painel do trecho e dossie ja exibem `TimeBreakdown`; so a linha de semaforos do Valhalla ganha "nao soma tempo no Valhalla".
- Rotulos: selo do card sem "semaforo 15s"; janela de ajustes e dossie com o efeito medido.

- `__utilidades-back-office__/routing-lab/core/valhallaTimeBreakdown.ts` - novo: converte as arestas do trace_attributes do Valhalla em TimeBreakdown + TimeEvent (deslocamento, conversoes por angulo, retornos, cruzamentos em frente, semaforos com 0 s)
- `__utilidades-back-office__/routing-lab/core/__fixtures__/valhallaTraceAttributes.ts` - novo: resposta real do Valhalla local 3.9.0 (trecho Parada #1 -> #2 da Insercao, 08/10/26), reduzida aos campos lidos
- `__utilidades-back-office__/routing-lab/core/valhallaTimeBreakdown.test.ts` - novo: com a resposta real, deslocamento + conversoes fecham o tempo do trecho; classificacao e linha do tempo
- `__utilidades-back-office__/routing-lab/core/types.ts` - TimeBreakdown.source opcional ("valhalla"): parcelas lidas do Valhalla; comentarios deixam de dizer "so A* por tempo"
- `__utilidades-back-office__/routing-lab/core/timeAudit.ts` - soma carrega a origem; linha de semaforos do Valhalla diz que nao soma tempo
- `__utilidades-back-office__/routing-lab/core/timeAudit.test.ts` - origem e texto dos semaforos do Valhalla
- `__utilidades-back-office__/routing-lab/core/comparisonColumns.ts` - celula de semaforos do Valhalla: contagem + "nao soma no Valhalla"
- `__utilidades-back-office__/routing-lab/core/comparisonColumns.test.ts` - celula de semaforos do Valhalla
- `__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts` - ValhallaClient.traceAttributes; o enriquecimento /route ja existente le as parcelas de cada trecho do veiculo (falha deixa o trecho sem parcelas)
- `__utilidades-back-office__/routing-lab/providers/valhallaProvider.test.ts` - enriquecimento grava parcelas e eventos; falha do trace_attributes nao quebra
- `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx` - selo do Valhalla sem "semaforo 15s"; manobra rotulada "escolha do caminho"
- `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx` - selo
- `__utilidades-back-office__/routing-lab/browser/components/ValhallaConfigModal.tsx` - semaforo e travessia marcados "sem efeito no Valhalla 3.9 (medido)"; manobra "so na escolha do caminho, fora do tempo"
- `__utilidades-back-office__/routing-lab/browser/components/ValhallaConfigModal.test.tsx` - rotulos
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx` - parcelas e linha do tempo do trecho valem para Valhalla (comentario/titulo)
- `__utilidades-back-office__/routing-lab/core/exportReport.ts` - parcelas do tempo do veiculo sem "(A* por tempo)" fixo; tabela de opcoes do Valhalla com o efeito medido
- `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` - dossie com parcelas do Valhalla e opcoes com efeito medido

Avaliacao: M/M, moderada (incerteza resolvida por medicao). Habilidades: `roteirizacao-geoespacial`, `avaliacao-algoritmos-de-rota`, `test-design`. Gates via `node mentor.mjs task gates TASK-BG-063`; revisao leve antes do Portao 2.

<!-- mentor:plano:fim -->

## Escopo anotado antes do plano

Item 11 da TASK-BG-039, separado pelo mantenedor em 08/10/26. O plano tecnico vem quando a tarefa for puxada.

Medido no Valhalla local em 05/10/26: `traffic_signal_penalty` e `crossing_penalty` nao mudam tempo nem custo
(o Valhalla ignora as opcoes); `maneuver_penalty` muda so o custo (a escolha do caminho), nao o tempo. A janela
de ajustes, o selo do card (em 08/10/26 ainda "semaforo 15s" em `browser/components/ComparisonTable.tsx`) e o
dossie dizem que somam tempo. Mostrar so o que entra na conta: conversoes contadas pelas manobras do `/route`,
com o custo de manobra rotulado como "escolha do caminho, fora do tempo", e tirar (ou marcar "sem efeito")
semaforo e travessia. Travessias a pe contadas pelo desenho da calcada (TASK-BG-041).

Relacionado: o A\* por tempo (TASK-RF-091) ja conta semaforos e conversoes que entram de fato no tempo.

## Investigar antes (mantenedor, 08/10/26)

Antes de implementar, e preciso descobrir se e **possivel**: saber o que, quando e por que cada penalidade entrou no calculo do Valhalla, para mostrar nos comparativos com **dado real**, sem estimativa. No A* por tempo isso foi possivel porque o motor e nosso (versao modificada que registra cada evento; TASK-RF-091). O Valhalla e um servico externo: so da para mostrar o que ele expuser. Hipotese a testar (nao verificada): a API `trace_attributes` do Valhalla local devolve atributos por no/cruzamento (tempo/custo de transicao, marca de semaforo) que permitiriam atribuir a penalidade ao cruzamento. Saidas: sim -> implementa; parcial -> mostra so o real e marca o resto como indisponivel; nao -> descarta.

## Decisoes tomadas
- **Reuso da estrutura do A\* por tempo** (`TimeBreakdown`/`TimeEvent`, TASK-RF-091): card, painel do trecho e dossie ja exibiam; o Valhalla so preenche, com `source: "valhalla"` para os textos que mudam (semaforos).
- **Tipo do evento pelo angulo do proprio Valhalla** (`end_heading` da aresta -> `begin_heading` da seguinte), com os limites do A* por tempo (reto < 30 graus, retorno >= 160 graus). Conferido no trecho real: bate com as instrucoes do `/route` ("Vire a esquerda/direita").
- **Semaforo conta com 0 s** e aparece na linha do tempo, para mostrar que foi atravessado e nao somou (medido).
- **Manobra sem numero:** o Valhalla so devolve custo acumulado; o selo e a janela dizem "escolha do caminho, fora do tempo".
- **Opcoes sem efeito continuam enviadas** (sem mudar o motor), com aviso na janela de ajustes; o selo do card perdeu "semaforo 15s".
- **Uma chamada por trecho**, em sequencia, dentro do enriquecimento `/route` que ja existia; falha deixa o trecho sem parcelas.

- **Soma das parcelas ao lado do tempo do veiculo** (mantenedor, na validacao de 09/10/26): na rodada Valhalla do romaneio 06-07-2026 as parcelas somavam 11 s a mais que o "Veiculo" nas tres colunas (605/594, 771/760, 1004/993). Causa: o tempo do veiculo vem da matriz (segundos inteiros por trecho) e as parcelas do `/route` (fracao de segundo); ~0,46 s por trecho em 24 trechos. Card ganhou a linha "soma das parcelas" e log/dossie a linha "Soma das parcelas: N s · tempo do veiculo: M s", com o porque.
- **Candidato da explicabilidade sem identificador cru** (mantenedor, mesma validacao, "faca aqui se for simples"): a secao 5 do dossie mostrava `Parada #1 (addr:epitacio pessoa|854)`; passa a `Parada #1 · <endereco das notas>`, como a secao 6.

## O que nao foi feito, e por que
- Custo de manobra por cruzamento: o Valhalla nao isola (so `elapsed_cost` acumulado, que mistura rua e cruzamento).
- `step_penalty` (degraus): o trecho medido nao tinha degraus; nada afirmado sobre ele.

- **Mao de direcao errada nos ladrilhos do Valhalla (achado, fora do escopo, reportado):** a resposta real traz `drive_on_right: false` em todas as ruas e `admins: [{country_text: "None"}]`. `__utilidades-back-office__/valhalla/preparar.mjs` aponta `mjolnir.admin` para `admins.sqlite` mas nunca o gera (o comentario assume "Brasil ja e mao a direita no padrao", o que a medicao desmente). Efeito: o Valhalla trata o Rio como mao inglesa -- conversao a esquerda "favoravel" (~1,6 s) e a direita "desfavoravel" (~5,3 s), o inverso do real -- e isso entra no tempo e na escolha do caminho de toda rodada Valhalla. Testado em 09/10/26: `valhalla_build_admins` sobre o recorte BBBike do Rio gera banco vazio (0 paises; o recorte corta as fronteiras). Correcao exige uma fonte com a fronteira do Brasil (ex.: extrato Geofabrik com relacoes completas, ou so a relacao do Brasil) e reconstruir os ladrilhos: muda tempos e rotas do Valhalla, entao fica para tarefa propria. As parcelas desta tarefa continuam corretas: mostram o que o Valhalla somou.

## Testes de descoberta
- A soma das parcelas fecha com o `/route` (89,5 s), nao com a matriz (89 s, arredondada): as parcelas sao do `/route`.

## Aprendizados
Ver bloco de memoria.

## Roteiro Sugerido de Validacao Manual (Usuario)
Rodar com o motor Valhalla (Local) e: (1) no card, linhas "semaforos" com "nao somam tempo no Valhalla" e "conversoes" com contagem e segundos; (2) "Ver Trecho" do trecho Parada #1 -> #2 da Insercao: linha do tempo com esquerda ~2 s (Garcia d'Avila) e duas direitas ~6 s e ~5 s; (3) selo do card sem "semaforo 15s"; (4) janela de ajustes com os avisos de efeito medido; (5) dossie com "Parcelas do Tempo do Veiculo (Valhalla...)". Orientativo, sem bloqueio.

## Desfecho e Validacao Real
Validacao do mantenedor (09/10/26, rodada Valhalla do romaneio 06-07-2026): parcelas no card, log e dossie conferidas; dela sairam a soma das parcelas, o candidato sem identificador cru e o achado da mao de direcao. Conferido tambem contra o Valhalla local real (3 trechos do romaneio 06-07-2026, 54 ms com o `/route`): conversoes com os segundos do Valhalla e 3 semaforos atravessados com 0 s no trecho Parada #18 -> #19. Gates: tipos, lint, testes (suite inteira) e build aprovados via `task gates`. Revisao leve registrada antes do Portao 2: o laco de chamadas ao Valhalla virou chamadas em paralelo por tentativa (achado corrigido); teste instavel da TASK-RF-082 corrigido (espera de 5 s); 1 observacao descartada com motivo.

**Teste instavel corrigido nesta tarefa (decisao do mantenedor, opcao 1):** `browser/LaboratoryPage.test.tsx > nao exibe botao de exportar planilha ... (TASK-RF-082)` falhava por tempo na suite inteira: na main limpa, 1 de 2 rodadas; com esta tarefa, 3 de 4; sozinho, sempre passava. O `findByRole` do botao "Exportar Planilha" usava o limite padrao de 1 s e salvar o romaneio editado leva mais sob carga. Espera passou a 5 s; nenhum codigo do app mudou.

```json mentor:memoria
{
  "resultado": "Rodadas Valhalla passam a mostrar, por trecho, quanto cada conversao somou ao tempo (segundos do proprio Valhalla, via trace_attributes) e os semaforos atravessados com 0 s; opcoes sem efeito (semaforo, travessia) e a manobra (so escolha do caminho) rotuladas com o efeito medido. Motor, rota, tempo e score inalterados.",
  "aprendizados": [
    "Valhalla 3.9 trace_attributes (edge_walk sobre o shape do /route) expoe transition_time, elapsed_time, elapsed_cost, traffic_signal e headings por cruzamento: da para decompor o tempo do trecho com dado real.",
    "No Valhalla 3.9 auto, traffic_signal_penalty, crossing_penalty e turn_penalty_factor nao mudam tempo, custo nem caminho; maneuver_penalty muda so custo e caminho.",
    "A matriz (sources_to_targets) arredonda o tempo; as parcelas fecham com o /route."
  ],
  "limites_conhecidos": [
    "O motivo de cada cruzamento (direita/esquerda/retorno) e classificado pelo angulo; o Valhalla nao rotula a causa.",
    "Custo de manobra por cruzamento nao e isolado pelo Valhalla.",
    "Rodadas gravadas antes desta tarefa nao tem as parcelas do Valhalla."
  ]
}
```
