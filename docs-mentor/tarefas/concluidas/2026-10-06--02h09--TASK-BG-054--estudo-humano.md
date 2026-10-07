# TASK-BG-054 · F2b da BG-049: ativar a identidade de endereco no roteiro do app (mapa, Sumario, exportacao JSON v1 e atendimento) com migracao antes de hidratar

## Plano tecnico (Portao 1)

**Pedido:** "autorizado a prosseguir" (06/10/26): planejar a F2b do epico BG-049. Desenho de origem: tabela de
ondas e matriz de testes de `docs-mentor/rascunhos/planejamentos/2026-10-05--bg-049-importacao-unica-e-enderecos-visiveis.md`;
contratos das fatias anteriores: `normalizeAddressImport` (F1), `migrateAddressRoute` e `saveMigratedRoteiro` (F2a,
ADR-011).

**O que muda para o usuario (modo Meu roteiro e Sumario):**
- Um ponto por endereco: no romaneio 06-07-2026, 56 -> 48 pontos. 547 e 580 viram um endereco cada; 444 e 437 ficam
  separados.
- Tempo de atendimento por endereco: residenciais do mesmo predio pagam um tempo base mais os adicionais; lojas
  separam por complemento; "547 lj L" passa a contar como comercial.
- Roteiro salvo antes da BG-049 e convertido ao abrir, com copia de recuperacao, e um aviso mostra o que mudou.
- Pacote sem localizacao deixa de sumir calado: aparece um aviso com a contagem.
- Original e laboratorio **nao mudam** nesta fatia (F4a e F3).

### 1 · Abertura comum: `openAddressRoute` (novo `src/services/addressRoute.ts`)

`openAddressRoute(manifestId, routeName, imported)`:
1. `getRoteiro`; sem roteiro -> `{ status: "none" }`.
2. `migrateAddressRoute(route, imported)`; `status: "current"` -> `{ status: "ready", route, report }` sem gravar.
3. `status: "migrated"` -> `saveMigratedRoteiro`; sucesso -> `{ status: "ready", route, report, migrated: true }`;
   falha -> `{ status: "error", reason }`, **sem roteiro**. O registro antigo fica intacto (a transacao da F2a aborta
   inteira).

Mapa e Sumario usam a mesma funcao: as duas telas nao podem divergir na conversao.

### 2 · Mapa (`src/pages/MapPage.tsx`)

- `imported = useMemo(() => normalizeAddressImport(rows), [rows])`; `points = imported.points` substitui
  `buildDeliveryPoints(rows)` no dominio Meu roteiro. O Original continua em `groupRowsByStop` (ADR-009).
- Hidratacao: o efeito atual chama `openAddressRoute` no lugar de `getRoteiro`. `ready` -> `HYDRATE` e
  `persistReady = true`; `none` -> `persistReady = true`; `error` -> nao hidrata, **`persistReady` fica falso** (sem
  autosave e sem `deleteRoteiro`) e mostra o erro.
- Aviso de roteiro atualizado: quando `migrated`, um aviso **persistente ate fechar** no modo Meu roteiro resume o
  relatorio (paradas ajustadas, removidas, enderecos repetidos, planejado e ignorado, referencias sem endereco).
- Aviso de pendencia: quando `imported.pending` tem pacotes, um aviso no modo Meu roteiro diz quantos pacotes nao tem
  localizacao e nao entram no roteiro. A barra continua medindo os enderecos localizados; o aviso impede ler 100% como
  "tudo coberto".

### 3 · Sumario (`src/pages/SummaryPage.tsx`)

- Mesmos pontos canonicos e mesma abertura antes de qualquer total. O resumo antigo nao chega: a F2a grava a conversao
  sem resumo, e o Sumario recalcula com o grafo como hoje.
- Na falha, a secao Meu roteiro mostra o erro em vez de totais.
- O mesmo aviso de pacotes sem localizacao.

### 4 · Atendimento (`src/utils/routing/estimates.ts`)

- `pointDeliverySeconds(point, config)`: se `point.id` e de endereco canonico (prefixo `addr` da F1), as unidades
  saem da regra da F1. A unidade e o endereco (residencial e indefinido = uma unidade; comercial separa por
  complemento), com complemento e tipo pelo parser comum (`parseAddress` + `resolveLocationTypeFromComplement`), via
  `addressDeliveryUnitKey`.
- Ponto legado (`pt_`, usado pelo laboratorio ate a F3) segue a regra atual, sem mudar nenhum resultado do laboratorio.
- O teste usa IDs reais de `normalizeAddressImport`: se o formato do ID da F1 mudar, o teste falha.

