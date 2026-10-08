# TASK-BG-068 · Laboratorio: caminhada pela rede por endereco capturada no motor (item 9)

<!-- mentor:plano:inicio sha256="b64159016aa2771f0bb8850860fc930c4c824a1a5564cc7425725c500d3341a4" -->

## Plano (08/10/26)

Escopo fechado com o mantenedor (ver nota abaixo). Decisoes de implementacao:
- **Forma do dado:** `constraintEvidence[].addresses?: AnchorWalkEvidence[]` (`deliveryId`, `label`, `networkMeters`, `finalLegMeters`, `totalMeters`, `walkingSeconds`, `networkProven`). Opcional (Expand): manifestos antigos continuam validos; `maxWalkFromAnchorMeters` fica como esta (a elegibilidade usa).
- **Tempo a pe:** tempo da rede do provedor + trecho final pela velocidade a pe das premissas.
- **Rotulo gravado:** `notes || pointId || id` do endereco, porque o Copiar Log nao recebe o cenario.
- **Quando mede:** igual a hoje, so com `maxWalkFromStopMeters` definido (padrao 200 m); sem ele, o dossie diz que nao ha medida.

- `__utilidades-back-office__/routing-lab/core/manifest.ts` - AnchorWalkEvidence (deliveryId, rotulo, rede, trecho final, total, tempo a pe, prova de rede) e campo opcional addresses em constraintEvidence (Expand; manifestos antigos validos)
- `__utilidades-back-office__/routing-lab/core/runner.ts` - guarda a medida de cada endereco ate a ancora (ja calculada) alem do maximo usado pela elegibilidade
- `__utilidades-back-office__/routing-lab/core/exportReport.ts` - dossie: subsecao 'Caminhada da ancora ate cada endereco (pela rede)' na Secao 4, por parada (Parada #N); bloco de limites estourados por receita (BG-061) ganha o limite de distancia maxima a pe da parada por endereco
- `__utilidades-back-office__/routing-lab/core/runner.test.ts` - evidencia por endereco coerente com o maximo
- `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` - subsecao por endereco e atribuicao do limite de 200 m

Avaliacao: P/M, baixa. Habilidades: `test-design`, `data-modeling`. Gates via `node mentor.mjs task gates TASK-BG-068`.

<!-- mentor:plano:fim -->

## Escopo anotado antes do plano (fechado com o mantenedor em 08/10/26)

Fatia C do epico TASK-BG-062. Depende da TASK-BG-069 (ordem do mantenedor). O plano tecnico vem quando a fatia for puxada.

**O dado que falta:** para cada endereco de uma parada agrupada, o runner ja mede a distancia **pela rede ate o ponto em frente ao endereco + trecho final ate o pino**, saindo da ancora (`walkingProvider.findWalkingSegment` em `core/runner.ts` ~419-435), mas guarda so o **maior** valor da parada (`maxWalkFromAnchorMeters = Math.max(...)`, ~432) em `constraintEvidence`. Esse numero e o que a elegibilidade compara com o limite "Distancia maxima a pe da parada" (`maxWalkFromStopMeters`, 200 m no dossie; `core/eligibility.ts` ~160) e nao aparece em lugar nenhum. No mapa ele so coincide com o primeiro trecho do circuito (ancora -> 1o endereco) e com o ultimo (ultimo endereco -> ancora); os enderecos do meio nao tem.

**Escopo:**
1. **Motor (um lugar, vale para os 3 motores):** guardar a distancia pela rede + trecho final de **cada** endereco ate a ancora (e o tempo a pe dela), mantendo o maximo que a elegibilidade usa (Expand: campo novo opcional; manifestos antigos sem ele continuam validos). O valor vem do provedor de caminhada de cada motor (`ValhallaWalkingProvider` no Valhalla; provedor local OSM no Local A* e no A* por tempo).
2. **Dossie:** cada parada agrupada lista essa distancia por endereco; o bloco "limites estourados por parada" (TASK-BG-061) ganha o limite de 200 m, que hoje falta: "Parada #N: endereco X a 230 m da ancora pela rede > limite 200 m".

**Fora:** o popup do mapa (rotulo + dado em todo icone de endereco) e a TASK-BG-070, que consome este dado. As penalidades do Valhalla sao a TASK-BG-063; as do A* por tempo ja estao no card (TASK-BG-067).

## Decisoes tomadas
- **Forma do dado:** `ConstraintEvidence.addresses?: AnchorWalkEvidence[]` em `core/manifest.ts` (campo opcional, Expand). `maxWalkFromAnchorMeters` e `networkProven` da parada ficaram iguais; a elegibilidade nao mudou.
- **Mesma medicao, sem custo novo:** o runner grava o segmento que ja calculava para o maximo; a medicao continua so com o limite `maxWalkFromStopMeters` definido (200 m por padrao). Vale para os 3 motores pelo provedor de caminhada de cada um.
- **Tempo a pe:** tempo do provedor na rede + trecho final pela velocidade a pe das premissas.
- **Rotulo do endereco gravado na evidencia** (`notes || pointId || id`), porque o Copiar Log nao recebe o cenario.
- **Dossie:** subsecao "Caminhada da ancora ate cada endereco" depois da sequencia (Secao 4), por parada na numeracao Parada #N, com maior valor e limite; o bloco de limites estourados por receita (BG-061) ganha o limite de distancia maxima a pe da parada por endereco. Rodada agrupada sem a medida diz por que (rodada antiga ou limite nao configurado).

## O que nao foi feito, e por que
- Popup do mapa (valor pela rede em todo icone de endereco e rotulo da linha reta): TASK-BG-070, que consome este dado.

## Desfecho e Validacao Real
Comportamento nos testes automatizados (suite inteira verde): rodada agrupada real do runner guarda cada endereco, com total = rede + trecho final e o maior igual ao `maxWalkFromAnchorMeters` (`runner.test`); dossie lista por parada e por endereco com tempo a pe, aponta o endereco acima de 200 m na receita inelegivel e explica a ausencia em rodada antiga (`exportReport.test`).

Validacao manual real: sugerida, nao bloqueante (prototipo) -- copiar o dossie de uma rodada agrupada nova e conferir uma parada de 3+ enderecos: o 1o endereco deve bater com o trecho a pe ancora -> 1 do mapa (ex.: 42 m na parada #21 da Insercao) e os do meio aparecem so aqui.

Gates (worktree, evidencia em `docs-mentor/.evidencias/logs/`): tipos ✓, lint ✓, testes ✓, build ✓.

```json mentor:memoria
{
  "resultado": "A rodada agrupada passa a guardar, por endereco, a distancia pela rede + trecho final ate a ancora e o tempo a pe (ConstraintEvidence.addresses, opcional); o dossie lista por parada e atribui o limite de distancia maxima a pe da parada ao endereco que estourou.",
  "aprendizados": [
    "O runner ja media anchor -> cada endereco para a elegibilidade e descartava tudo menos o maximo; preservar a evidencia por item custou so gravar o que ja existia.",
    "No mapa, so o 1o e o ultimo endereco do circuito coincidem com essa distancia; os do meio dependem deste dado (base da BG-070)."
  ],
  "limites_conhecidos": [
    "So mede com maxWalkFromStopMeters configurado (padrao 200 m); rodadas antigas nao tem o dado e o dossie diz por que."
  ]
}
```
