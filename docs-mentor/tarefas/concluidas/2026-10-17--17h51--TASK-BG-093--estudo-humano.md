# TASK-BG-093 · Laboratório: malha incompleta não pode virar trecho estimado; hoje prepareLabRun.ts e runner.ts ligam fallbackOnUnreachable nos provedores de veículo (Local A*, A* por tempo) e de caminhada, e o par sem caminho na malha vira linha reta x 1,35 tratada como conectada, que a busca escolhe por sair barato e o ranking estrito depois rejeita. Desligar a estimativa: quando um ponto obrigatório (partida, parada de um endereço, chegada) não tem caminho na malha, a tentativa não calcula, sai com erro e o motivo (quais pontos, onde, e que a malha não cobre: carregar malha maior ou de arquivo); na receita Âncoras na Rota do Operador, parada candidata sem caminho é descartada antes da busca, e só é erro se um endereço ficar sem nenhuma parada alcançável. Aparece na tela, no dossiê e no manifesto Detalhes pedidos pelo operador: (a) o erro é da tentativa, não da rodada: a receita sem caminho aparece com erro nos Resultados da Rodada e as demais receitas seguem calculando; (b) o motivo é claro e detalhado (trecho, pontos com coordenadas e rua, motor e malha usados, o que fazer), com botão para copiar e um popup para ler o erro inteiro; (c) parada candidata descartada na Âncoras na Rota do Operador não é erro mas é indício de problema: registrar no console (log) e no dossiê da receita quantas e quais foram, por endereço, nunca em silêncio

## Plano técnico (Portão 1)

<!-- mentor:plano:inicio -->

### Problema

O laboratório liga a estimativa de trecho (`fallbackOnUnreachable: true`) em `providers/prepareLabRun.ts` (veículo no
Local A* e no A* por tempo, e caminhada) e em `core/runner.ts` (caminhada padrão). Quando dois pontos não têm caminho
na malha, o motor devolve linha reta × 1,35 a 25 km/h marcada como conectada. A busca das receitas não distingue e
escolhe esse trecho por sair barato; depois o ranking estrito rejeita a rota ("pernas viárias estimadas"). Com a malha
pequena do cache do navegador, isso tirou a Âncoras na Rota do Operador do ranking no romaneio de 06/07/2026 (trecho
Epitácio Pessoa 854 → Clube dos Caiçaras). Em 17/10/2026, numa malha de 150 m de margem, todas as receitas tiveram
trecho estimado; na de 600 m, nenhuma.

Regra do operador: malha sem caminho não é calculada; a receita sai com erro e o motivo, nos Resultados da Rodada, sem
interromper as outras receitas. O motivo é claro e detalhado, com popup e botão de copiar. Parada candidata
descartada na Âncoras na Rota do Operador não é erro, mas é indício de problema: vai para o console e para o dossiê.

### Desenho

**1. Sem estimativa.** `prepareLabRun.ts` e a caminhada padrão do runner passam a criar os provedores sem
`fallbackOnUnreachable`. O par sem caminho volta como sem caminho (`isConnected: false`). O Valhalla não estima e
fica como está.

**2. Pontos obrigatórios sem caminho (`core/networkGaps.ts`, novo e puro).** Com a matriz da rodada (entregas ou
paradas, partida e chegada), um ponto obrigatório é problema quando:
- a partida é fixa e não há caminho dela até ele;
- a partida é livre e nenhum outro ponto chega até ele, em mais de um ponto (um deles pode ser o início);
- não tem caminho para nenhum outro ponto, em rota circular, ou em mais de um ponto em rota aberta (um pode ser o
  último).

A mesma função monta o texto do motivo. Exemplo:

