# TASK-BG-055 · F3 da BG-049: laboratorio e referencia humana importam os mesmos enderecos canonicos do app

## Plano tecnico (Portao 1)

**Pedido:** "pode iniciar a proxima" (06/10/26): F3 do epico BG-049. Desenho de origem: ondas e matriz de testes de
`docs-mentor/rascunhos/planejamentos/2026-10-05--bg-049-importacao-unica-e-enderecos-visiveis.md`. Contratos usados:
`normalizeAddressImport` (F1), `migrateAddressRoute` (F2a), regra de atendimento por endereco (F1/F2b).

**O que muda no laboratorio** (app e Original nao mudam):
- Universo do romaneio 06-07-2026: 52 -> **48 enderecos**, os mesmos IDs e pinos do app. O 580 passa a usar o pino com
  mais pacotes do proprio endereco (hoje usa o da primeira linha, 18 m ao lado).
- Atendimento igual ao do app para os mesmos enderecos.
- Referencia humana (Minha rota exportada) deixa de sair "Invalida" pelo 550 em duas paradas: o endereco fica na
  primeira parada e um **aviso** diz o que foi ajustado.
- Pacotes sem localizacao aparecem na descricao da importacao (a lista e da F4b).

### 1 · Universo canonico (`__utilidades-back-office__/routing-lab/browser/scenarioImport.ts`)

- `groupPointsByBuilding` (chave `addressKeyFor`, pino da primeira linha) sai. Os tres caminhos de importacao
  (planilha, linhas JSON e roteiro exportado) passam por `normalizeAddressImport(rows)`: uma entrega por endereco
  localizado, no pino da F1, com todas as ocorrencias.
- Cada pacote leva a chave de atendimento da F1 (`addressDeliveryUnitKey(endereco, tipo do parser, complemento)`), que
  `computeDeliveryServiceSeconds` ja usa por entrega. O tipo exibido nos popups continua vindo da coluna Location
  Type, como hoje.
- Roteiro exportado sem `rows`: as linhas saem de `packages/rawData` (`extractAllRowsFromPayload`, o mesmo do app).
- O caminho de reserva para coordenadas fora do Rio (fixtures sinteticos) fica como esta.

### 2 · Referencia humana

- `migrateAddressRoute(payload.route, imported)` converte o roteiro exportado (antigo `pt_` ou novo `addr`, este volta
  intacto) antes de ligar paradas a entregas. Cada `pointId` canonico vira a entrega de mesmo ID.
- Do relatorio da conversao: paradas esvaziadas, enderecos repetidos e planejado+ignorado viram
  `migrationWarnings`; referencias nao resolvidas continuam em `diagnostics` e impedem "completa".
- `coverage.isComplete` deixa de contar avisos; `sourceRoute` passa a ser o roteiro convertido (mesmos IDs de parada,
  raios e ancoras) e `sourcePoints` os pontos canonicos.

### 3 · Apresentacao

- `ExportedRouteReference.migrationWarnings?` em `__utilidades-back-office__/routing-lab/core/types.ts`.
- `referenceImportNotices(reference)` em `__utilidades-back-office__/routing-lab/browser/referencePresentation.ts` separa avisos de problemas.
- `__utilidades-back-office__/routing-lab/browser/components/ComparisonScopeControls.tsx` mostra os avisos abaixo do selo de cobertura.

### Arquivos (8)

| Arquivo | Mudanca |
|---|---|
| `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts` | universo canonico, referencia convertida, avisos |
| `__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts` | 2 testes novos; testes da regra antiga de predio passam a regra canonica |
| `__utilidades-back-office__/routing-lab/core/types.ts` | `migrationWarnings` |
| `__utilidades-back-office__/routing-lab/browser/referencePresentation.ts` | `referenceImportNotices` |
| `__utilidades-back-office__/routing-lab/browser/referencePresentation.test.ts` | 1 teste |
| `__utilidades-back-office__/routing-lab/browser/components/ComparisonScopeControls.tsx` | avisos |
| `__utilidades-back-office__/routing-lab/core/referenceEvaluation.test.ts` | 1 teste |
| `__utilidades-back-office__/routing-lab/core/evaluateGrouped.test.ts` | 1 teste |

