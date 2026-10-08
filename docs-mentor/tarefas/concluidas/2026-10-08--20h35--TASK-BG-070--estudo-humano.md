# TASK-BG-070 · Laboratorio: popup de todo endereco com a distancia pela rede ate a ancora e rotulo da linha reta

<!-- mentor:plano:inicio sha256="59614aed6a0e12dde74b70d10e60e0bfab2084ebde2dccd085a711e108185f9f" -->

## Plano (08/10/26)

**Inventario (descoberta):** quatro lugares do mapa calculam linha reta ate a ancora/veiculo:
1. Membro de parada agrupada expandida: `LaboratoryMap.tsx` ~948, popup "Acesso ate a ancora (veiculo)" -- o caso da tarefa.
2. Parada recolhida: `LaboratoryMap.tsx` ~783/854 -- agrupada "mais distante da ancora (linha reta/aerea)"; **de 1 endereco: "Distancia de caminhada da ancora ao endereco", linha reta sem rotulo**.
3. Ancora da parada expandida: `labMapPopups.ts` ~258, "mais distante da ancora", linha reta sem rotulo.
4. Endereco no modo individual: `LaboratoryMap.tsx` ~1367, "Acesso ate a ancora (veiculo)" em linha reta, enquanto a linha de acesso desenhada ja usa rede + trecho final.

**Desenho:**
- `core/walkBreakdown.ts`: `measureAnchorWalk(stop, deliveriesById, walkingProvider, walkingSpeedMps, beforeEach?)` devolve a `ConstraintEvidence` da parada (o laco da TASK-BG-068, com `beforeEach` para o orcamento do runner); `anchorWalkFor(attempt, deliveryId)` acha a medida de um endereco.
- Runner usa a funcao (sem mudar resultado). Referencia humana tambem grava `constraintEvidence` (mesmo cache do Valhalla que as receitas).
- Popups (decisao do mantenedor no Portao 1: as duas leituras ficam): "🚶 A pe ate a ancora: **42 m** (rede 12 m + trecho final 30 m) · ⏱️ 30 s · limite a pe 200 m" -- a soma das duas linhas (pino -> meio-fio, meio-fio -> ancora), que confere o limite de caminhada -- e "📏 Linha aerea ate a ancora: **33 m** · raio 150 m" -- uma linha unica, que confere o raio. Modo individual: "ate o veiculo", sem limite nem raio. Sem medida pela rede: "sem medida pela rede nesta rodada". "Mais distante da ancora" mostra as duas leituras.

- `__utilidades-back-office__/routing-lab/core/walkBreakdown.ts` - measureAnchorWalk (medida ancora -> cada endereco pela rede + trecho final, extraida do runner) e anchorWalkFor (busca a medida de um endereco no attempt)
- `__utilidades-back-office__/routing-lab/core/runner.ts` - usa measureAnchorWalk no lugar do laco inline (mesmo resultado, mesmo consumo de orcamento)
- `__utilidades-back-office__/routing-lab/core/referenceEvaluation.ts` - a referencia humana tambem grava constraintEvidence com a medida por endereco
- `__utilidades-back-office__/routing-lab/browser/components/labMapPopups.ts` - buildAnchorDistanceHtml / buildFarthestFromAnchorHtml: 'A pe ate a ancora' (rede + trecho final, contra o limite a pe) e 'Linha aerea ate a ancora' (contra o raio), cada uma rotulada; popup da ancora com as duas leituras do mais distante
- `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx` - membro de parada expandida, parada recolhida (singleton e agrupada), ancora expandida e endereco do modo individual usam a medida pela rede
- `__utilidades-back-office__/routing-lab/core/walkBreakdown.test.ts` - measureAnchorWalk e anchorWalkFor
- `__utilidades-back-office__/routing-lab/core/referenceEvaluation.test.ts` - referencia com medida por endereco
- `__utilidades-back-office__/routing-lab/browser/components/labMapPopups.test.ts` - rotulos novos e fallback de linha reta
- `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx` - popups do mapa com a medida da rodada

Avaliacao: M/M, moderada (acoplamento). Habilidades: `ui-design`, `test-design`. Gates via `node mentor.mjs task gates TASK-BG-070`; revisao leve antes do Portao 2.

<!-- mentor:plano:fim -->

## Escopo anotado antes do plano (mantenedor, 08/10/26)

Fatia do epico TASK-BG-062. **Depende da TASK-BG-068**, que passa a guardar a distancia pela rede por endereco. O plano tecnico vem quando a fatia for puxada.

