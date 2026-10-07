# TASK-BG-056 · F4a da BG-049: Original conserva as paradas da planilha, endereco expandido no pino da ocorrencia com aviso de divergencia e escopos de pacotes por parada e por endereco

## Plano tecnico (Portao 1)

**Pedido:** "sim" (06/10/26): F4a do epico BG-049. Decisao de origem (mantenedor, 05/10/26, no rascunho
`docs-mentor/rascunhos/planejamentos/2026-10-05--bg-049-importacao-unica-e-enderecos-visiveis.md`, secao "Original e igualdade entre
os modos"): o Original conserva as paradas da planilha; ao expandir, o endereco aparece no **pino da propria
ocorrencia**, com aviso de divergencia (texto e distancia) quando difere do pino canonico do roteiro e do laboratorio.

**O que muda no Original** (roteiro e laboratorio nao mudam):
- Visto de longe, **nada**: mesmas paradas, numeros, ordem e marcadores quadrados.
- Dentro da parada, enderecos pela identidade canonica: o 547 (3 jeitos de escrever) vira **1 endereco** na parada
  11, o 580 vira 1 na parada 25, e o selo "N enderecos" dessas paradas diminui.
- Ao expandir a parada 11, o 550 fica no pino dela, com o aviso de que esta a 95 m do pino usado no roteiro, e o painel
  mostra "2 pacotes nesta parada / 8 no endereco".

### 1 · Agrupamento (`src/utils/markers/stopGrouping.ts`)

- `groupRowsByStop(rows)` passa a chamar `normalizeAddressImport(rows)` uma vez e liga cada linha ao endereco canonico
  dela. Dentro de cada parada, a chave do endereco e o `address.id` da F1, no lugar de `addressKeyFor` (duas primeiras
  partes do texto).
- `AddressGroup` ganha: `addressId`, `addressPackageCount` (pacotes do endereco no romaneio inteiro), `canonicalPin` e
  `pinDivergenceMeters`.
- **Pino do endereco na parada:** a regra da F1 aplicada so as linhas dele naquela parada (mais pacotes, depois
  comercial, residencial e menor indice). Hoje e a coordenada da primeira linha.
- Paradas, representativo (menor Sequence), linhas sem parada (marcador proprio) e linhas sem coordenada (fora do mapa)
  ficam como estao.
- `addressKeyFor` sai: o laboratorio deixou de usa-lo na F3 e o Original passa a usar a identidade da F1.

### 2 · Regra de pino reaproveitada (`src/utils/addressImport.ts`)

`pinOf(occurrences)` exportado: a mesma regra que escolhe o pino canonico, aplicavel a um subconjunto. Evita copiar a
regra no Original.

### 3 · Marcador e painel

- `src/utils/markers/markerModels.ts`: o marcador de endereco expandido usa o pino da ocorrencia e, quando
  `pinDivergenceMeters > 1`, ganha `tooltipHtml` com o aviso ("Localizacao difere da usada no roteiro e no
  laboratorio: 95 m").
- `src/utils/markers/panelModels.ts`: `StopItemData` ganha `packageScope` (`{ inStop, inAddress }`, so quando diferem) e
  `pinDivergenceMeters`.
- `src/components/map/panel/StopItem.tsx`: mostra o escopo e o aviso em texto, sob a linha do endereco.
- `src/constants/uiLabels.ts`: os textos.
- `src/components/RouteMap.tsx` **nao muda**: ja liga o `tooltipHtml` de qualquer modelo (`RouteMap.tsx:460`). Ganha so
  o teste.

### Arquivos (11)

| Arquivo | Mudanca |
|---|---|
| `src/utils/addressImport.ts` | exporta `pinOf` |
| `src/utils/markers/stopGrouping.ts` | endereco canonico dentro da parada, pino da ocorrencia, escopo e divergencia |
| `src/utils/markers/markerModels.ts` | tooltip de divergencia |
| `src/utils/markers/panelModels.ts` | escopo e divergencia no item |
| `src/components/map/panel/StopItem.tsx` | escopo e aviso no item |
| `src/constants/uiLabels.ts` | textos |
| `src/__tests__/utils/markers/stopGrouping.test.ts` | 1 teste |
| `src/__tests__/utils/markers/markerModels.test.ts` | 1 teste |
| `src/__tests__/utils/markers/panelModels.test.ts` | 1 teste |
| `src/__tests__/components/RouteMap.test.tsx` | 1 teste |
| `src/__tests__/components/map/panel/StopItemList.test.tsx` | 1 teste |

### Criterios de aceite e testes

1. `stopGrouping.test.ts > preserves original stops and separates occurrence packages from address totals`
2. `panelModels.test.ts > labels occurrence and canonical address package scopes explicitly`
3. `markerModels.test.ts > projects expanded occurrence at its own source pin and flags divergence from the canonical pin`
4. `RouteMap.test.tsx > shows the occurrence pin with a divergence warning without merging original stop markers`
5. `StopItemList.test.tsx > shows package scope and pin divergence as text`
6. Roteiro e laboratorio inalterados (gate testes e `test:lab`).
7. Validacao manual (roteiro abaixo).

### Tres escolhas para o Portao 1

1. **Pino do endereco dentro da parada pela regra da F1**, aplicada as linhas dele naquela parada. O 547 tem 3 linhas em
   3 pinos na parada 11; sem regra, valeria a primeira linha.
2. **Aviso acima de 1 m**: abaixo disso e diferenca de arredondamento de coordenada, nao de localizacao.
3. **Tipo e cor dos pacotes seguem pela classificacao antiga** (2a virgula/coluna), a mesma limitacao ja aceita no app e
   no laboratorio, registrada no rascunho do multirao de UI.

### Analise de impacto (Strict)

- **Alcance:** so o modo Original (`groupRowsByStop` tem dois consumidores: `RouteMap` e a `MapPage`, ambos do
  Original). ADR-008 (marcadores do Original) e ADR-009 (modelos separados por modo) mantidas: o Original continua com
  `StopGroup` proprio, so troca a chave de endereco interna.
- **Reversibilidade:** revert do commit; nada persistido.
- **Decisoes em aberto:** as tres acima.
- **Riscos nao mitigaveis:** nenhum novo.

**Proporcionalidade:** pediram a F4a; proponho 11 arquivos (6 de producao, 5 de teste), abaixo do limite de 12.

**Habilidades de execucao:** `test-design` (testes antes), `ui-design` (aviso acessivel, nao so cor).

**Avaliacao:** humano M, IA G. Dimensao dominante: acoplamento (agrupamento do Original usado por mapa e painel).
Perfil: modelo geral de maior capacidade, effort alto.

**§6 (o que se reporta sempre):** 1. Seguranca: nada. 2. Dado pessoal: o aviso mostra distancia, sem endereco extra.
3. Performance: `normalizeAddressImport` uma vez por `rows` (useMemo dos consumidores). 4. Requisito contradito: tipo
pela classificacao antiga (limitacao aceita). 5. Gate que nao checa nada: nenhum.

## Decisoes tomadas
- **As tres escolhas do Portao 1 foram aprovadas** (06/10/26): pino do endereco na parada pela regra da F1 sobre as
  linhas dele naquela parada (`pinOf`); aviso acima de 1 m (`PIN_DIVERGENCE_MIN_METERS`); tipo e cor pela
  classificacao antiga.
- **`PIN_DIVERGENCE_MIN_METERS` mora no `stopGrouping.ts`**, nao no `panelModels.ts`: `markerModels` e `panelModels` ja se
  importam (`panelModels` usa helpers do `markerModels`), e por ali o limite criaria um import circular.
- **Escopo so aparece quando a parada nao tem todos os pacotes do endereco** (`packageScope` nulo quando sao iguais), e
  a divergencia so acima do limite (`pinDivergenceMeters` nulo abaixo): o item comum do Original nao ganha ruido.
- **Linha sem Stop** continua com marcador proprio; ela tambem ganha o endereco canonico, o escopo e a divergencia.
- **`addressKeyFor` saiu** junto com o `normalizeAddress` e o `BUILDING_PARTS`, que so ele usava.

## O que nao foi feito, e por que
- **Tipo e cor pelo parser:** limitacao aceita (escolha 3), no rascunho do multirao de UI.
- **`src/components/RouteMap.tsx`:** nao mudou, como o plano previa; ja liga o `tooltipHtml` de qualquer modelo.

## Testes de descoberta
- **Import circular evitado:** a primeira versao poe o limite em `panelModels` e o `markerModels` passou a importa-lo; os
  dois ja se importavam. Constante movida para o `stopGrouping`.
- **Simulacao do `inferLocationType` no `RouteMap.test.tsx`:** o `groupRowsByStop` agora passa pelo nucleo da F1, que
  usa `resolveLocationTypeFromComplement`; a simulacao ganhou essa funcao (sem mudar o que o teste confere).
- **Vermelho registrado** pelo CLI: 5 arquivos e 5 testes novos falhando, 1622 passando.

## Aprendizados
- O Original e o terceiro consumidor do nucleo da F1 (depois de roteiro e laboratorio); `pinOf` evitou a terceira copia
  da regra de pino.

## Roteiro Sugerido de Validacao Manual (Usuario)
**Obrigatorio antes do Portao 2.** No app, modo Original, romaneio 06-07-2026:

1. **De longe nada muda:** as mesmas 32 paradas, numeros, ordem e marcadores.
2. **Parada 11 expandida:** o 547 aparece como 1 endereco (antes 3); o selo de enderecos da parada diminui.
3. **550 na parada 11:** o endereco no pino da parada 11, com o aviso de que a localizacao difere da usada no roteiro
   (95 m); o painel mostra "2 pacotes nesta parada / 8 no endereco".
4. **550 na parada 10:** sem aviso (e o pino canonico), com "6 pacotes nesta parada / 8 no endereco".
5. **Parada 25:** o 580 como 1 endereco.
6. **Meu roteiro e laboratorio:** iguais a validacao da F2b/F3.

## Desfecho e Validacao Real
- **Gates** (pelo CLI, com evidencia): tipos, lint, testes (155 arquivos, 1627 testes) e build APROVADOS; `test:lab` com 68
  arquivos e 559 testes, sem mudanca.
- **Validacao manual concluida (06/10/26, "validado" pelo mantenedor, modo Original, romaneio 06-07-2026):**
  - paradas da planilha preservadas (10 e 11 separadas, mesmos numeros e ordem);
  - parada 10: o 550 com "6 pacotes nesta parada / 8 no endereco", sem aviso (e o pino do roteiro);
  - parada 11: 4 enderecos; o 550 no pino da propria parada, com "Localizacao difere da usada no roteiro e no
    laboratorio: 95 m" no tooltip e em ambar no painel, e "2 pacotes nesta parada / 8 no endereco"; o 547 como 1
    endereco com 3 pacotes;
  - parada 25: o 580 como 1 endereco de 8 pacotes, inclusive a grafia "Visconde de piraja, 580" sem "Rua";
  - Meu roteiro igual a F2b.
- **Conclusao:** o Original projeta a identidade canonica dentro das paradas da planilha, com pino da ocorrencia,
  aviso de divergencia e escopo de pacotes, como decidido em 05/10/26.
