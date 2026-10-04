# TASK-BG-045 · Laboratorio: bugs que afetam o epico da caminhada (limite opcional 0 vira ilimitado em todo lugar; capacidade da parada so em pacotes, a sacola ou carrinho, sem maximo de entregas; endereco sozinho acima da sacola nao reprova a rodada)

## Lugar no epico

Fatia do epico TASK-BG-036, a fatia unica para os bugs que afetam a caminhada auditavel (decisao do
mantenedor, 04/10/26). Vem logo depois da TASK-BG-042 e antes da TASK-BG-043.

## Problema

1. **Limite opcional 0.** No dossie de 04/10/26 (`06-07-2026.xlsx`, A*) o card tinha "Maximo de entregas
   por parada: 0". O agrupamento le 0 como sem limite (`config.maxDeliveriesPerStop && ...`,
   `grouping/preRouting.ts`) e a elegibilidade como maximo 0 (`!== undefined`, `core/eligibility.ts`): toda
   parada viola e nenhuma receita fica elegivel. O card aceita 0 e negativos nos campos opcionais.
2. **Capacidade da parada (decisao do mantenedor).** O limite que faz sentido e o de pacotes: ha um limite
   fisico de quantos pacotes o entregador leva na sacola ou no carrinho. Se a parada bate no limite, nao
   entra mais endereco nela. O "maximo de entregas" sai: depois da TASK-BG-042 ele era ambiguo (um
   endereco misto e um endereco e duas entregas).
3. **Endereco sozinho acima do limite (achado no mapeamento).** A elegibilidade aplica o limite de pacotes
   tambem a parada de um endereco so e a cada entrega da modalidade individual. Um predio com 15 pacotes e
   sacola de 10 reprova a receita inteira, sem decisao de agrupamento que resolva. E o mesmo caso que a
   TASK-BG-038 isentou nos limites a pe.

## Decisoes do Portao 1 (04/10/26)

- Limite padrao de 15 pacotes por parada. Com padrao, o campo vira obrigatorio como os outros tres do
  card: nao ha mais "Ilimitado" (vazio ou zero nao se aplica; para nao limitar, um numero alto).
- Regra do limite, nas palavras do mantenedor: so se aplica ao juntar mais de um endereco numa parada,
  nunca a um endereco sozinho. Antes de juntar, verifica se a parada ja chegou ao limite e se o novo
  endereco, somando os pacotes, passaria dele; se passar, ele nao entra.

## Plano tecnico

1. `__utilidades-back-office__/routing-lab/core/grouping.ts`
   - `GroupingConfig` perde `maxDeliveriesPerStop`.
   - `DEFAULT_GROUPING_CONFIG` ganha `maxPackagesPerStop: 15`.
   - `createDefaultGroupingConfig` (a configuracao unica que o card, a rodada, a elegibilidade, o
     manifesto e o dossie leem desde a TASK-BG-038) limpa os limites: pacotes ausente, zero, negativo ou
     nao finito vira 15; `maxTotalWalkMeters` zero, negativo ou nao finito vira ausente; um
     `maxDeliveriesPerStop` vindo de configuracao antiga (sessao, rodada salva, pacote importado) e
     descartado.
2. `__utilidades-back-office__/routing-lab/grouping/preRouting.ts`: sai a checagem de entregas por parada
   nas versoes sync e async. O limite de pacotes ja barra o endereco que levaria a parada acima do limite
   e continua igual.
3. `__utilidades-back-office__/routing-lab/core/eligibility.ts`: sai o limite de entregas; o limite de
   pacotes so vale para parada com mais de um endereco.
4. `__utilidades-back-office__/routing-lab/core/runner.ts`: impressao digital do protocolo sem
   `maxDeliveriesPerStop`.
5. `__utilidades-back-office__/routing-lab/core/exportReport.ts`: dossie sem a linha de maximo de
   entregas.
6. `__utilidades-back-office__/routing-lab/browser/components/GroupingControls.tsx` e `browser/labels.ts`:
   sai o campo de entregas; o campo de pacotes vira obrigatorio como os outros tres (padrao 15; vazio,
   zero ou negativo fica so no campo e volta ao valor ao sair dele, como na TASK-BG-038). Rotulos e ajuda
   (?) do card ficam para o epico de UI.