**Achado (investigado em 08/10/26):** o popup de cada endereco mostra "Acesso ate a ancora (veiculo)" com a **linha reta** ate a ancora (`computeHaversineMeters` em `browser/components/LaboratoryMap.tsx` ~947 e ~1367), e o tempo e essa reta dividida pela velocidade a pe. O rotulo nao diz que e linha reta. Caso medido (romaneio 06-07-2026.xlsx, Insercao, parada #21, endereco 1): popup 33 m / 24 s; caminhada real do trecho ancora -> endereco 1 = 42 m / 30 s (12 m pela rede + 30 m de chegada), que e o que entra na conta.

**Escopo:**
1. **Todo icone de endereco** (membro de parada agrupada e singleton) mostra a distancia **pela rede + trecho final** ate a ancora e o tempo a pe dela, com o dado da TASK-BG-068 -- inclusive os enderecos do meio do circuito, que hoje nao tem.
2. **Rotulo corrigido:** a linha reta, se continuar no popup, aparece rotulada como "linha reta"; nunca mais como "acesso" sem qualificacao.

## Decisoes tomadas
- **As duas leituras ficam** (mantenedor, Portao 1): "A pe ate a ancora" = soma das duas linhas (pino -> meio-fio, meio-fio -> ancora pela rede), contra o limite a pe; "Linha aerea ate a ancora" = uma linha unica, contra o raio. Cada uma com rotulo proprio, o limite/raio ao lado e aviso quando estoura.
- **Medida extraida** para `core/walkBreakdown.ts` (`measureAnchorWalk`), usada pelo runner (com o consumo de orcamento por endereco via `beforeEach`) e pela avaliacao da referencia humana; `anchorWalkFor` / `anchorEvidenceFor` leem a medida no mapa.
- **Referencia humana medida** (pedido "todo endereco"): passa a gravar `constraintEvidence`. Efeito: a elegibilidade informativa dela (fora do ranking) deixa de dizer "nao comprovado" e passa a refletir o limite de 200 m de verdade.
- **Modo individual:** "ate o veiculo" = rede ate o ponto em frente (em geral 0) + trecho final so de ida; sem limite nem raio (nao se aplicam). A linha de acesso desenhada no mapa nao foi tocada.
- **Parada de 1 endereco** recolhida: mesma linha "A pe ate a ancora" do endereco, sem limite (a elegibilidade nao limita parada de 1 endereco).
- **Tempo a pe alinhado a conta** (mantenedor, depois da tela de 08/10/26): o popup e o dossie diziam 31 s e o painel do trecho 30 s para os mesmos 42 m. A medida por endereco somava o tempo do motor na rede + trecho final / velocidade; a conta da parada (`evaluateGrouped.ts`) e o painel usam distancia / velocidade a pe. `measureAnchorWalk` passou a usar distancia / velocidade: os tres mostram o mesmo tempo. O score nao muda (a medida por endereco nao entra nele).
- **Sem identificador cru** (mantenedor, mesma tela): o hover nativo do pino mostrava "Endereco #addr:visconde de piraja|550" e o painel do trecho "Endereco 1 (#addr:...)". Os dois passam a usar o endereco legivel (`formatFriendlyAddress`), como o popup ja fazia.

## O que nao foi feito, e por que
- A linha de acesso do modo individual e os trechos do circuito a pe continuam como estavam ("nao va quebrar o que ja ok").

## Testes de descoberta
- O teste do mapa precisou de `maxWalkingRadiusMeters` em `comparisonContext.limits` (campo obrigatorio de `GroupingConfig`).

## Aprendizados
Ver bloco de memoria.

## Roteiro Sugerido de Validacao Manual (Usuario)
Rodar o romaneio 06-07-2026 agrupado (rodada nova: as antigas nao tem a medida). Expandir a parada #21 da Insercao e passar o mouse nos 4 enderecos: "A pe ate a ancora" deve bater com o dossie (42 m, 44 m, 62 m, 14 m) e "Linha aerea" vem logo abaixo com o raio. Conferir tambem: uma parada de 1 endereco recolhida, o popup da ancora (mais distante nas duas leituras), o mapa da referencia (Minha rota) e uma receita individual ("ate o veiculo"). Orientativo, sem bloqueio.

## Desfecho e Validacao Real
Validacao manual do mantenedor (08/10/26, rodada nova): parada #21 da Insercao, endereco 1 -- popup "A pe ate a ancora: 42 m (rede 12 m + trecho final 30 m) · 30 s · limite a pe 200 m" e "Linha aerea: 33 m · raio 150 m", iguais ao painel do trecho e ao dossie; hover e painel sem o identificador cru. A tela anterior com 31 s era de rodada calculada antes da correcao do tempo. Gates: tipos, lint, testes (suite inteira) e build aprovados via `task gates`. Revisao leve registrada antes do Portao 2: 3 achados (caminhada estimada sem marca no popup, "Infinity km" sem caminho pela rede, texto do limite duplicado), corrigidos nesta tarefa com teste; refeita apos as duas correcoes da validacao (4 achados, nenhum bloqueante).

```json mentor:memoria
{
  "resultado": "Todo icone de endereco no mapa mostra a caminhada ate a ancora/veiculo pela rede + trecho final (a mesma do dossie e da conta) e a linha aerea rotulada, com limite a pe e raio ao lado; a referencia humana passa a ter a medida por endereco.",
  "aprendizados": [
    "Linha aerea e caminhada respondem perguntas diferentes (raio x limite a pe): o mantenedor quer as duas, cada uma com rotulo proprio, nao uma no lugar da outra.",
    "Havia 4 pontos do mapa com linha reta ate a ancora, nao 2: parada recolhida (inclusive a de 1 endereco), ancora expandida, membro e endereco do modo individual.",
    "Tempo a pe exibido segue a conta da parada (distancia / velocidade), nao a duracao do motor: misturar as duas fontes deu 1 s de diferenca entre popup e painel."
  ],
  "limites_conhecidos": [
    "Rodadas gravadas antes da TASK-BG-068 mostram 'sem medida pela rede nesta rodada' no lugar da caminhada.",
    "No Valhalla, par ancora -> endereco fora do cache cai no provedor de reserva e aparece como estimado no dossie."
  ]
}
```
