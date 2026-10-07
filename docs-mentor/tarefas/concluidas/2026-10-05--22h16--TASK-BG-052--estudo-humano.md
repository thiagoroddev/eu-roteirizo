# TASK-BG-052 · F1 da BG-049: nucleo puro e inativo de identidade de endereco (rua normalizada e numero), pino pelos pacotes do proprio endereco, conservacao de ocorrencias e atendimento por unidade do endereco, so com testes

## Plano tecnico (Portao 1)

Fatia F1 do epico `TASK-BG-049`. Plano do epico, ondas F1-F4b e decisoes em
`docs-mentor/rascunhos/planejamentos/2026-10-05--bg-049-importacao-unica-e-enderecos-visiveis.md`.

### Objetivo

Criar o nucleo puro e **inativo** que reconhece o endereco (logradouro normalizado e numero, no escopo do
romaneio), escolhe o pino pelos pacotes do proprio endereco, conserva todas as ocorrencias e calcula o
atendimento por unidade do endereco. Nenhum consumidor atual passa a usa-lo nesta fatia.

### O que muda, arquivo por arquivo

| Arquivo | Mudanca |
|---|---|
| Novo `src/utils/addressImport.ts` | Tipos do resultado; parser de logradouro, numero e complemento; fallback conservador; agrupamento de ocorrencias por endereco; escolha do pino; conservacao e diagnosticos; aliases dos IDs legados |
| Novo `src/utils/addressDelivery.ts` | Chave de unidade com o endereco e o complemento comercial; segundos de atendimento por unidade. Sem DOM, storage, fetch ou modulos de marcadores |
| `src/utils/inferLocationType.ts` | Extrair `inferLocationTypeFromComplement(complement)` e `resolveLocationTypeFromComplement(row, complement)`; `inferLocationType` e `resolveLocationType` delegam e devolvem exatamente o mesmo resultado |
| Novo `src/__tests__/utils/addressImport.test.ts` | Fixtures sinteticas das variantes, tipo pelo complemento, pinos, conservacao, fallbacks e aliases multivalorados |
| Novo `src/__tests__/utils/addressDelivery.test.ts` | Fixtures residenciais, comerciais, mistas e coincidentes, com unidades e segundos calculados a mao |

### Contrato

`normalizeAddressImport(rows, legacyPoints?)` devolve:
- `addresses`: cada endereco com ID canonico, logradouro e numero normalizados, texto original, complemento(s),
  todas as ocorrencias (pacote, indice de origem, tipo resolvido), pino escolhido, candidatos perdedores com
  distancia e grau de identidade (confirmada, nao confirmada, nao identificada);
- `points`: `DeliveryPoint[]` so dos enderecos localizados, um por endereco, no pino escolhido;
- `pending`: ocorrencias sem localizacao, com motivo (sem coordenada, coordenada invalida, fora da area);
- `aliases`: `oldPointId -> addressIds[]` (um ID legado `pt_<coordenada>` pode conter varios enderecos);
- `diagnostics`: avisos (ex.: mesmo numero em ruas diferentes a menos de 5 m; coordenadas de origem coincidentes
  entre enderecos diferentes), sem `rawData` nem texto pessoal no console.

ID canonico deterministico e legivel, derivado da identidade e nunca do pino vencedor:
`addr:<logradouro normalizado>|<numero normalizado>`; sem numero, `addr?:<texto normalizado>@<coordenada>`;
sem texto aproveitavel, `addr!:<indice de origem>`. O texto original e as coordenadas de cada linha nao sao alterados.

`addressDeliveryUnitKey(addressId, type, complement)` e `addressDeliverySeconds(units, config)`:
residencial e indefinido = uma unidade por endereco; comercial = uma unidade por endereco e complemento
normalizado (vazio e uma unidade comercial sem complemento); por unidade, `deliveryBaseSeconds` + `(N-1) x
deliveryPerPackageSeconds`, com o `RoutingConfig` existente.

### Regras de identidade

- Escopo: o romaneio/rota importado; nunca fundir com outros romaneios.
- Logradouro e numero reconhecidos definem o predio. Normalizar acentos, caixa, espacos e prefixo de via
  **so no inicio** (diferente de `normalizeStreetName`, que remove "rua/av" em qualquer posicao).
- Nao usar `isSameStreetName`: aceita nome vazio e inclusao parcial. Nao remover palavras do meio do nome.
- Numero depois do logradouro, com ou sem virgula. Numero que faz parte do nome da rua nao e numero do predio
  ("Rua 7 de Setembro, 100" tem numero 100).