> Sem caminho na malha para o veículo (A* por tempo, malha OSM de 855 nós). A receita não foi calculada.
> - Parada de "Avenida Epitácio Pessoa, S/n, Clube dos caiçaras" (-22.981345, -43.213559, Avenida Epitácio Pessoa):
>   não há caminho da partida (-22.981725, -43.206941) até ela dentro da malha.
>
> O que fazer: a malha não cobre o caminho até esse ponto (mão única ou retorno fora da área baixada). Carregue uma
> malha maior ("Carregar malha de arquivo", ou baixe de novo com margem maior) e rode de novo.

E para trecho sem caminho na rota escolhida: "A rota escolhida usa 1 trecho sem caminho na malha: trecho 7, de <ponto>
para <ponto>", com os mesmos dados de cada ponto.

**3. Runner.** Antes de executar cada receita, confere os pontos obrigatórios dela na matriz que ela usaria; se houver
problema, grava a tentativa como `failed` com o texto e não executa. Depois da avaliação, se a rota tiver trecho
`missing` (veículo) ou circuito a pé sem caminho, grava como `failed` com o texto do trecho. As demais receitas seguem.
A receita que forma as próprias paradas faz a conferência dela (item 4).

**4. Âncoras na Rota do Operador.** Depois da matriz das candidatas, descarta a parada candidata sem caminho
(não alcançável a partir da partida, ou sem entrada e sem saída para as demais). Cada descarte vira aviso por endereço
(quantas, quais, rua e coordenadas). Se um endereço fica sem nenhuma parada alcançável, a receita devolve a falha com
o motivo, no mesmo formato.

**5. Avisos.** `RecipeExecutionResult` e `LabRunAttempt` ganham `warnings?`. O worker escreve no console
(`console.warn` para avisos, `console.error` para a falha, com o motivo) ao concluir cada tentativa. O dossiê da
tentativa ganha a falha com o texto inteiro e a seção de avisos.

**6. Tela.** Na tabela de Resultados da Rodada, a coluna da tentativa com falha mostra "Falhou" e o botão
"Ver erro", que abre um popup (`src/components/ui/dialog.tsx`) com o motivo inteiro e o botão "Copiar erro" (mesmo
padrão do "Copiar Log").

### Arquivo por arquivo

| Arquivo | Muda |
|---|---|
| `__utilidades-back-office__/routing-lab/providers/prepareLabRun.ts` | desliga fallbackOnUnreachable nos provedores de veículo (Local A*, A* por tempo) e de caminhada: par sem caminho na malha volta como sem caminho, não como estimativa |
| `__utilidades-back-office__/routing-lab/core/runner.ts` | caminhada padrão sem estimativa; antes de executar cada receita, confere os pontos obrigatórios na matriz e, se algum não tem caminho, a tentativa sai como falha com o motivo detalhado sem calcular; depois da avaliação, trecho sem caminho na rota escolhida também vira falha com o motivo; as demais receitas seguem; avisos da receita vão para a tentativa |
| `__utilidades-back-office__/routing-lab/core/networkGaps.ts` | novo: acha pontos obrigatórios sem caminho na matriz (a partir da partida, sem entrada, sem saída) e monta o texto detalhado (pontos com endereço, rua e coordenadas, motor, tamanho da malha, o que fazer); o mesmo texto para trecho sem caminho da rota avaliada |
| `__utilidades-back-office__/routing-lab/core/networkGaps.test.ts` | novo: ponto inalcançável a partir da partida, ponto sem saída em rota circular, rota aberta com um ponto final sem saída (válido), texto com endereço e coordenadas |
| `__utilidades-back-office__/routing-lab/core/manifest.ts` | tentativa ganha warnings? (avisos que não são erro) |
| `__utilidades-back-office__/routing-lab/core/recipe.ts` | resultado da receita ganha warnings? |
| `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.ts` | descarta antes da busca a parada candidata sem caminho (não alcançável a partir da partida, ou sem entrada e sem saída para as demais); avisos por endereço com quantas e quais; se um endereço fica sem parada alcançável, a receita devolve a falha com o motivo |
| `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.test.ts` | candidata atrás de rua sem saída é descartada com aviso; endereço sem parada alcançável devolve falha |
| `__utilidades-back-office__/routing-lab/core/runner.test.ts` | receita com ponto obrigatório sem caminho sai como falha com o motivo e sem executar; as demais da rodada concluem; trecho sem caminho escolhido vira falha; avisos chegam à tentativa |
| `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` | console.warn dos avisos de cada tentativa e console.error da falha com o motivo, ao concluir a tentativa |
| `__utilidades-back-office__/routing-lab/core/exportReport.ts` | dossiê da tentativa mostra a falha com o texto inteiro e a seção de avisos (paradas candidatas descartadas) |
| `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` | dossiê com falha detalhada e com avisos |
| `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx` | coluna da tentativa com falha mostra 'Falhou' e o botão 'Ver erro', que abre um popup com o motivo inteiro e o botão 'Copiar erro' |
| `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx` | botão abre o popup com o texto e copia |
| `__utilidades-back-office__/routing-lab/browser/labels.ts` | textos do popup e do botão |