7. Testes (TDD, vermelho antes):
   - `core/grouping.test.ts` > limite de pacotes padrao 15 e o de entregas antigo sai
   - `core/runner.test.ts` > limite de pacotes zero nao torna as receitas inelegiveis
   - `grouping/preRouting.test.ts` > limite de pacotes fecha a parada antes de estourar a sacola
   - `core/eligibility.test.ts` > limite de pacotes vale para parada agrupada e nao para endereco sozinho
   - `browser/components/GroupingControls.test.tsx` > card so tem limite de pacotes com padrao 15
   - testes antigos que usam o limite de entregas (`preRouting`, `runner`, `exportReport`, `grouping`,
     `GroupingControls`) passam a usar o de pacotes.

## Riscos

- Rodadas novas passam a limitar a 15 pacotes por parada por padrao: paradas que antes juntavam mais
  pacotes se dividem.
- Sessao, rodada salva ou pacote com maximo de entregas perde esse limite em silencio: a rodada nova
  agrupa diferente da antiga.
- A impressao digital do protocolo muda; ela so compara tentativas da mesma rodada.
- Endereco acima da sacola exige mais de uma viagem a pe; esta fatia so deixa de reprovar a rodada por
  isso, sem modelar a viagem extra.

## Decisoes tomadas
- A limpeza vale para todos os limites do card, nao so os opcionais: 0 vindo de sessao ou pacote antigo
  em raio, distancia desde a parada ou circuito quebrava do mesmo jeito ("sem limite" no agrupamento,
  "maximo 0" na elegibilidade). Numero finito acima de zero ou o padrao.
- Card: com todos os campos obrigatorios, o ramo de campo opcional do `handleNumberChange` saiu.
- Elegibilidade: o limite de pacotes so olha parada com mais de um endereco; a individual nunca.
- Configuracao antiga com maximo de entregas: descartada na configuracao unica; a elegibilidade nao o le
  mais, entao rodadas antigas reavaliadas deixam de ser reprovadas por ele.

## O que nao foi feito, e por que
- Viagem extra do endereco acima da sacola (mais de uma ida a pe): sem modelo.
- Rotulos cortados e ajuda (?) do card: epico de UI.
- Tentativa antiga que gravou limite de pacotes 0 continua reprovada ao ser reavaliada: a elegibilidade
  le o limite salvo nela.

## Testes de descoberta
- O teste RF-073 de limites exigia que pacotes 0 reprovasse uma tentativa individual: era o proprio bug.
  Passou a usar a caminhada total, que continua valendo na individual.
- Configuracao antiga escrita como literal nao compila mais (o tipo nao tem o campo): o teste da rodada a
  trata como dado salvo.

## Aprendizados
- `x && ...` e `x !== undefined` leem 0 de jeitos opostos. Limite novo passa pela limpeza de
  `createDefaultGroupingConfig` antes de chegar a qualquer leitor.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Recarregar o lab do worktree: o card mostra so "Maximo de Pacotes por Parada", com 15.
2. Apagar o campo ou digitar 0: nada muda na rodada e o campo volta a 15 ao sair dele.
3. Rodar `06-07-2026.xlsx` agrupado: receitas elegiveis de novo, nenhuma parada agrupada acima de 15
   pacotes; endereco sozinho com mais de 15, se houver, nao reprova.
4. Dossie: sem a linha de entregas; "Maximo de Pacotes por Parada: 15 pacotes".

## Desfecho e Validacao Real
- Vermelho registrado antes da implementacao: os cinco criterios falharam pelo motivo esperado (rodada
  com limite 0 inelegivel, como no dossie de 04/10/26).
- Gates pelo `task gates`: tipos, lint, testes e build.
- Configuracao salva com "maximo de entregas: 0" deixa de ter efeito: o card, a rodada e o dossie leem a
  configuracao limpa, com pacotes em 15.
- Validacao manual: o mantenedor confirmou "validado" em 04/10/26, depois do roteiro acima; nao detalhou
  os numeros observados.