- Numero repetido e estrutural, sem consumir sala/loja: "547, 547, sala 702" = 547 + "sala 702".
- Sufixo faz parte do numero: "611a" = "611A"; "611" e outro numero.
- Complemento extraido pelo mesmo parser da identidade, do tipo e do atendimento: "547 lj L, Lj L" tem
  complemento "lj L", sem repetir o segmento. Sem aproximacao semantica: "Sala 224" e "Sala 224 - centro
  ortopedico" sao unidades diferentes; a comparacao ignora so caixa e espacos.
- Sem numero ("S/n"): identidade nao confirmada por logradouro/texto e coordenada; textos diferentes no mesmo
  local nao se fundem.
- Sem texto aproveitavel: endereco nao identificado, um por ocorrencia.
- Mesmo numero em ruas diferentes a menos de 5 m: enderecos separados, com aviso. A antiga "correcao de
  digitacao" por proximidade nao existe.
- Numero antes da rua, km ou gramatica ambigua: nao inventar; fallback informado.

### Tipo do pacote

Hoje `inferLocationType` so considera complemento o que vem depois da 2a virgula; em "547 lj L, Lj L" o
complemento sai vazio e o tipo fica indefinido. A F1 extrai a parte que classifica um complemento
(`inferLocationTypeFromComplement`) e a parte que aplica o fallback da coluna `Location Type`
(`resolveLocationTypeFromComplement`), e o nucleo as chama com o complemento do parser. As funcoes atuais
passam a delegar com o recorte de sempre, entao nada muda para os consumidores atuais.

### Escolha do pino

1. Candidatos = coordenadas numericas validas das ocorrencias do endereco, sem arredondamento como identidade.
2. Contar so os pacotes daquele endereco em cada candidato.
3. Ordenar por quantidade de pacotes, presenca de comercial, presenca de residencial e menor indice original.
4. Tipo por pacote, resolvido pelo complemento do parser; o tipo dominante nao reclassifica os outros pacotes.
5. Escolher um candidato existente (nunca media); conservar os demais com distancia ao vencedor.
6. Sem candidato valido: endereco fica em `pending` com todos os pacotes. Fora da area suportada
   (`isWithinRioBounds`) tem motivo diferente de coordenada invalida.

### Reuso

`RowData`, `COLUMN_NAMES`, `DeliveryPoint`, `DeliveryPackage`, `RoutingConfig`, `parseCoordinate`,
`isWithinRioBounds`, `normalizeComplement` e as regras de `inferLocationType`. Nao modificar `isSameStreetName`,
o comparador viario, `buildDeliveryPoints`, `addressKeyFor`, `deliveryUnitKey` nem `scenarioImport.ts` nesta
fatia: trocar `buildDeliveryPoints` ativaria o laboratorio antes da F3.

### Alternativas e estado da arte

| Pratica | Pegaria o caso? | Decisao |
|---|---|---|
| libpostal (MIT, C) | So o parsing; nao decide pino, conservacao nem atendimento; nao roda no PWA offline (~2 GB) | Descartada |
| Splink / dedupe (MIT, Python) | Nao: similaridade nao prova identidade; nao deterministico | Descartada |
| Validacao/geocodificacao externa (Google, Nominatim) | Nao: inventaria localizacao e envia dados para fora | Descartada |
| Regras proprias sobre `RowData` com reuso do existente | Sim: formato SPX conhecido; testavel caso a caso | **Recomendada** |

Custo de oportunidade: libpostal pouparia 2 a 3 dias do parser, mas exigiria servidor ou WASM pesado num PWA
offline, e ainda restaria todo o resto da F1.

### Discordancia

- O que faria diferente: incluir a extracao do classificador de tipo, que o rascunho deixava fora da F1.
- O que preocupa: o nucleo nasce inativo, entao erro de contrato so aparece na F2b. Mitigacao: fixtures
  sinteticas que imitam o formato real do romaneio 06-07-2026.
- Pronto para 80%: nenhum que rode offline no navegador.

### Decisoes aplicaveis

ADR-001 (codigo e comentarios em ingles; textos de UI via `UI_LABELS`); ADR-008 (Original por parada);
ADR-009 (modelos de dominio separados: `StopGroup` e `RouteStop` continuam distintos). A troca de identidade e
a migracao precisam de ADR propria antes da ativacao (F2b); a F1 nao a ativa.

