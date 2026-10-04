# TASK-BG-038 · Laboratorio: limites do card de agrupamento (distancia maxima a pe, circuito a pe, maximo de entregas e de pacotes por parada) aplicados de verdade, com o valor que o card mostra

## Lugar no epico

Fatia 1 de 4 do epico TASK-BG-036 (caminhada correta e auditavel). Os limites precisam valer antes de
auditar a caminhada por parada (TASK-BG-039) e de medir a caminhada do Valhalla (TASK-BG-040).

## Problema

Os campos do card "Modo e Limites de Agrupamento" nao funcionam como mostram. Os dossies de 04/10 do
romaneio `06-07-2026.xlsx` (Ipanema, 56 entregas) declaram 60 m a pe desde a parada e 120 m de circuito,
mas as paradas andam em media ~318 m (Valhalla, 4,45 km em 14 paradas) e ~383 m (A*, 5,36 km).

## Diagnostico (no codigo)

- `browser/LaboratoryPage.tsx:118`: a configuracao nasce `{ enabled: false, maxWalkingRadiusMeters: 150,
  searchRadiusMeters: 150 }`, sem `maxWalkFromStopMeters` nem `maxLoopStreetMeters`; os quatro resets
  repetem o mesmo objeto.
- `browser/components/GroupingControls.tsx`: o card mostra `config.maxWalkFromStopMeters ?? 60` e
  `config.maxLoopStreetMeters ?? 120`: o numero aparece, mas nao esta na configuracao.
- `core/exportReport.ts:672-673`: o dossie imprime o mesmo enfeite (`?? "60 m"`, `?? "120 m"`).
- `grouping/preRouting.ts:396` e `:412`: o agrupamento so aplica o limite se o campo existir. Sem ele, so o
  raio de 150 m vale.
- A versao assincrona (a que a rodada usa) mede "a pe desde a parada" em linha reta (haversine); a sincrona
  mede pela rede pedestre. O card diz "a pe".
- `core/runner.ts` (evidencia de `maxWalkFromStopMeters`): mede da ancora ate a `roadProjection` do membro,
  que depois da TASK-BG-035 e a ancora de rua dele, nao o endereco.
- `core/eligibility.ts`: com limite definido, qualquer parada acima dele torna a tentativa inelegivel,
  inclusive a parada de um endereco so, que nenhuma receita consegue dividir.

## Plano tecnico

1. `core/grouping.ts`: `DEFAULT_GROUPING_CONFIG` ganha `maxWalkFromStopMeters: 60` e
   `maxLoopStreetMeters: 120`, os valores que o card ja mostra: fonte unica.
2. `browser/LaboratoryPage.tsx`: estado inicial, sessao salva e resets via `createDefaultGroupingConfig`.
3. `browser/components/GroupingControls.tsx`: exibe o valor da configuracao, sem numeros de enfeite;
   entrada vazia ou <= 0 nos campos obrigatorios e ignorada (nao vira 0 = sem limite silencioso). Maximo
   de entregas e de pacotes continuam opcionais ("Sem limite").
4. `core/runner.ts`: normaliza a configuracao uma vez (agrupamento, limites da elegibilidade, contexto de
   comparacao e manifesto); a evidencia "a pe desde a ancora" mede ate o endereco.
5. `grouping/preRouting.ts`: distancia maxima a pe desde a parada pela rede pedestre
   (`findWalkingSegment` ancora -> endereco), nas versoes sincrona e assincrona; o raio continua em linha
   reta como triagem.
6. `core/eligibility.ts`: parada de um endereco so isenta dos limites de circuito e de distancia desde a
   ancora; paradas agrupadas continuam checadas. O alerta dessas paradas no log/dossie fica na TASK-BG-039.

## Riscos

- Resultados mudam: mais paradas, menores, menos caminhada; rodadas antigas deixam de ser comparaveis.
- Medir a pe pela rede custa uma consulta a mais por candidato no agrupamento (A*; no Valhalla vem da
  matriz).


## Decisoes tomadas
- Padroes 60 m / 120 m confirmados pelo mantenedor no Portao 1: sao os numeros que o card ja mostrava; agora
  vivem so em `DEFAULT_GROUPING_CONFIG` e `createDefaultGroupingConfig` preenche os dois mesmo quando a
  configuracao chega com o campo `undefined` explicito.