### 5 · Textos (`src/constants/uiLabels.ts`)

Aviso de roteiro atualizado (com o resumo do relatorio), falha de atualizacao e pacotes sem localizacao.

### Arquivos (10)

| Arquivo | Mudanca |
|---|---|
| `src/services/addressRoute.ts` | novo: `openAddressRoute` |
| `src/pages/MapPage.tsx` | pontos canonicos, hidratacao via abertura, avisos |
| `src/pages/SummaryPage.tsx` | pontos canonicos, abertura, aviso |
| `src/utils/routing/estimates.ts` | atendimento por endereco canonico |
| `src/constants/uiLabels.ts` | textos |
| `src/__tests__/services/addressRoute.test.ts` | novo |
| `src/__tests__/pages/MapPage.integration.test.tsx` | 2 testes |
| `src/__tests__/pages/SummaryPage.test.tsx` | 1 teste |
| `src/__tests__/utils/routing/estimates.test.ts` | 1 teste |
| `src/__tests__/utils/routing/builder.test.ts` | 1 teste |

O rascunho previa `src/services/routeExport.ts`: ele **nao precisa mudar**. O JSON v1 ja leva o `PlannedRoute`
inteiro (com `addressIdentityVersion`), e `importRoutePayload` reconstroi as linhas (de `rows` ou de
`packages/rawData`), que geram os mesmos IDs legados. A ida e volta e testada em `addressRoute.test.ts`.

### Criterios de aceite e testes

1. `addressRoute.test.ts > migrates and saves with a recovery copy before handing the route to the screen`
2. `addressRoute.test.ts > does not hand a route over when the migration cannot be saved`
3. `addressRoute.test.ts > round trips canonical v1 routes and migrates legacy aliases from rows or packages`
4. `MapPage.integration.test.tsx > hydrates canonical references only after validated migration and never saves an
   empty failure state`
5. `MapPage.integration.test.tsx > reports unlocated packages without claiming complete import coverage`
6. `SummaryPage.test.tsx > migrates before displaying totals and rejects legacy summaries`
7. `estimates.test.ts > uses canonical address units without merging coincident addresses` (444/437 = 390 s; ponto
   legado inalterado)
8. `builder.test.ts > keeps independent state for canonical addresses at the same coordinates`
9. Laboratorio e Original inalterados: suites verdes sem mudanca de fixture.
10. Validacao manual no aparelho (roteiro abaixo).

Testes escritos antes, com o vermelho registrado pelo CLI. Fixtures sinteticas.

### Duas decisoes para o Portao 1 (diferem do rascunho)

1. **Lista das linhas sem localizacao fica para a F4b.** O rascunho pedia que a F2b permitisse "abrir suas linhas na
   apresentacao existente". Nenhuma apresentacao atual lista linhas sem coordenada no Meu roteiro, e a F4b ja cria a
   lista compartilhada (`ImportDiagnostics`). Aqui: so a contagem, visivel, sem falso 100%.
2. **Atendimento novo so para ponto de endereco.** O laboratorio (`evaluateGrouped`) usa a mesma `pointDeliverySeconds`.
   Trocar a regra para todos ativaria o laboratorio antes da F3, contra o contrato de transicao do epico.

### Analise de impacto (Strict)

- **Alcance:** modo Meu roteiro inteiro (marcadores, sugestao de parada, progresso, estimativas, exportacao) passa a
  ver enderecos, porque tudo deriva de `points`. Sumario: totais, estado e tabela ordenada. Nao mudam: Original
  (`groupRowsByStop`), laboratorio (`scenarioImport`, `evaluateGrouped`), RoutesPage (le resumos salvos).
- **Reversibilidade:** revert do commit volta o app aos pontos por coordenada. Roteiros ja migrados ficam com IDs de
  endereco (o app antigo os descartaria no HYDRATE), mas a copia da F2a guarda o original: `restoreRoteiroBackup`
  devolve cada um.
- **Decisoes em aberto:** as duas acima.
- **Riscos nao mitigaveis:** divergencia temporaria app x laboratorio/Original ate F3/F4a; duas abas (ADR-011).

### Alternativas consideradas

Migrate-on-read e o padrao desta fatia. Feature flag nao se justifica (um usuario, sem rollout). Strangler fig por tela
ja e o desenho do epico (app na F2b, laboratorio na F3, Original na F4a).

