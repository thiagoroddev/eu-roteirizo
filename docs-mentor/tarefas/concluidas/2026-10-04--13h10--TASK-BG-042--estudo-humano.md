# TASK-BG-042 · Laboratorio: endereco como unidade igual ao app (pacotes do mesmo predio, rua e numero, viram um endereco com um icone; tipos e complementos comerciais diferentes contam como entregas separadas so no atendimento; icone azul se houver comercial; popup com pacotes por tipo e complementos)

## Lugar no epico

Fatia do epico TASK-BG-036, criada na validacao da TASK-BG-038; vem antes da TASK-BG-043 (meio-fio e
trecho final), que depende dela, e dos logs (TASK-BG-039).

## Problema

O laboratorio usa a coordenada como endereco. No romaneio `06-07-2026.xlsx`, a Visconde de Piraja 414
(Cacau Noir, Sala 922, Loja 114) virou tres entregas em paradas separadas, com o carro parando duas vezes a
2 m e o atendimento contado tres vezes. O app trata o predio (rua + numero) como endereco, com pacotes.

## Regras do app (do mantenedor e do codigo)

- Endereco = predio: rua + numero normalizados (`addressKeyFor`, `src/utils/markers/stopGrouping.ts`),
  independente de complemento ou de pequenas diferencas de coordenada; sem rua + numero, a coordenada.
- Atendimento (`deliveryUnitKey`, `src/utils/routing/estimates.ts`, RF-007.2): comercial separa por
  complemento (salas diferentes sao entregas diferentes); residencial/indefinido do mesmo endereco e uma
  entrega so. Pacote extra so soma dentro da mesma unidade. Ex.: 1 residencial + 1 comercial = 2 entregas
  (afeta so o tempo de atendimento). O laboratorio ja usa essa regra por entrega
  (`computeDeliveryServiceSeconds`): agrupando por predio, ela passa a valer por endereco.
- Mapa: um icone por endereco; azul se houver comercial ("comercial vence", `dominantType`); os detalhes
  (pacotes por tipo, complementos) ficam no popup.

## Plano tecnico

1. `src/utils/markers/stopGrouping.ts`: exportar `addressKeyFor`, sem mudar o app.
2. `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts`:
   - agrupar as linhas por predio (`addressKeyFor`) em vez de por coordenada (`buildDeliveryPoints`), nos
     tres caminhos (romaneio bruto, planilha, roteiro configurado com linhas); coordenada do endereco = a
     da primeira linha, como o app; cada linha continua um pacote com endereco, tipo, complemento e
     `deliveryUnitKey`;
   - referencia humana: cada ponto do app aponta para o endereco do seu predio; pontos do mesmo predio na
     mesma parada viram um membro; em paradas diferentes, aviso no diagnostico.
3. `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`: popup do endereco (e do
   membro da parada) com pacotes por tipo e lista de complementos.
4. Testes em `browser/scenarioImport.test.ts` e `browser/components/LaboratoryMap.test.tsx`.

## Riscos

- Rodadas mudam: menos enderecos, outro atendimento e outra caminhada.
- Roteiro humano com o mesmo predio em duas paradas so pode ser avisado, nao representado.
- Testes de importacao com contagem fixa de entregas passam a contar enderecos.


## Decisoes tomadas
- Reagrupar por pacote os pontos que o app ja monta (`buildDeliveryPoints`), com `addressKeyFor`: um
  ponto com dois predios (pino no meio da rua) vira dois enderecos, como no mapa do app; id repetido
  ganha sufixo `_2`. Pacote sem a linha original leva o endereco do proprio ponto.
- Referencia: ponto do app -> enderecos do seu predio (pelo id, depois pela localizacao). Mesmo predio
  na mesma parada junta sem aviso; em outra parada, diagnostico "Mesmo predio em mais de uma parada" e a
  avaliacao fica com a primeira ocorrencia (regra existente). Ponto repetido segue "Entrega repetida".
