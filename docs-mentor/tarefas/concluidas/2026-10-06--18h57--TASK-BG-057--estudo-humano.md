# TASK-BG-057 · F4b da BG-049: lista compartilhada de pendencias de localizacao e conferencia final das contagens nos tres modos

## Plano tecnico (Portao 1)

**Pedido:** opcao 1 (06/10/26), versao minima da F4b, a ultima fatia do epico BG-049. O primeiro plano (lista
detalhada com quatro estados, 10 arquivos, IA G) foi recusado por proporcionalidade: nos **32 romaneios do repositorio
(2361 linhas) nenhuma linha estava sem coordenada, com coordenada invalida ou fora da area atendida** (conferido em
06/10/26). O objetivo do epico, "nenhuma ocorrencia perdida calada", pede so que a contagem apareca nos tres modos.

**Onde o aviso ja existe (F2b):** Meu roteiro (aviso persistente) e Sumario (linha com a contagem).
**Onde falta:** Original (o aviso esta preso a `mode === "roteiro"`) e laboratorio (a contagem so vai para o console,
`ScenarioEditor.tsx:70`).

### O que muda

1. **`src/pages/MapPage.tsx`:** o aviso de pacotes sem localizacao sai da condicao do modo e aparece no Original e no
   Meu roteiro. Os avisos da migracao (roteiro atualizado, falha de abertura) continuam so no Meu roteiro, que e onde o
   roteiro existe.
2. **`__utilidades-back-office__/routing-lab/core/types.ts`:** `Scenario.unlocatedPackageCount?` (opcional; cenarios antigos ficam como estao).
3. **`__utilidades-back-office__/routing-lab/browser/scenarioImport.ts`:** `scenarioFromImport` grava a contagem no cenario (ja calcula para a descricao).
4. **`__utilidades-back-office__/routing-lab/browser/components/ScenarioEditor.tsx`:** mostra o aviso quando a contagem e maior que zero, com o mesmo texto do
   app (`UI_LABELS.ADDRESS_IDENTITY.UNLOCATED_PACKAGES`).

### Arquivos (6)