`core/referenceEvaluation.ts` e `core/evaluateGrouped.ts` **nao devem mudar**: a referencia convertida ja chega sem
repeticao, e o atendimento ja usa a chave por pacote. Os dois testes provam isso; se reprovarem por outro motivo, volto
ao Portao 1.

### Criterios de aceite e testes

1. `scenarioImport.test.ts > imports the same canonical addresses from equivalent rows and exported routes`
2. `scenarioImport.test.ts > keeps full reference coverage after canonical merging and reports emptied stops`
3. `referencePresentation.test.ts > distinguishes migration warnings from missing coverage`
4. `referenceEvaluation.test.ts > evaluates canonical coverage without counting conversion warnings as invalidity`
5. `evaluateGrouped.test.ts > matches canonical app delivery seconds for the shared service profile`
6. Pacotes de experimento e sessoes salvas inalterados (suites de `importExport` e `storage` verdes).
7. `npm run test:lab` e `npm run build:lab` com saida guardada.
8. Validacao manual no laboratorio (roteiro abaixo).

### Analise de impacto (Strict)

- **Alcance:** so o modo laboratory. `scenarioImport` e o unico consumidor de `groupPointsByBuilding` (conferido).
- **Reversibilidade:** revert do commit; nada persistido muda de formato. Cenarios importados depois da F3 ficam salvos
  no armazenamento do laboratorio com a regra nova.
- **Decisoes em aberto:** o tipo dos popups (acima, mesma limitacao do app).
- **Riscos nao mitigaveis:** resultados ja salvos foram calculados com a regra antiga e nao sao recalculados; comparar
  exige reimportar.

**Proporcionalidade:** pediram a F3; proponho 8 arquivos (4 de producao, 4 de teste), abaixo do limite de 12.

**Habilidades de execucao:** `test-design` (testes antes; caracterizacao de evaluate/referenceEvaluation).

**Avaliacao:** humano M, IA G. Dimensao dominante: acoplamento (adaptador do laboratorio com tres caminhos de
importacao e a referencia). Perfil: modelo geral de maior capacidade, effort alto.

**§6 (o que se reporta sempre):** 1. Seguranca: nada novo. 2. Dado pessoal: o teste "without logging personal
payloads" continua; avisos usam IDs e contagens. 3. Performance: uma normalizacao por importacao. 4. Requisito
contradito: tipo dos popups pela coluna (limitacao registrada). 5. Gate que nao checa nada: nenhum.

## Decisoes tomadas
- **Escolha do Portao 1 aprovada (06/10/26):** tipo dos popups segue pela coluna Location Type; atendimento pelo tipo
  do parser.
- **`sourceRoute` continua o retrato fiel do roteiro exportado** (nao o convertido): a avaliacao so le dele config,
  raios e ancoras editadas por ID de parada, que a conversao preserva. Muda o plano, que previa o convertido.
- **ID repetido literalmente no roteiro humano continua diagnostico** (erro do dado); so a juncao de pinos diferentes
  do mesmo predio vira aviso. Referencia nao resolvida dentro de uma parada vira membro `unresolved_<id>`, para a
  avaliacao continuar vendo-a fora do universo; nao resolvida na lista de ignorados vira aviso.
- **Ids de pontos de outra origem** (roteiro com `rows` e pontos com ids que nao sao `pt_`): ligados ao endereco pelo
  pacote (rastreio ou id) e, sem pacote, pela coordenada, como o laboratorio ja fazia; entram como aliases extras na
  migracao da F2a.
- **`rowsFromPoints` no lugar de `extractAllRowsFromPayload`** (o plano citava esse): ele monta as mesmas linhas a
  partir dos pacotes, mas preserva os ids originais dos pontos para os aliases.
- **Ids das entregas passam a ser os canonicos do app** em todos os caminhos, inclusive no romaneio bruto em JSON com
  coluna de ponto propria (`PT_02`, `PED_003`), porque a paridade com o app exige o mesmo id.