- A rodada normaliza a configuracao na entrada de `executeLabRun` (e na avaliacao da referencia) sempre que
  ha configuracao ou receita agrupada: agrupamento, limites da elegibilidade, contexto de comparacao e
  manifesto leem os mesmos valores.
- "A pe desde a parada" pela rede (`findWalkingSegment` ancora -> endereco) nas versoes sincrona e
  assincrona, com cache por grupo e endereco, contando o primeiro membro: se ele ja passa do limite, a
  parada nao cresce.
- Parada de um endereco so isenta dos limites de circuito e de distancia desde a ancora na elegibilidade;
  paradas agrupadas continuam reprovando.
- Card: campos obrigatorios (raio, a pe desde a parada, circuito) mostram o valor aplicado; texto vazio ou
  <= 0 fica so como rascunho no campo e volta ao valor em vigor ao sair dele. Maximo de entregas e de
  pacotes seguem opcionais ("Sem limite").

## O que nao foi feito, e por que
- O dossie ainda imprime os limites com o fallback antigo (`?? "60 m"`); com a normalizacao o valor bate,
  mas imprimir o aplicado e mostrar "sem limite" de verdade fica na TASK-BG-039 (logs e dossie).
- Alerta visivel das paradas de um endereco que passam do limite: TASK-BG-039.
- Medicao com o romaneio real (`06-07-2026.xlsx`) depende da malha OSM do navegador; fica na validacao
  manual.

## Testes de descoberta
- Dois testes antigos de `grouping/preRouting.test.ts` contavam com "sem limite" como padrao ("cadeia
  proxima nao viola raio maximo da ancora" e o da ancora na malha da TASK-BG-035). Passaram a declarar
  limites folgados explicitos para isolar a regra que verificam.

## Aprendizados
- Numero exibido com `??` em tela e relatorio esconde configuracao ausente: o card, o dossie e a rodada
  pareciam concordar, e so a caminhada media (318-383 m contra 120 m) denunciou. Padrao tem de morar num
  lugar so e a tela tem de mostrar o que a rodada recebe.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. `npm run dev:lab`; recarregar a pagina do lab (o worker mudou).
2. Abrir o romaneio `06-07-2026.xlsx` sem mexer no card de limites e rodar as receitas agrupadas no A* e no
   Valhalla: o numero de paradas deve subir (eram 14) e a caminhada total cair bem abaixo de 4,45 km
   (Valhalla) e 5,36 km (A*).
3. Mudar o "Limite de Circuito" para 300 e rodar de novo: menos paradas, caminhada maior.
4. Apagar o campo do circuito: ele nao aceita vazio; ao sair do campo volta o valor em vigor.
5. Pontos de atencao: entrega isolada com acesso longo (ex.: Clube dos Caicaras) nao deve reprovar a
   tentativa ("Melhor da rodada" continua existindo).

## Desfecho e Validacao Real

**Validacao do mantenedor (04/10), romaneio `06-07-2026.xlsx`, motor Valhalla, card sem edicao:** 36
paradas (eram 14) e caminhada total de 1,78 km (era 4,45 km); veiculo 9,72 km. A Parada #4 tem circuito
de 16 m e endereco mais distante a 15 m da ancora. Os limites do card valem como exibidos.

**Achados da validacao (anteriores a esta fatia, encaminhados):**
- Trecho a pe de 0 m entre endereco e ancora visivelmente distantes. Consulta ao Valhalla local:
  `/locate` encaixa o endereco 3 (`-22.98426,-43.20883`) na Rua Visconde de Piraja a 25 m do pino, no
  mesmo ponto da ancora; a matriz pedestre da 0 m. O trecho pino -> encaixe nunca e contado (o A* faz o
  mesmo). Vai para a TASK-BG-043 (meio-fio em frente ao endereco + trecho final).
- Mesmo predio em paradas separadas: Visconde de Piraja 414 (Cacau Noir, Sala 922, Loja 114) virou tres
  entregas; os pinos encaixam a pe na Rua Maria Quiteria (esquina), a 77-80 m da ancora na Visconde, acima
  do limite de 60 m. O mantenedor apontou a causa de dominio: o app trata o predio (rua + numero) como
  endereco, com pacotes; tipos diferentes contam como entregas separadas so no atendimento (regra
  `deliveryUnitKey`, RF-007.2) e o icone fica azul se houver comercial. Vai para a TASK-BG-042.

**Gates:** tipos, lint, testes (suite inteira) e build APROVADO; vermelho registrado antes da
implementacao. Os registros estao no `.json` da tarefa.