| Arquivo | Mudanca |
|---|---|
| `src/pages/MapPage.tsx` | aviso nos dois modos |
| `__utilidades-back-office__/routing-lab/core/types.ts` | `unlocatedPackageCount` |
| `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts` | cenario guarda a contagem |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioEditor.tsx` | aviso no editor |
| `src/__tests__/pages/MapPage.integration.test.tsx` | 1 teste |
| `__utilidades-back-office__/routing-lab/browser/components/ScenarioEditor.test.tsx` | 1 teste |

### Criterios de aceite e testes

1. `MapPage.integration.test.tsx > warns about unlocated packages in the Original mode too`
2. `ScenarioEditor.test.tsx > warns about unlocated packages with the same count as the app`
3. Romaneio sem pendencia: nenhum aviso (testes existentes e asercao de ausencia no teste do laboratorio).

### Fica para a reserva

A lista detalhada das linhas (endereco, rastreio e motivo, com os quatro estados), registrada como tarefa propria para
quando o caso aparecer.

### Fechamento do epico

Depois da F4b: fechar a coordenadora **BG-049** (ato separado, com o seu Portao 2) e resolver o **RA-001** (`npm audit
fix` do `source-map-js`, tarefa Light), que tinha a BG-057 como saida.

**Proporcionalidade:** 6 arquivos (4 de producao, 2 de teste), reaproveitando o aviso e o texto da F2b.

**Habilidades de execucao:** `test-design`.

**Avaliacao:** humano P, IA P. Dimensao dominante: nenhuma alta; mudanca localizada sobre contratos ja existentes.

**§6 (o que se reporta sempre):** nada encontrado nas cinco categorias; o aviso mostra so contagem.

### Ampliacao aprovada durante a execucao (06/10/26)

Ao preparar a validacao, apareceu que **`buildSingleRoute` (`src/utils/excelProcessor.ts`) descartava as linhas sem
coordenada plotavel na importacao de rota unica**, antes de qualquer tela, com log so em modo de desenvolvimento. O
modo de varias rotas nunca descartou. Com planilha real de rota unica, o aviso da F2b e o desta fatia nunca
apareceriam; os testes passavam porque entregam as linhas direto, sem passar pela importacao (§6, item 4: requisito
contradito pelo codigo). O mantenedor aprovou:

1. **Importacao:** rota unica conserva as linhas sem coordenada (o mapa so nao as desenha); planilha sem nenhuma linha
   plotavel continua sem rota.
2. **Fim do Sumario:** a lista de cada pacote sem localizacao com **Ordem e Parada da planilha** e o motivo, para achar
   a linha na tabela (pedido do mantenedor). A linha so com a contagem, no topo (F2b), sai.

Arquivos a mais: `src/utils/excelProcessor.ts`, `src/__tests__/utils/excelProcessor.test.ts`, `src/pages/SummaryPage.tsx`,
`src/constants/uiLabels.ts`, `src/__tests__/pages/SummaryPage.test.tsx`. Total: 11.

## Decisoes tomadas
- **Versao minima** (opcao 1): aviso nos tres modos; a lista detalhada no mapa foi para a reserva (TASK-BG-059).
- **Ampliacao aprovada** (acima): conservar as linhas na importacao de rota unica e listar no fim do Sumario com Ordem e
  Parada.
- **No mapa, so o aviso do pacote sem localizacao vale para os dois modos**; os da migracao continuam so no Meu roteiro.
- **No laboratorio, a contagem viaja com o cenario** (`Scenario.unlocatedPackageCount`), com o mesmo texto do app.
- **Lista do Sumario na ordem da planilha** (Sequence numerica); linha sem Ordem ou Parada mostra "-".

## O que nao foi feito, e por que
- **Lista detalhada no mapa e no laboratorio:** TASK-BG-059, para quando o caso aparecer (nunca ocorreu nos 32
  romaneios conhecidos).
- **Linhas com rota invalida no modo de varias rotas:** continuam descartadas, porque nao pertencem a nenhuma rota; o
  Sumario e por rota.

## Testes de descoberta
- **O descarte na importacao** (ver ampliacao) so apareceu ao preparar a copia de teste: o teste que existia
  ("drops rows without a plottable coordinate in single-route mode") prendia exatamente o comportamento errado e foi
  reescrito para prender a conservacao.
- **Linha sem coordenada num predio com outras linhas localizadas nao vira pendencia** (regra da F1): o pacote vai para o
  pino do predio. A copia de teste apaga a coordenada de enderecos com um pacote so.
- Vermelho registrado pelo CLI duas vezes: antes da versao minima (2 testes) e antes da ampliacao (2 testes).

## Aprendizados
- Teste de tela que entrega as linhas direto, sem passar pela importacao, nao prova o caminho real: a conferencia com
  o arquivo de verdade (a copia gerada) e que revelou o descarte. Vale um teste por fluxo de entrada, nao so por tela.

## Roteiro Sugerido de Validacao Manual (Usuario)
**Obrigatorio antes do Portao 2.** O 06-07-2026 nao tem linha sem coordenada; uso uma copia dele com 2 linhas sem
coordenada, gerada no scratchpad (fora do repositorio, porque tem dado pessoal). As 2 linhas sao de enderecos com um
pacote so: linha sem coordenada num predio com outras linhas localizadas nao e pendencia, o pacote vai para o pino do
predio (regra da F1, toda ocorrencia e conservada):

1. **App, Original:** importar a copia; aparece o aviso "2 pacotes sem localizacao: nao entram no roteiro".
1b. **Sumario da rota:** no fim, a lista com as 2 linhas (Ordem, Parada e "sem coordenada"); achar as duas na tabela
    pela Ordem.
2. **App, Meu roteiro:** o mesmo aviso; enderecos e pacotes contam so os localizados (81 pacotes).
3. **Laboratorio:** importar a mesma copia; o editor de cenario mostra o mesmo aviso; pacotes batem com o app.
4. **Romaneio original (sem pendencia):** nenhum aviso em lugar nenhum.

## Desfecho e Validacao Real
- **Gates** (pelo CLI, com evidencia): tipos, lint, testes (1630) e build APROVADOS; `test:lab` com 560 testes.
- **Validacao manual concluida (06/10/26, "validado" pelo mantenedor)** com a copia `06-07-2026-teste-sem-coordenada.xlsx`
  (scratchpad, fora do repositorio; 2 enderecos de um pacote sem coordenada):
  - fim do Sumario: "2 pacotes sem localizacao: nao entram no roteiro", com "Ordem 1 · Parada 1 — sem coordenada" (Clube
    dos Caicaras, S/n) e "Ordem - · Parada - — sem coordenada" (a linha do 525, que ja nao tem Ordem nem Parada na
    planilha; e o marcador "-" do Original);
  - tabela original com as duas linhas e "Sem dados" na coordenada;
  - laboratorio: 46 entregas, 81 pacotes e o mesmo aviso.
- **Observacao fora do escopo (§6, item 4):** o card "Pacotes" do Info Original mostra o **ultimo Sequence** da planilha
  (`getTotalPacks`, `src/utils/formatters.ts:274`), nao a contagem de linhas: 85 no 06-07-2026, que tem 83 linhas
  (Sequence com buracos). Comportamento anterior a esta fatia; o Meu roteiro e o laboratorio contam 83.
- **Conclusao:** nenhum pacote sem localizacao some calado: a importacao conserva a linha, o aviso aparece no Original,
  no Meu roteiro e no laboratorio, e o Sumario diz qual linha e por que.