- Popup: `addressPackagesHtml` (`browser/referencePresentation.ts`) com tipos por linha (`dominantType`)
  e complementos (`rowComplement`) nos popups de edicao, rota, parada de um endereco, membro e bruto.
- Titulo do cenario mantem "paradas" (o limpador de nomes do historico depende da palavra), contando
  enderecos.
- Corrigido junto: o romaneio bruto em JSON gravava `Destination Address` vazio (coluna nao
  reconhecida), e o predio caia na coordenada.

## O que nao foi feito, e por que
- O caminho de reserva do bruto (coordenadas fora do Rio, so dados sinteticos) segue um endereco por
  linha: nao usa os utilitarios do app.
- Contagem por tipo no icone, como no app: o mantenedor pediu os detalhes so no popup.
- A ancora do endereco segue a projecao da primeira linha; o trecho fora da rede e a TASK-BG-043.

## Testes de descoberta
- O fixture de "unidades comerciais" usava o mesmo numero nos dois pontos (o ponto dizia 20, a linha
  dizia 10): com o predio como chave viraria um endereco; a linha passou a usar 20.
- O oraculo de tipo do teste com o romaneio real comparava por pino; passou a comparar por predio com
  as funcoes do app (`addressKeyFor` + `dominantType`).
- O teste de guarda de `referencePresentation.ts` (so funcoes do bruto) passou a aceitar o helper.

## Aprendizados
- Rodadas salvas antes desta fatia nao comparam com as novas: ids e contagem de enderecos mudam.
- O app tem duas identidades: ponto (coordenada, roteirizacao do app) e endereco (predio, mapa). O lab
  segue a do mapa; mexer em `addressKeyFor` muda os dois.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. No lab do worktree do epico, importar `06-07-2026.xlsx`: 52 enderecos (eram 56 pinos), 83 pacotes.
2. Visconde de Piraja 414: um icone so, azul; popup com a contagem por tipo e os complementos.
3. Rodar a receita agrupada: o 414 numa parada so; tempo de entrega com uma entrega por sala comercial.
4. Dossie: enderecos e pacotes coerentes com o mapa.
5. Importar um roteiro do app (.json): nenhum aviso novo, salvo predio visitado em duas paradas.

## Desfecho e Validacao Real
- Vermelho registrado antes da implementacao: os quatro criterios falharam pelo motivo esperado.
- Contagem nos romaneios reais (teste temporario, so numeros): `06-07-2026.xlsx` 56 pinos -> 52
  enderecos, 83 pacotes, 61 entregas no atendimento; `19-06-2026.xlsx` 58 pinos -> 54 enderecos.
- Paridade JSON x planilha do romaneio de 25-09 mantida (mesma impressao digital do cenario).
- Gates pelo `task gates`: tipos, lint, testes e build verdes.
- Validacao real (mantenedor, 04/10/26, `06-07-2026.xlsx` no A*): cabecalho e dossie com 52 enderecos e
  83 pacotes; atendimento de 7.980 s = 61 entregas x 120 s + 22 pacotes extras x 30 s, a regra do app por
  unidade; popup do membro comercial com "Pacotes: 1 (1 comercial)", "Complementos: Sala 305" e icone
  azul; popup da parada residencial com "Pacotes: 1 (1 residencial)" e "Complementos: Portaria 474".
- A mesma rodada revelou dois bugs fora desta fatia: o limite opcional "Maximo de entregas por parada"
  aceito como 0 vira sem limite no agrupamento e maximo 0 na elegibilidade, e nenhuma receita fica
  elegivel (TASK-BG-045, proxima fatia); os construtores sobre paradas ignoram a partida independente e
  comecam pela primeira parada da lista (TASK-BG-044, fora do epico).
- Os textos com numeros que a validacao apontou (caminhada pela rede e em linha reta nos popups, tempo de
  entrega detalhado, "paradas"/"entregas" no cabecalho) foram anotados na TASK-BG-039; os itens so de UI
  foram para o rascunho do epico de UI.