## O que nao foi feito, e por que
- **Tipo nos popups pelo parser:** F4a/F4b (escolha do Portao 1).
- **Recalculo de sessoes e pacotes de experimento antigos:** nao se faz; comparar exige reimportar.
- **`core/referenceEvaluation.ts` e `core/evaluateGrouped.ts`:** nao mudaram, como o plano previa; os dois testes novos
  passaram sem tocar neles.

## Testes de descoberta
- **Doze testes antigos do laboratorio mudaram de expectativa**, todos por efeito pretendido da F3: ids das entregas
  agora canonicos (`pt_1`, `PT_02`, `PED_003`, `pino_a`, `del_a` -> ids do app); predio em duas paradas virou aviso
  com referencia completa; lista de exportacoes de `referencePresentation` ganhou `referenceImportNotices`; id do
  pacote = rastreio, como no app (`k1` -> `T1`).
- **Par real JSON x planilha (25-09-26):** os dois caminhos geram o mesmo universo (57 enderecos, 85 pacotes, mesma
  ordem). Reprovava so o oraculo de tipos, montado pela regra antiga (`addressKeyFor`, pino da primeira linha); passou a
  usar os enderecos canonicos do app.
- **Fixture em (0, 0):** a importacao agora aplica os limites do Rio do app; a fixture de apresentacao foi levada para
  coordenadas do Rio (o app nunca exporta ponto fora deles).
- Vermelho registrado pelo CLI: 4 arquivos e 5 testes novos falhando, 1617 passando.

## Aprendizados
- Teste que usa a implementacao antiga como oraculo vira trava contra a mudanca pretendida: o oraculo precisa ser o
  contrato novo (aqui, `normalizeAddressImport`), nao a regra que esta sendo trocada.

## Roteiro Sugerido de Validacao Manual (Usuario)
**Obrigatorio antes do Portao 2.** No laboratorio (`npm run dev:lab`), com o romaneio 06-07-2026:

1. **Importar a planilha:** a descricao mostra **48 enderecos** e 83 pacotes.
2. **Mesmos enderecos do app:** 547 e 580 como um endereco cada; 444 e 437 separados; o 580 no pino com mais
   pacotes.
3. **Importar a Minha rota exportada do app** (JSON da F2b): referencia **completa**, sem "Invalida"; se a rota tinha o
   550 em duas paradas, aparece o aviso do ajuste.
4. **Atendimento e totais:** rodar a referencia e comparar o tempo de entregas com o Sumario do app para a mesma rota
   (entregas ~2 h 13 min na validacao da F2b). Distancias podem diferir (motor e grafo do laboratorio); o atendimento
   deve bater.
5. **Sessoes antigas:** abrir uma sessao salva antes; ela abre como estava (sem recalculo).

## Desfecho e Validacao Real
- **Gates** (pelo CLI, com evidencia): tipos, lint, testes (155 arquivos, 1622 testes) e build APROVADOS. Extra
  (criterio 7): `npm run test:lab` (68 arquivos, 559 testes) e `npm run build:lab` com saida 0.
- **Validacao manual concluida (06/10/26, "validado" pelo mantenedor, `npm run dev:lab`):**
  - planilha 06-07-2026: 48 entregas e 83 pacotes (antes 52 enderecos); ids canonicos no dossie, inclusive `462b` e o
    S/n do Clube dos Caicaras como endereco nao confirmado;
  - atendimento 2 h 13 min (`serviceSeconds` 7980) em todas as receitas, igual ao Sumario do app na F2b;
  - Minha rota exportada do app importada como referencia humana: avaliada "Concluida", 23 paradas, mesmo atendimento
    de 7980 s, sem "Invalida"; 547 e 550 como enderecos distintos na parada 11;
  - experimentos salvos antes continuam com o resultado calculado e 52 enderecos (sem recalculo).
- **Fora desta fatia (decisao do mantenedor):** popups, navegacao e zoom automatico do laboratorio vao para o multirao
  de UI. Tambem pendente de apresentacao: o id longo do endereco nao confirmado (S/n) aparece cru no dossie.
- **Conclusao:** laboratorio e referencia humana sobre os mesmos enderecos canonicos e o mesmo atendimento do app; a
  comparacao app x laboratorio passa a usar a mesma regra.