### Critérios de aceite

1. Par sem caminho na malha não vira estimativa em nenhuma receita da bancada (Local A* e A* por tempo, veículo e caminhada) (`__utilidades-back-office__/routing-lab/core/runner.test.ts > sem caminho na malha não há trecho estimado`)
2. Ponto obrigatório sem caminho: a tentativa da receita sai como falha, com o motivo detalhado, sem executar a receita; as demais receitas da rodada concluem (`__utilidades-back-office__/routing-lab/core/runner.test.ts > ponto sem caminho faz só a receita falhar, com o motivo, sem calcular`)
3. Trecho sem caminho escolhido pela receita: a tentativa sai como falha com o trecho, os dois pontos (endereço, rua, coordenadas), o motor e a malha (`__utilidades-back-office__/routing-lab/core/runner.test.ts > trecho sem caminho na rota escolhida vira falha detalhada`)
4. Regras de ponto obrigatório: inalcançável a partir da partida é erro; em rota aberta um único ponto sem saída é válido (é o último); em rota circular ponto sem saída é erro (`__utilidades-back-office__/routing-lab/core/networkGaps.test.ts > pontos obrigatórios sem caminho`)
5. Na Âncoras na Rota do Operador, parada candidata sem caminho é descartada antes da busca e registrada como aviso por endereço; endereço sem nenhuma parada alcançável faz a receita falhar com o motivo (`__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.test.ts > descarta parada candidata sem caminho e avisa`)
6. Avisos e falha aparecem no console do navegador ao concluir a tentativa (nao se aplica: validação manual no laboratório (console do navegador))
7. Dossiê mostra a falha com o texto inteiro e os avisos da receita (`__utilidades-back-office__/routing-lab/core/exportReport.test.ts > dossiê mostra falha detalhada e avisos`)
8. Na tabela de resultados, a tentativa com falha mostra 'Ver erro', que abre um popup com o motivo inteiro e copia o texto (`__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx > falha da tentativa abre popup e copia o erro`)

### Alternativas consideradas

- **Manter a estimativa e só dar custo infinito ao par na busca:** a busca evitaria o par, mas ainda poderia sair rota
  com trecho inventado quando não há alternativa; o operador pediu para não calcular.
- **Recusar a rodada inteira se a malha não cobrir a área com margem:** a malha pode cobrir a área e ainda não ter
  caminho (mão única, retorno fora dela); e o operador pediu que só a receita falhe.

### Discordância

Nada a objetar. Ponto obrigatório sem caminho é erro; parada candidata da receita sem caminho é aviso e é descartada,
porque a receita testa centenas de pontos e falharia quase sempre se cada candidata fosse erro.

O que preocupa: com a malha pequena do cache, mais rodadas terão receitas em falha; é o pedido, e o motivo diz o que
fazer. A referência humana segue avaliada como hoje (fora do ranking); o Valhalla fica fora.

