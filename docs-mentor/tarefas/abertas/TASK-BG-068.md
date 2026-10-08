# TASK-BG-068 · Laboratorio: caminhada pela rede por endereco capturada no motor (item 9)

## Escopo anotado antes do plano (fechado com o mantenedor em 08/10/26)

Fatia C do epico TASK-BG-062. Depende da TASK-BG-069 (ordem do mantenedor). O plano tecnico vem quando a fatia for puxada.

**O dado que falta:** para cada endereco de uma parada agrupada, o runner ja mede a distancia **pela rede ate o ponto em frente ao endereco + trecho final ate o pino**, saindo da ancora (`walkingProvider.findWalkingSegment` em `core/runner.ts` ~419-435), mas guarda so o **maior** valor da parada (`maxWalkFromAnchorMeters = Math.max(...)`, ~432) em `constraintEvidence`. Esse numero e o que a elegibilidade compara com o limite "Distancia maxima a pe da parada" (`maxWalkFromStopMeters`, 200 m no dossie; `core/eligibility.ts` ~160) e nao aparece em lugar nenhum. No mapa ele so coincide com o primeiro trecho do circuito (ancora -> 1o endereco) e com o ultimo (ultimo endereco -> ancora); os enderecos do meio nao tem.

**Escopo:**
1. **Motor (um lugar, vale para os 3 motores):** guardar a distancia pela rede + trecho final de **cada** endereco ate a ancora (e o tempo a pe dela), mantendo o maximo que a elegibilidade usa (Expand: campo novo opcional; manifestos antigos sem ele continuam validos). O valor vem do provedor de caminhada de cada motor (`ValhallaWalkingProvider` no Valhalla; provedor local OSM no Local A* e no A* por tempo).
2. **Dossie:** cada parada agrupada lista essa distancia por endereco; o bloco "limites estourados por parada" (TASK-BG-061) ganha o limite de 200 m, que hoje falta: "Parada #N: endereco X a 230 m da ancora pela rede > limite 200 m".

**Fora:** o popup do mapa (rotulo + dado em todo icone de endereco) e a TASK-BG-070, que consome este dado. As penalidades do Valhalla sao a TASK-BG-063; as do A* por tempo ja estao no card (TASK-BG-067).
