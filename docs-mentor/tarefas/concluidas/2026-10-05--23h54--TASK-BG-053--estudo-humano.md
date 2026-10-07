# TASK-BG-053 · F2a da BG-049: migracao dos roteiros salvos para a identidade de endereco e copia de recuperacao no mesmo store (DB_VERSION inalterada), ainda sem ativar

## Plano tecnico (Portao 1)

**Pedido:** seguir para a F2a do epico BG-049 ("autorizado", 05/10/26). Desenho de origem: secoes "Backup e
compatibilidade" e "Ondas F1-F4" de `docs-mentor/rascunhos/planejamentos/2026-10-05--bg-049-importacao-unica-e-enderecos-visiveis.md`.
A secao "Migracao conservadora e persistencia" do mesmo rascunho e a proposta anterior (store v2 com upgrade) e
nao vale mais.

**O que entrega:** APIs novas e **inativas**. Nenhuma tela, nenhum consumidor; a F2b chama tudo isto antes do
HYDRATE e do Sumario.

### 1 · `migrateAddressRoute(route, imported)` (novo `src/utils/routing/migrateAddressRoute.ts`)

Entrada: o `PlannedRoute` salvo (IDs `pt_<coordenada>` de `buildDeliveryPoints`) e o `AddressImportResult` da F1
(`normalizeAddressImport(rows)`, com `aliases` `oldPointId -> addressIds[]` e `points` canonicos).
Saida: `{ status: "current" | "migrated", route, report }`.

Regras, nesta ordem:
1. `route.addressIdentityVersion === 1` -> devolve o mesmo roteiro, `status: "current"`, relatorio vazio
   (idempotencia).
2. Paradas ordenadas por `order`, posicao no array como desempate.
3. Cada `pointId` vira os enderecos do alias (um-para-muitos: o pino antigo de 444/437 vira dois enderecos). ID
   que ja e de endereco passa direto.
4. A primeira parada que planeja um endereco fica com ele; repeticoes posteriores saem, com registro em
   `report.duplicatePlanned` (endereco, parada que ficou, parada que perdeu).
5. Endereco planejado **e** ignorado continua planejado e entra em `report.plannedAndIgnored`. So ignorado continua
   ignorado (`ignoredPointIds` remapeado do mesmo jeito).
6. Endereco que ficou sem localizacao na regra nova (pendencia da F1, sem pino) sai da parada e entra em
   `report.pendingPlanned`; ID legado sem alias entra em `report.unresolved`. **Nada some calado.**
7. Paradas que ficaram vazias saem (`report.removedStops`, com o numero antigo) e a ordem e renumerada 1..n.
8. Paradas preservam `id`, `vehicleStop`, `reversed`, `vehicleStopIsDefault` e `radiusMeters`; o roteiro preserva
   `id`, `createdAt`, `startPoint` e `config`.
9. Parada cujo conjunto mudou alem de renomear 1:1 (juncao, expansao, remocao) e reordenada pela mesma regra do
   builder ao acrescentar ponto (`nearestFirstOrder(vehicleStop, pontos, reversed, isDefault ? primeiro : undefined)`,
   `builder.ts:391`) e entra em `report.changedStopIds`. Renomeacao 1:1 mantem a ordem salva.
10. `addressIdentityVersion: 1` no roteiro devolvido.

**Decisao para o Portao 1:** ID desconhecido sai do roteiro migrado e fica no relatorio e na copia de recuperacao,
em vez de ser mantido no roteiro. Motivo: o HYDRATE (`builder.ts:429`) ja descarta ID que a planilha nao tem, entao
mante-lo so deixaria uma referencia que nada resolve; quem precisa mostrar a perda e a F2b, a partir do relatorio.

### 2 · Copia de recuperacao no mesmo store (`src/services/routeStorage.ts`)

- Chave da copia: `[manifestId, ["identity-backup-v1", routeName]]`, registro `{ kind: "identity-backup",
  originalRouteName, record, savedAt }`. Conferido com fake-indexeddb em 05/10/26: o `keyPath` composto aceita a
  parte em array, a faixa atual `[m, ""]..[m, "\uffff"]` **nao** alcanca a copia, e `[m]..[m, [[]]]` alcanca ativo e
  copia do romaneio `m` sem vazar para `m10`.
- `saveMigratedRoteiro(manifestId, routeName, route)`: uma transacao `readwrite` le o ativo e a copia; grava a copia
  so se ausente (reexecucao nao substitui a primeira); grava o ativo convertido **sem** resumo. Qualquer falha aborta
  a transacao inteira e devolve `{ status: "error" }`.
- `getRoteiroBackup(manifestId, routeName)` devolve o registro antigo ou `null`.
- `restoreRoteiroBackup(manifestId, routeName)` regrava o registro antigo como ativo, sem resumo, e mantem a copia.
  A leitura pelo app atual vai migrar de novo; edicoes feitas depois da migracao nao sao convertidas de volta.