### Criterios de aceite e testes

| Criterio | Teste |
|---|---|
| Variantes 547/580, numero repetido, sufixo 611a, numero no nome da rua | `addressImport.test.ts` > `normalizes building variants without consuming street numbers or unit numbers` |
| Ruas distintas, nome vazio, possivel typo separados | `addressImport.test.ts` > `keeps distinct and unidentified addresses separate without fuzzy matching` |
| Complemento unico com e sem virgula | `addressImport.test.ts` > `extracts a single complement with and without commas` |
| Tipo pelo complemento do parser, com fallback da coluna | `addressImport.test.ts` > `classifies each package from the parsed complement when there is no second comma` |
| Pino pelos pacotes do proprio endereco e desempates | `addressImport.test.ts` > `chooses the pin using only its address packages and stable tie breakers` |
| Conservacao, S/n, sem coordenada, fora da area, rastreio repetido | `addressImport.test.ts` > `preserves every occurrence and reports unlocated or unconfirmed addresses` |
| Coincidentes separados; alias legado multivalorado | `addressImport.test.ts` > `keeps coincident addresses distinct and expands legacy aliases` |
| Unidades residencial/indefinida/comercial/mista | `addressDelivery.test.ts` > `charges base per address unit and extras within the same unit` |
| 444/437: 3 unidades, 4 pacotes, 390 s (120/30) | `addressDelivery.test.ts` > `charges 390 seconds for distinct addresses sharing source coordinates` |
| `inferLocationType`/`resolveLocationType` inalterados | `inferLocationType.test.ts` > suite existente inteira, sem alteracao |
| Nenhum consumidor atual ativado | nao se aplica: diff restrito ao `plano.muda` e suite inteira verde |

Metodo TDD: os testes novos rodam vermelhos (`task gate TASK-BG-052 testes --esperando-vermelho`) antes da
implementacao. Gates pelo Mentor: `tipos`, `lint`, `testes`, `build`. Fixtures sinteticas; nada do romaneio real
entra em commit.

### Impacto, riscos e proporcionalidade

- Impacto: so funcoes novas e testes, mais uma extracao sem mudanca de comportamento. Nenhum dado salvo, tela ou
  fluxo ativo muda; laboratorio intocado. Reversivel apagando os arquivos novos.
- Riscos: fallback de parser ambiguo nunca vira fusao; contagem do romaneio real nao orienta a regra; a extracao
  nao pode mudar resultados atuais; o tipo de algumas linhas muda quando o nucleo for ativado (F2b), que e a
  correcao pretendida.
- Proporcionalidade: pediram dividir o bloco A e preparar o nucleo compartilhado; proponho 2 modulos puros, 2
  testes e 1 extracao (5 arquivos, IA M, humano P), sem migracao, armazenamento, tela ou consumidor.
- Validacao manual: nao ha nada visivel no app nesta fatia. No fechamento, dispensa com motivo (o
  comportamento so aparece na F2b, onde a validacao humana e obrigatoria).

### Varredura obrigatoria

1. Seguranca: nenhuma dependencia nova. 2. Dado pessoal: fixtures sinteticas; diagnosticos sem `rawData` no
console. 3. Performance: normalizacao uma vez por importacao, com `Map` por chave; sem laco de rede.
4. Requisito contradito: `buildDeliveryPoints` descarta linha sem coordenada sem aviso (corrigido no nucleo,
ativado na F2b). 5. Gate que nao checa nada: nenhum encontrado.


## Decisoes tomadas
- **ID do endereco derivado da identidade, nunca do pino vencedor**: `addr:<rua>|<numero>` (confirmado),
  `addr?:<texto>@<coordenada>` (S/n, nao confirmado) e `addr!:<indice>` (sem texto utilizavel). Reimportar o mesmo
  romaneio da o mesmo ID mesmo que o pino vencedor mude.
- **S/n leva a coordenada no ID**: dois "S/n" na mesma rua em coordenadas diferentes continuam dois enderecos,
  porque sem numero nao ha prova de que sejam o mesmo predio.
- **Numero em segmento proprio vence o numero colado**: em "Rua X 547, 547, sala 702" o numero vem do 2o
  segmento e a repeticao inicial e descartada do complemento. Numero colado so conta quando nao e seguido de
  conector de nome ("7 de Setembro") nem precedido de "km". Sufixo de letra so quando colado ("611a") ou no
  segmento proprio com espaco ("462 B" = `462b`).
