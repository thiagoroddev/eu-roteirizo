# TASK-BG-062 · Laboratorio: tudo o que entra no calculo separado no card de comparacao e no log

## Escopo anotado antes do plano

Itens 9, 10, 2 e 7 da TASK-BG-039, juntos numa tarefa so por decisao do mantenedor em 08/10/26. O plano tecnico
vem quando a tarefa for puxada.

1. **Nada do calculo fora do log nem do card** (item 9, pedido de 05/10/26). Cada tempo e distancia aparece
   separado: veiculo (distancia e tempo), caminhada (rede e trecho final), entrega normal (base por entrega
   no atendimento), entrega adicional (pacotes extras), tempo de parada (sobretaxa por parada) e as
   penalidades que de fato entram na conta. O laboratorio esta certo em cobrar o tempo de parada; o app nao
   cobra. A caminhada pela rede precisa do dado por endereco: hoje a rodada mede a rede de cada endereco
   (evidencia do limite de 120 m, `core/runner.ts`) mas guarda so o maior valor (parte de dado do item 1 da
   TASK-BG-039; os popups desse item foram descartados).
2. **Tempo de entrega por parada no card de comparacao** (item 2): `N entregas x base + M extras x adicional`,
   a regra de atendimento que a TASK-BG-042 aplica por endereco. Nos popups do mapa ja esta resolvido.
3. **Card "Resultados da Rodada"** (item 10): **o Score permanece** (decisao de 08/10/26). Sai a coluna
   Status (falha ou fora do ranking vira marca ao lado do nome). Entram tempo de entrega e tempo de parada, e
   um segundo cabecalho "iguais em todas as receitas exibidas" com o que nao muda entre as receitas da aba
   (paradas, caminhada, entrega, parada), no lugar de colunas que repetem o mesmo valor. A tabela comparativa
   do dossie e o "Copiar Log" seguem o card.

4. **Formato de tempo unico** (item 7): o mesmo numero aparece formatado de jeitos diferentes -- card de
   explicabilidade "Tempo: 3 min" e dossie "2min 44s" (164 s) -- e o formatador do dossie (`fmtDur` em
   `core/exportReport.ts`) arredonda os segundos separado dos minutos e imprime "2min 60s" (179,6 s). Usar um
   formato so e corrigir o arredondamento do `fmtDur`.

Referencia de formato: as parcelas do A\* por tempo da TASK-RF-091 (`core/timeAudit.ts`, linha embaixo do
tempo do veiculo na tabela).

## Desfecho e Validacao Real

Coordenadora fatiada pelo mantenedor em 08/10/26 (A/B/C e fatias seguintes); todas concluidas e validadas em tela pelo mantenedor, cada uma com gates verdes (tipos, lint, testes da suite inteira, build) via `task gates` no fechamento:

| Item do escopo | Fatia | O que entregou |
|---|---|---|
| 4. Formato de tempo unico | TASK-BG-066 | `core/formatDuration.ts` unico ("2min 44s"), arredondamento sem "2min 60s", usado por card, dossie e views |
| 1, 2 e 3. Card e log com tudo o que entra na conta | TASK-BG-067 | card transposto (receitas em colunas, nome curto), referencia fixa a esquerda, parcelas do tempo, entrega `N x base + M extras x adicional`, tempo de parada, "iguais nas receitas exibidas", motor e formula no cabecalho; "Copiar Log" e dossie seguem o card |
| Motor certo no card e no dossie | TASK-BG-069 | motor da rodada pela evidencia gravada (`resolveRunRoutingEngine`), nao pela selecao da tela |
| 1. Caminhada pela rede por endereco | TASK-BG-068 | rodada guarda rede + trecho final de cada endereco ate a ancora; dossie lista por parada e atribui o limite de 200 m |
| Achados da revisao da BG-068 | TASK-BG-071 | ordem da secao pela rota, velocidade padrao, texto do circuito |
| 1. Dado por endereco no mapa | TASK-BG-070 | popup de todo endereco com "A pe ate a ancora" (rede + trecho final, limite a pe) e "Linha aerea" (raio); tempo a pe igual a conta; sem identificador cru no hover e no painel |

**Armadilhas e aprendizados do epico:**
- Dois numeros para a mesma pergunta geram "qual esta certo": cada leitura precisa de rotulo proprio (linha aerea x a pe; soma das parcelas x tempo da matriz).
- Tempo exibido tem de vir da mesma conta (distancia / velocidade) em todos os lugares; fonte mista deu 30 s x 31 s.
- Telas mostravam dado de rodada anterior: validar sempre com rodada nova depois de mudar o calculo.
- A revisao leve tem de rodar antes do Portao 2 (`--registrar` so aceita tarefa aberta); achados de tarefa fechada viram fatia (BG-071).

**Fora do epico, nascidos dele:** TASK-BG-063 (parcelas do Valhalla) e TASK-BG-073 (mao de direcao do Valhalla), concluidas como tarefas proprias.

```json mentor:memoria
{
  "resultado": "Card de comparacao, Copiar Log e dossie mostram separado tudo o que entra no calculo (veiculo, caminhada rede + trecho final por endereco, entrega base e extras, parada, parcelas do tempo), com formato de tempo unico e o motor da rodada; o mapa mostra a caminhada pela rede e a linha aerea de todo endereco.",
  "aprendizados": [
    "Cada numero exibido com rotulo da pergunta que responde; duas leituras do mesmo trecho lado a lado, nunca uma no lugar da outra.",
    "Mesma conta em todo lugar que exibe o mesmo valor; validar com rodada nova.",
    "Revisao leve antes do Portao 2."
  ],
  "limites_conhecidos": [
    "Rodadas gravadas antes das fatias nao tem os dados novos (caminhada por endereco, parcelas do Valhalla) e mostram 'sem medida'."
  ]
}
```