- `listRoteiroKeys` e `listRoteiroSummaries` ignoram copias. `deleteRoteiro` apaga ativo e copia na mesma
  transacao. `deleteManifestRoteiros` passa a usar a faixa `[m]..[m, [[]]]`. `clearRoteiros` ja limpa tudo.
- `DB_VERSION` continua 1. O formato do registro ativo nao muda.

### 3 · Tipo (`src/types/routing.ts`)

`PlannedRoute.addressIdentityVersion?: number`, opcional: ausente = legado (pontos por coordenada).

### 4 · ADR-011 (`docs/arquitetura/ADR/ADR-011.md`)

Registra a decisao de persistencia: identidade de endereco nos roteiros salvos por migracao na abertura, copia de
recuperacao no mesmo store com chave em array, sem upgrade de banco; alternativas (DB_VERSION + store v2, Dexie) e
o risco aceito das duas abas. Relaciona-se com a ADR-009 (modelos de dominio separados por modo).

### Arquivos (6)

- `src/utils/routing/migrateAddressRoute.ts` - novo
- `src/__tests__/utils/routing/migrateAddressRoute.test.ts` - novo
- `src/types/routing.ts` - campo opcional
- `src/services/routeStorage.ts` - copia, restauracao, filtros e exclusao
- `src/__tests__/services/routeStorage.test.ts` - testes novos
- `docs/arquitetura/ADR/ADR-011.md` - novo

### Criterios de aceite e testes

1. Conversao, conflitos, ancora/sentido, renumeracao e reordenacao: `migrateAddressRoute.test.ts > preserves
   coverage anchors and sense while resolving repeated planned and ignored addresses`.
2. Idempotencia e referencias nao resolvidas: `migrateAddressRoute.test.ts > is idempotent and reports unresolved
   references instead of discarding them`.
3. Copia imutavel, sem resumo e aborto na falha: `routeStorage.test.ts > creates one immutable recovery copy and
   aborts conversion on write failure` (falha simulada com valor nao clonavel no roteiro).
4. Restauracao, listagem e exclusao: `routeStorage.test.ts > restores legacy data and excludes or deletes backup
   records with their owner`.
5. Nada ativado: busca de importadores fora dos testes.
6. Suite inteira verde.

Testes escritos antes, com o vermelho registrado pelo `task gate ... testes`. Fixtures sinteticas, sem dado real.

### Analise de impacto (Strict)

- **Alcance:** 2 modulos de producao (`utils/routing`, `services/routeStorage`) e 1 tipo. Importadores de
  `routeStorage` hoje: MapPage, SummaryPage, RoutesPage e servicos de manifesto. Nenhum muda de comportamento
  enquanto nao houver copia no banco, e copia so nasce por `saveMigratedRoteiro`, que ninguem chama ate a F2b.
- **Reversibilidade:** total nesta fatia (APIs inativas, revert de um commit). Depois da F2b, a copia e o caminho de
  volta para cada roteiro.
- **Decisoes em aberto:** a do ID desconhecido (acima).
- **Riscos nao mitigaveis:** aba antiga gravando o formato legado por cima do migrado. Aceito no rascunho; a copia
  preserva o original e a proxima abertura migra de novo.

### Alternativas consideradas

| Pratica | Pegaria o caso? | Custo |
|---|---|---|
| Subir `DB_VERSION` e criar store v2 (expand-contract classico) | Sim, mas a conversao precisa das linhas do romaneio, que so existem ao abrir o roteiro; o upgrade so criaria estrutura | Tratar upgrade bloqueado por aba antiga; leitura dupla. Descartado no rascunho |
| Dexie.js com `version().upgrade()` | So a parte de schema | Dependencia nova para um store. Descartado |
| Copia no mesmo store com chave em array (escolhida) | Sim | Filtros de listagem e faixa de exclusao novos, cobertos por teste |

**Proporcionalidade:** pediram a F2a; proponho os 5 arquivos de codigo/teste do rascunho mais a ADR-011 que a
cerimonia Strict pede para a decisao de persistencia. Abaixo do limite de 12 arquivos do epico.

**Habilidades de execucao:** `data-modeling` (migracao idempotente e reversivel, checklist da skill) e `test-design`
(testes antes, AAA).

**Avaliacao:** humano M, IA G. Dimensao dominante: validacao discriminatoria (provar conservacao e aborto
transacional). Perfil: modelo geral de maior capacidade, effort alto.

**§6 (o que se reporta sempre):** 1. Seguranca: nada novo (RA-001 segue registrado). 2. Dado pessoal: a copia guarda
o mesmo conteudo do registro ativo, so localmente; diagnosticos e relatorio usam IDs, sem texto de endereco em log.
3. Performance: uma transacao por roteiro migrado; listagens continuam um `getAll`/`getAllKeys`. 4. Requisito
contradito: o HYDRATE descarta ID desconhecido sem aviso (`builder.ts:429`); a F2b deve mostrar o relatorio.
5. Gate que nao checa nada: nenhum encontrado.