### Riscos

- Testes que dependiam da estimativa em malhas sintéticas podem quebrar; serão ajustados.
- Mais receitas em falha com malhas pequenas; mitigado pelo motivo.
- OR-Tools com par sem caminho: a conferência prévia evita ponto isolado; par isolado restante segue com custo
  infinito como hoje.

### Proporcionalidade

Pediram que malha incompleta não seja calculada e que a receita mostre o erro detalhado, com popup e copiar, e que candidata descartada não passe em silêncio. Proponho desligar a estimativa, um módulo pequeno (networkGaps) que acha os pontos sem caminho e monta o texto, usado pelo runner antes e depois da receita, um campo de avisos na tentativa, e o popup na tabela. O módulo novo existe porque o mesmo texto serve ao runner, ao dossiê e à tela; o resto é extensão do que existe.

### Validação

Testes automatizados (Vitest, malhas sintéticas, sem rede) e os gates do projeto por `task gate`. Validação manual no
laboratório recomendada: popup, cópia e console.

### Avaliação

- Planejamento: M, moderada, dominante acoplamento, perfil geral, effort médio.
- Execução: G (cerca de 12 arquivos de código), moderada, dominante acoplamento, perfil geral, effort médio.

### Revisão 1 do plano (17/10/2026, achado na validação do operador)

**O que mudou:** na rodada do romaneio de 29/09/2026 com a malha pequena do 06/07, o OR-Tools apareceu "concluído" com
rota vazia e tudo zerado (destacado como melhor valor). Causa: o par sem caminho passou a ir ao bridge como infinito,
que vira `null` no JSON; o solver devolveu rota vazia, e o runner já registrava rota vazia como concluída. Correções,
dentro do escopo (regressão desta tarefa): `algorithms/ortoolsRecipe.ts` manda o par sem caminho com custo finito e
proibitivo (`UNREACHABLE_ARC_COST`), como os 1e9 que já usava para revisitar a partida; o runner trata receita sem rota,
havendo entregas, como falha com o diagnóstico dela; `node/benchmarkOrtools.ts` lê também o erro da tentativa. E o
aviso da Âncoras deixa de repetir a mesma posição quando duas ruas se encontram nela.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- **Estimativa desligada só onde há malha.** Veículo (Local A* e A* por tempo) e caminhada deixam de estimar par sem
  caminho. Sem malha nenhuma (modo sintético), a caminhada continua estimada, porque ali tudo é estimativa de propósito:
  desligar quebraria o modo sintético inteiro.
- **Falha da receita por exceção dedicada (`NetworkGapError`)**, pega pelo tratamento de falha que já existia: a
  tentativa sai `failed` com o motivo em `error`, sem pernas nem métricas, e as receitas seguintes continuam.
- **Conferência antes de calcular** com a matriz que a receita usaria (entregas ou paradas comuns), em cache por matriz.
  Regras: partida fixa precisa alcançar o ponto; partida livre aceita um único ponto sem entrada; rota aberta aceita um
  único ponto sem saída; chegada fixa ou rota circular exigem saída de todos.
- **Conferência depois de calcular**: trecho de veículo `missing` ou circuito a pé infinito na rota escolhida vira
  falha com o trecho e os dois pontos.
- **Âncoras na Rota do Operador**: candidata descartada se a partida não chega a ela (ou, com partida livre, se nenhuma
  outra chega) e, com chegada fixa, se não sai para nenhuma. Sem chegada fixa, candidata sem saída fica (pode ser a
  última). Endereço sem nenhuma candidata alcançável faz a receita falhar com a lista das descartadas.
- **Avisos**: campo `warnings` no resultado da receita e na tentativa; o registro repassa os da Âncoras na Rota do
  Operador; o worker escreve no console; o dossiê ganha "Falhas e avisos das receitas".