- **Tipo de logradouro removido so no inicio** (`rua`, `av`, `tv`...), para "Rua da Estrada Velha" nao perder
  "estrada".
- **Complemento**: segmento identico ao anterior e descartado ("lj L, Lj L" vira "lj L"). Para o classificador,
  os segmentos chegam juntos por espaco, como `inferLocationType` ja fazia depois da 2a virgula.
- **ID do pacote**: o rastreio quando e unico no romaneio; quando repete ou falta, `<rastreio|row>#<indice>`.
  Nenhuma ocorrencia e descartada.
- **Diagnosticos so com IDs opacos e distancias**, sem texto da linha, para poderem ir a log sem expor endereco.
- **Mesmo numero em ruas diferentes a menos de 5 m** vira diagnostico `same_number_nearby_street`, nunca fusao.
- **Pendencia**: `pendingReason` e o primeiro status nao valido das ocorrencias (`missing`, `invalid`,
  `outside_area`).

## O que nao foi feito, e por que
- **Nenhum consumidor ativado.** Roteiro, Original e laboratorio continuam usando `buildDeliveryPoints`. A
  ativacao e da F2b (roteiro), F3 (laboratorio) e F4a (Original); a migracao de roteiros salvos e da F2a.
- **Desempate do pino pela malha OSM** (nome da rua mais proxima, paridade do numero) nao entrou: ficou na
  TASK-BG-058, dentro do epico, para depois da F2b.
- **Validacao manual**: nada visivel muda nesta fatia, entao nao ha o que conferir no app. Ela continua
  obrigatoria na F2b.

## Testes de descoberta
- Vermelho registrado pelo CLI em 05/10/26 21:51, antes da implementacao: falharam exatamente os 9 testes
  novos e os 1593 existentes passaram.
- Depois da implementacao, so a formatacao do Prettier divergia nos arquivos novos. Foi aplicada com o
  proprio Prettier, sem mudar logica.

## Aprendizados
- **Ambiente: a suite inteira pode derrubar a sessao por pressao de memoria.** Em 05/10/26 21:57 o
  `systemd-oomd` matou o app do Claude durante o gate de testes. A pressao do slice do usuario chegou a 75,66%
  (limite de 50% por 20 s) com 4 GB de swap quase cheio, embora a RAM estivesse em 79%. O swap foi ampliado
  para 16 GB e o gate rodou de novo em 35,5 s, verde. Com varios navegadores e editores abertos, vale fechar
  algo antes de rodar `task gates`.
- `inferLocationType` dependia da 2a virgula para achar o complemento. Por isso "Rua X 547 lj L, Lj L" saia
  indefinido. Separar a classificacao (`inferLocationTypeFromComplement`) da extracao deixou o parser comum
  reaproveitar a mesma lista de palavras comerciais, sem mudar nenhum resultado atual.

## Roteiro Sugerido de Validacao Manual (Usuario)
Nada para testar no app nesta fatia: o nucleo e puro e nenhum consumidor o chama. O que ja pode ser
conferido e a leitura dos testes `src/__tests__/utils/addressImport.test.ts` e
`src/__tests__/utils/addressDelivery.test.ts`, que mostram as regras com exemplos sinteticos. O roteiro no
aparelho nasce na F2b (roteiro com 48 pontos no romaneio 06-07-2026, tempos por endereco, pendencias).

## Desfecho e Validacao Real
- **Comportamento observado**: os 11 criterios de aceite estao cobertos. Os 9 testes nomeados passam; a suite
  existente passa inteira sem mudanca de fixture; o diff em `src/` fica restrito aos 5 arquivos de `plano.muda`.
  Nenhum arquivo de producao importa `addressImport` ou `addressDelivery`: o nucleo esta inativo, como planejado.
- **Armadilha de ambiente**: a primeira rodada do gate de testes foi interrompida pelo `systemd-oomd` (ver
  Aprendizados). Nao houve falha de teste, so a sessao derrubada.
- **Gates** (pelo CLI, com evidencia gravada): tipos APROVADO (21:55), lint APROVADO (21:56), testes APROVADO
  (153 arquivos, 1602 testes, 35,5 s) e build APROVADO (14,4 s).
- **Validacao manual**: proposta como dispensada com motivo, porque nada visivel muda nesta fatia.
  Obrigatoria na F2b.
- **Conclusao**: F1 entregue como base pura do epico BG-049, pronta para a F2a.