## Decisoes tomadas
- **Referencia nao resolvida sai do roteiro migrado** e fica em `report.unresolved` e na copia de recuperacao
  (decisao do Portao 1, 05/10/26). Duas razoes: `unknown` (sem alias nem endereco com esse ID) e `unlocated` (o
  endereco existe, mas nao tem pino na regra nova). Uma referencia parcialmente sem localizacao (alias para dois
  enderecos, um sem pino) tambem e relatada e conta como mudanca da parada.
- **Repeticao dentro da mesma parada** (dois pinos antigos do mesmo predio na mesma parada) junta em silencio no
  relatorio de repeticoes, porque nenhuma parada perde o endereco; a parada entra em `changedStopIds` e e reordenada.
- **Parada removida nao entra em `changedStopIds`**: ela tem lista propria (`removedStops`, com a ordem antiga).
- **`ignoredPointIds` so aparece no roteiro migrado se ja existia no original**, para nao inventar campo.
- **`saveMigratedRoteiro` exige o registro ativo**: sem ele, devolve erro e nao grava copia nem conversao.
- **`restoreRoteiroBackup` mantem a copia**: restaurar e migrar de novo nao cria segunda copia nem perde a primeira.
- **ADR-011** registra a decisao de persistencia e foi vinculada a tarefa (`adrs`).

## O que nao foi feito, e por que
- **Nenhum consumidor chama a migracao:** a ativacao antes do HYDRATE, do Sumario e do autosave e da F2b
  (TASK-BG-054), junto com a exibicao do relatorio ao usuario.
- **Controle de revisao entre abas:** continua adiado, como no rascunho e na ADR-011.
- **Exportacao JSON v1 com `addressIdentityVersion`:** e da F2b (`routeExport.ts`).

## Testes de descoberta
- **Aborto transacional (defeito real achado pelo teste):** a primeira versao de `saveMigratedRoteiro` deixava a
  copia gravada quando a conversao falhava. Um `put` que lanca `DataCloneError` de forma sincrona **nao aborta** a
  transacao do IndexedDB: ela segue ativa e faz commit do que ja foi escrito. O teste "creates one immutable
  recovery copy and aborts conversion on write failure" reprovou essa versao; a correcao chama `tx.abort()` em
  qualquer falha e espera `tx.done`.
- **Faixa de exclusao do romaneio:** conferida antes de planejar com fake-indexeddb. A faixa antiga
  `[m, ""]..[m, "\uffff"]` nao alcanca a copia; `[m]..[m, [[]]]` alcanca ativo e copia sem vazar para `m10`. O teste de
  exclusao cobre `m1` x `m10`.
- **Vermelho registrado** pelo CLI antes da implementacao: 2 arquivos de teste falhando, 1605 testes existentes
  passando.

## Aprendizados
- No IndexedDB, erro sincrono de `put` (clone, chave invalida) nao aborta a transacao. Toda escrita em varias
  etapas que precisa ser atomica deve abortar explicitamente no `catch`.
- Chave composta com `keyPath` aceita parte em array; array ordena depois de string. Isso permite registros
  auxiliares no mesmo store sem upgrade, desde que listagens e faixas de exclusao sejam revistas.
- O HYDRATE descarta ID desconhecido sem aviso (`builder.ts:429`); a F2b precisa ligar o relatorio a tela antes
  dele.

## Roteiro Sugerido de Validacao Manual (Usuario)
Nada para testar no app nesta fatia: as funcoes sao novas e nenhuma tela as chama. O roteiro no aparelho nasce
na F2b (TASK-BG-054): abrir um roteiro salvo antes da BG-049 (ex.: romaneio 06-07-2026), conferir o aviso de
"roteiro atualizado" com as mudancas, conferir 547/580 juntos e 444/437 separados, reabrir pelo Sumario e
restaurar a copia anterior.

## Desfecho e Validacao Real
- **Comportamento observado:** os 4 testes nomeados passam (2 de migracao, 2 de persistencia), cobrindo os 4
  primeiros criterios. Nenhum arquivo de producao importa as funcoes novas fora delas mesmas: nucleo inativo,
  como planejado (criterio 5). A suite existente passou inteira sem mudanca de fixture (criterio 6).
- **Armadilha tecnica:** o aborto transacional do IndexedDB (ver Testes de descoberta), achado e corrigido dentro
  da tarefa.
- **Gates** (pelo CLI, com evidencia): tipos APROVADO, lint APROVADO, testes APROVADO (154 arquivos, 1609
  testes) e build APROVADO.
- **Validacao manual:** proposta como dispensada com motivo, porque nada visivel muda; obrigatoria na F2b.
- **Conclusao:** F2a entrega a migracao e a copia de recuperacao que a F2b ativa.