- **Tela**: "Ver erro" ao lado do "Falhou", popup com o texto em fonte fixa e "Copiar erro" (copia receita, status e
  motivo).

## O que nao foi feito, e por que
- **Referência humana**: continua avaliada como hoje, fora do ranking. Na malha de 150 m ela concluiu sem trecho sem
  caminho, porque as âncoras dela são outras.
- **Valhalla**: não estima trecho (malha da cidade inteira); fica como está.
- **Nome de rua sem nome**: a malha guarda o tipo da via (`residential`) quando a rua não tem nome, e é isso que aparece
  na lista de candidatas descartadas. Trocar exigiria mexer na construção da malha (produto).
- **Operações da tentativa que falha antes de calcular**: o contador mostra o total da rodada até ali (comportamento já
  existente do tratamento de falha), não zero.

## Testes de descoberta
- **Modo sintético**: sem malha e sem estimativa, toda caminhada vira "sem caminho"; por isso a caminhada só deixa de
  estimar quando há malha.
- **Popup na captura**: a primeira captura pegou o popup no meio da animação de abertura e ele pareceu transparente; na
  seguinte, opaco. Não é defeito.
- **OR-Tools com custo infinito (achado na validação)**: o infinito virava `null` no JSON e o solver devolvia rota vazia,
  registrada como "concluída" com zeros. Virou teste em `ortoolsRecipe.test.ts` (matriz chega finita) e em
  `runner.test.ts` (rota vazia é falha). Reproduzido com o romaneio de 29/09 na malha de 150 m do 06/07: com a
  correção, o OR-Tools concluiu e ficou elegível (9,74 km) e o Vizinho falhou com o trecho Redentor 52 → Epitácio
  Pessoa 1000.
- **Aviso repetido**: duas ruas que se encontram dão duas candidatas na mesma posição; o aviso conta e descreve cada
  posição uma vez.
- **Romaneio real (06/07/2026)**: na malha de 150 m, as três receitas falharam pelo mesmo ponto (Prudente de Morais
  1017 e 1080, na borda leste); na de 600 m, todas concluíram sem trecho estimado.

## Aprendizados
- A busca escolhe o que parece barato: estimativa de trecho sem caminho sai sempre mais barata que o real, então
  qualquer estimativa no motor vira armadilha para a busca.
- A malha de 150 m de margem já corta acessos de mão única perto da borda; 600 m (o padrão da tela) cobriu o romaneio de
  06/07/2026.
- §6 (varredura obrigatória): sem achado de segurança, dado pessoal (endereço e coordenada são dados operacionais no
  laboratório), desempenho (a conferência usa a matriz já calculada), requisito ausente ou gate que não checa nada.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. **Malha pequena:** no laboratório da tarefa, importe o roteiro do romaneio de 06/07/2026, clique em "Carregar malha
   de arquivo" e escolha uma malha de margem pequena (ex.: gere com `--margem 150`). Rode Vizinho, 2-opt e Âncoras na
   Rota do Operador com o A* por tempo. Esperado: as três com "Falhou" e o botão "Ver erro"; a rodada termina.
2. **Popup:** clique em "Ver erro". Esperado: o motivo inteiro (pontos com endereço, rua e coordenadas, partida, motor e
   malha, o que fazer) e "Copiar erro"; cole num editor e confira o texto.
3. **Console:** abra o console do navegador (F12). Esperado: uma linha vermelha por receita com o motivo.
4. **Dossiê:** baixe o dossiê. Esperado: a seção "Falhas e avisos das receitas" com o texto inteiro.
5. **Malha completa:** carregue `malha-romaneio-06-07-2026.json` (600 m) e rode de novo. Esperado: tudo conclui, sem
   trecho estimado e sem "Ver erro".