**Proporcionalidade:** pediram ativar a identidade no roteiro do app; proponho 10 arquivos (1 modulo novo pequeno, 4 de
producao, 5 de teste), abaixo do limite de 12 do epico.

**Habilidades de execucao:** `test-design` (testes antes, integracao da MapPage), `ui-design` (avisos: estados e
acessibilidade).

**Avaliacao:** humano M, IA G. Dimensao dominante: acoplamento (MapPage concentra o modo Meu roteiro). Perfil: modelo
geral de maior capacidade, effort alto.

**§6 (o que se reporta sempre):** 1. Seguranca: nada novo (RA-001 segue). 2. Dado pessoal: os avisos mostram so
contagens, sem endereco em log. 3. Performance: `normalizeAddressImport` roda uma vez por troca de `rows` (useMemo),
como `buildDeliveryPoints` hoje. 4. Requisito contradito: a cor dos marcadores do Meu roteiro ainda usa o tipo pela 2a
virgula ("547 lj L" fica indefinido na cor, comercial no atendimento); registrar para F4a/F4b. 5. Gate que nao checa
nada: nenhum.

## Decisoes tomadas
- **As duas decisoes do Portao 1 foram aprovadas** (06/10/26): lista das linhas sem localizacao fica para a F4b
  (aqui so a contagem); regra nova de atendimento so para ponto de endereco.
- **Recusa de migrar contra romaneio vazio** (`openAddressRoute`): descoberta na execucao. O Sumario carrega as linhas
  depois de montar; migrar antes disso resolveria nada e gravaria um roteiro vazio por cima do real. Agora a abertura
  devolve erro sem gravar, e o Sumario so abre o roteiro com as linhas carregadas (`rowsReady`). No mapa, a
  `MapScreen` ja monta so depois do carregamento.
- **Avisos persistentes ate fechar** sobre o mapa, abaixo do toggle (`AddressNotice`, botao `ghost`/`icon` da
  biblioteca de UI, ADR-004): roteiro atualizado (com o resumo do relatorio) e pacotes sem localizacao. A falha de
  abertura usa `role="alert"` e nao fecha.
- **`MapPage.test.tsx` entrou no diff** (11o arquivo, fora da lista do plano): uma linha na simulacao do
  `routeStorage` (`saveMigratedRoteiro`), porque os testes antigos reabrem roteiros legados e agora passam pela
  migracao. Nenhum teste antigo mudou de expectativa.
- **Dois fixtures do `SummaryPage.test.tsx` marcados como ja migrados** (`addressIdentityVersion: 1`): eram
  roteiros com uma parada sem nenhum endereco, usados so para testar distancias pelo grafo. A migracao remove
  parada vazia (como o HYDRATE do mapa ja removia); antes, o Sumario mostrava totais de uma parada que o mapa nunca
  exibia.

## O que nao foi feito, e por que
- **Lista das linhas sem localizacao:** F4b (decisao do Portao 1).
- **Cor dos marcadores do Meu roteiro pelo tipo do parser:** continua pela coluna/2a virgula; registrado para
  F4a/F4b.
- **`routeExport.ts`:** nao precisou mudar; a ida e volta do JSON v1 esta coberta em `addressRoute.test.ts`.
- **Laboratorio e Original:** intocados (F3/F4a); `scenarioImport.ts` segue em `buildDeliveryPoints`.

## Testes de descoberta
- **Romaneio ainda vazio:** caso acrescentado ao teste "does not hand a route over when the migration cannot be
  saved" (import vazio -> erro, `saveMigratedRoteiro` nao chamado, registro antigo intacto).
- **Parada sem enderecos:** os dois testes de grafo do Sumario reprovaram porque a migracao removeu a parada
  vazia; ajuste de fixture explicado em Decisoes.
- **Marca de identidade perdida ao salvar e exportar (achado no aparelho, 06/10/26):** depois de exportar e importar
  o roteiro, o aviso "Roteiro atualizado para enderecos · Nenhuma parada mudou" apareceu de novo. Causa:
  `toPlannedRoute` monta o roteiro a partir do estado do builder, que nao guarda `addressIdentityVersion`; o
  autosave e a exportacao gravavam o roteiro sem a marca, e a abertura seguinte migrava de novo (renomeacao 1:1, sem
  efeito nos enderecos, mas com aviso). Correcao: `canonicalPlannedRoute` na MapPage carimba a versao em todo
  salvamento e exportacao. O teste de integracao passou a exigir a marca em cada `saveRoteiro` e a reabrir o que o
  editor salvou sem migrar nem avisar; ele reprovou antes da correcao.
