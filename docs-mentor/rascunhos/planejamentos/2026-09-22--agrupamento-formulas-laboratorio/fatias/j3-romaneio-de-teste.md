# J3 · Romaneios de teste criados no laboratório — TASK-RF-082

Requisito RF-69. Fora do épico TASK-RF-059, por decisão do mantenedor em 30/09/26. Registro de planejamento; não autoriza execução.

## Pedido

Criar no laboratório material de teste: marcar pontos de entrega no mapa, dar nome ao romaneio e salvá-lo. Cada ponto nasce residencial e pode ser trocado para comercial. O resultado é um romaneio bruto como qualquer outro: serve para as receitas do laboratório e pode ser importado no app normal.

## Formato: xlsx no layout SPX

Exportar no mesmo layout das planilhas reais (romaneio de 29/09 como referência de colunas): `AT ID, Sequence, Stop, SPX TN, Destination Address, Bairro, City, Zipcode/Postal code, Latitude, Longitude`. O app exige só `Latitude` e `Longitude` (`src/constants/index.ts`, `MANDATORY_COLUMNS`); o parser bruto do laboratório já lê esse layout. Assim nenhum importador precisa mudar.

## Tipo pelo complemento do endereço

Decisão do mantenedor em 30/09/26: o tipo vai no complemento do endereço, sem coluna nova no app. O app deduz o tipo pela terceira parte em diante do endereço separado por vírgulas (`src/utils/inferLocationType.ts:56`):

- residencial: `Apto <n>` casa com `aptRegex`;
- comercial: `Loja <n>` casa com `lojaRegex`.

O laboratório usa a mesma função desde a BG-030, então o teste de aceite é de ida e volta: gerar o endereço, passar por `inferLocationType` e obter o tipo escolhido. Risco aceito na decisão: se a regra de dedução mudar, o teste de ida e volta falha e avisa.

## Pontos a decidir no Portão 1

- Texto do endereço: rua e número. Opções: nome da via mais próxima na malha OSM já carregada (`wayName` das arestas) com número sequencial, ou texto digitado pelo mantenedor. Recomendação: via da malha, editável.
- Onde salvar: banco próprio do laboratório (`eu-roteirizo-routing-lab`, `browser/storage.ts`) e download do xlsx. Nome do arquivo gerado a partir do nome dado.
- Pacotes por ponto (padrão 1) e `SPX TN` fictício gerado.
- Biblioteca de escrita de xlsx: conferir o que o projeto já usa para leitura antes de propor dependência.

## Aceites a detalhar

- Criar, nomear, salvar e reabrir um romaneio de teste no laboratório.
- Trocar o tipo de um ponto e ver a mudança no mapa.
- O xlsx exportado importa no laboratório e no app normal com as mesmas contagens de comercial e residencial.
- Nenhum dado real é gravado no romaneio de teste.

Validação sugerida: criar um romaneio de 10 pontos (6 residenciais, 4 comerciais), importar no app normal e conferir as cores; executar duas receitas no laboratório.