## Desfecho e Validacao Real
**Comportamento observado no laboratório (IA, 17/10/2026, servidor do worktree):** roteiro do romaneio de 06/07/2026,
malha de 150 m carregada por arquivo (723 nós, 90 semáforos), A* por tempo, Vizinho, 2-opt e Âncoras na Rota do
Operador. As três saíram "Falhou" com "Ver erro"; a rodada terminou ("Rodada concluída") e a referência humana foi
avaliada. O popup mostrou o motivo inteiro e o botão "Copiar erro". No console, cada receita escreveu o motivo em
vermelho. Vizinho e 2-opt: Prudente de Morais 1080 e 1017 sem caminho da partida; Âncoras: o 1017 sem nenhuma parada
alcançável, com as três candidatas descartadas. Pela CLI, com a malha de 600 m, as três concluíram e ficaram elegíveis,
sem trecho estimado.

**Gates** (todos por `task gate`, depois da revisão 1): tipos ✓, lint ✓, testes ✓ (suíte inteira, com
`ROUTING_LAB_PYTHON`), build ✓. Nenhum teste antigo dependia da estimativa. Vermelho de testes registrado antes da implementação (8 testes
novos falhando).

**Validação manual do operador, primeira rodada (17/10/2026, romaneio de 06/07/2026, malha de 150 m carregada por arquivo, A* por
tempo):** Vizinho, 2-opt, Âncoras na Rota do Operador e OR-Tools saíram "Falhou" com "Ver erro"; a referência humana foi
avaliada e a rodada terminou. O operador copiou pelo "Copiar erro" os textos da Âncoras (endereço Prudente de Morais 1017
sem parada alcançável, três candidatas descartadas) e do Vizinho (Prudente de Morais 1080 e 1017 sem caminho da
partida), com receita, status, coordenadas, motor, malha e o que fazer. Na linha "Operações · CPU" da tabela, as
tentativas que falharam antes de calcular mostram o total da rodada (2.352 ops), destacado como melhor valor: é o limite
já registrado do contador.

**Validação final do operador (17/10/2026):** romaneio de 29/09/2026 com a malha gerada do extrato OSM local para a
área dele (`malha-romaneio-29-09-2026.json`, 1.610 nós, 203 semáforos): todas as receitas concluíram, sem "Falhou" e
sem trecho estimado. Na conferência pela CLI, com o servidor OR-Tools real: Âncoras na Rota do Operador 8,86 km,
OR-Tools 10,08 km, 2-opt 11,92 km e Vizinho 12,32 km, todos elegíveis. Antes, com a malha do 06/07 (que não cobre o
29/09), o OR-Tools já concluía depois da revisão 1 e o Vizinho falhava com o trecho detalhado. Validado pelo operador.

```json mentor:memoria
{
  "resultado": "O laboratório não estima mais trecho sem caminho na malha (veículo e caminhada, com malha): a receita que esbarra nele sai como falha com o motivo detalhado (pontos, rua, coordenadas, motor, malha, o que fazer), antes de calcular quando um ponto obrigatório é inalcançável ou depois, quando a rota escolhida usa o trecho; as demais receitas seguem. A Âncoras na Rota do Operador descarta parada candidata sem caminho com aviso por endereço. Falhas e avisos aparecem no console, no dossiê e num popup com Copiar erro na tabela de resultados.",
  "aprendizados": [
    "Estimativa de trecho sem caminho sai mais barata que o real e a busca a escolhe; não estimar é a única forma de a busca não cair nela.",
    "Sem malha (modo sintético) a caminhada precisa continuar estimada, senão toda parada fica sem caminho.",
    "Malha com 150 m de margem já corta acessos de mão única perto da borda; 600 m cobriu o romaneio de 06/07/2026."
  ],
  "limites_conhecidos": [
    "Rua sem nome aparece pelo tipo da via (residential) na lista de candidatas descartadas.",
    "Tentativa que falha antes de calcular mostra o total de operações da rodada até ali.",
    "Valhalla e referência humana seguem como antes."
  ]
}
```