- **Builder:** o teste de enderecos coincidentes passou de primeira (caracterizacao): o builder ja trabalha por ID.
- Vermelho registrado pelo CLI antes da implementacao: 4 arquivos de teste falhando, 1610 testes passando.

## Aprendizados
- Tela que carrega linhas de forma assincrona nao pode migrar no mount: a conversao depende das linhas, e uma
  conversao contra lista vazia e destrutiva. A protecao fica em dois lugares (tela espera as linhas; a abertura
  recusa import vazio).
- Testes que simulam o `routeStorage` com `vi.mock` de fabrica precisam de toda exportacao usada pelo caminho real;
  uma funcao nova no caminho de abertura obriga a atualizar cada simulacao.

## Roteiro Sugerido de Validacao Manual (Usuario)
**Obrigatorio antes do Portao 2** (UI, persistencia e calculo). No aparelho, com o romaneio 06-07-2026:

1. **Roteiro salvo antes da BG-049:** abrir a rota no mapa, modo Meu roteiro. Esperado: aviso "Roteiro atualizado"
   com o resumo das mudancas; paradas e ancoras manuais no lugar; nenhuma parada vazia.
2. **Contagem:** 48 pontos em vez de 56. 547 (3 jeitos de escrever) e 580 aparecem como 1 endereco cada; 444 e 437
   continuam 2 enderecos.
3. **Atendimento:** abrir uma parada com o 580 ou o 414 e conferir o tempo. Residenciais do mesmo predio = um tempo
   base + adicionais; lojas diferentes = um tempo base cada.
4. **Reabrir pelo Sumario:** totais coerentes com o mapa, sem numero antigo; recarregar a pagina e conferir que o aviso
   de atualizacao nao volta (a migracao ja foi gravada).
5. **Editar e salvar:** mover uma ancora, ignorar e restaurar um endereco, sair e voltar. Tudo persiste.
6. **Exportar o roteiro (JSON)** e importar de novo pela Home: reabre igual.
7. **Pacotes sem localizacao:** se o romaneio nao tiver nenhum, pular (nao ha no 06-07-2026); se houver, conferir o
   aviso com a contagem.
8. **Original e laboratorio:** conferir que continuam como antes (32 paradas no Original).

Pontos de atencao: aviso que nao aparece ou nao fecha; parada que some; tempo muito diferente do esperado; Sumario
com numero de antes.

## Desfecho e Validacao Real
- **Gates** (pelo CLI, com evidencia): tipos APROVADO, lint APROVADO, testes APROVADO (155 arquivos, 1617 testes) e
  build APROVADO. Os 8 testes nomeados passam.
- **Validacao manual (parcial, 06/10/26, servidor de desenvolvimento do worktree):** 48 enderecos e 83 pacotes; Original
  igual; 547 como um endereco com 3 pacotes; roteiro antigo (montado no codigo da `main`) migrado com o aviso "5
  paradas ajustadas · 3 enderecos repetidos mantidos na 1a parada" e 100% atribuido; ancora movida preservada na
  exportacao e importacao. O aviso reaparecendo depois de importar revelou o defeito da marca (corrigido acima).
- **Validacao manual concluida (06/10/26, "validado" pelo mantenedor):** Sumario com 48 enderecos, 23 paradas, 83
  pacotes e 35 comerciais; entregas ~2 h 13 min e total ~2 h 56 min (antes: 56 enderecos, entregas ~2 h 15 min, total
  ~3 h 05 min). Os totais caem porque ha menos enderecos; a comparacao final de totais fica para o laboratorio (F3).
  JSON exportado antes da correcao da marca ainda mostra o aviso de atualizacao ao ser importado: aceito pelo
  mantenedor ("jsons antigos nao vao afetar o produto"), sem correcao.
- **Conclusao:** roteiro do app na identidade de endereco, com migracao antes da hidratacao e do Sumario, atendimento
  por endereco e avisos. Paridade com laboratorio e Original so depois de F3/F4a.
- **Armadilha de ambiente:** com `--host`, o celular acessa por HTTP num IP, sem contexto seguro: `crypto.subtle` nao
  existe e a importacao do romaneio falha (`utils/hash.ts`). Saidas: `localhost`, o flag do Chrome
  `unsafely-treat-insecure-origin-as-secure`, encaminhamento de porta por USB ou HTTPS. Para testar a migracao, o roteiro antigo precisa existir no mesmo
  endereco: montado com o servidor da `main`, depois reaberto com o do worktree.
