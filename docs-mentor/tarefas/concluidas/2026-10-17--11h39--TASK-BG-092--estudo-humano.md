# TASK-BG-092 · Laboratório, receita Âncoras na Rota do Operador, sem mudar o algoritmo: (1) bug: com o agrupamento inicial desligado, os popups das paradas e do circuito a pé mostram os limites do card de agrupamento (ex.: caminhada máxima da parada, vindo de groupingConfig em LaboratoryMap.tsx) como se ele estivesse ligado; para receita que forma as próprias paradas sem agrupamento inicial, mostrar os parâmetros da própria receita (ou da variante); (2) UI: no editor de variante (Personalizar), cada parâmetro do algoritmo (searchRadiusMeters, sampleStepMeters, junctionClearanceMeters, maxCrossStreetJunctions, maxWalkOptionsPerDelivery, maxMoveEvaluations, perturbationRounds) ganha nome legível e ajuda (?) com o significado, a unidade e o impacto na rota, para o operador calibrar variantes e reproduzir o comportamento validado na TASK-BG-082; (3) parâmetro equivalente a um do card de agrupamento usa o mesmo nome do card (só o rótulo; a chave gravada nas variantes não muda), e a ajuda diz a diferença de medida (ex.: searchRadiusMeters é a caminhada pela malha da âncora até a frente do endereço, como a Distância Máxima a Pé desde a Parada); limite do card que a receita não tem (circuito a pé, raio em linha reta, pacotes por parada) fica dito na tela como não aplicado a ela; (4) o mesmo bug vale para a elegibilidade e o dossiê: com o card desligado o runner ainda usa groupingConfig como limites da rodada (runner.ts, limits e constraintEvidence), as paradas próprias da receita estouram esses limites (ex.: 11 m e 12 m) e todas as variantes saem do ranking sem vencedor; o dossiê também descreve o agrupamento como desativado e as paradas como atendidas direto pelo veículo

## Plano técnico (Portão 1)

<!-- mentor:plano:inicio -->

### Problema

Com o card "Modo e Limites de Agrupamento" **desligado**, a receita Âncoras na Rota do Operador (que forma as
próprias paradas, TASK-BG-082) continua sendo julgada e exibida com os limites que ficaram nos campos do card:

- `core/runner.ts` monta `comparisonContext.limits` a partir de `groupingConfig` sempre que ele existe, ligado ou
  não (linha 163; `usesGrouping` resolve a configuração porque a receita é `grouping: native`).
- `core/eligibility.ts` confere as paradas agrupadas contra esses limites (pacotes, circuito, caminhada total,
  caminhada desde a âncora). Na rodada de 48 entregas de 17/10, com o card desligado e os campos em 10/11/12/13,
  todas as variantes saíram do ranking ("Nenhuma receita agrupada elegível").
- `core/exportReport.ts` lista as mesmas violações, diz "limite 11 m" na caminhada desde a âncora e descreve o
  agrupamento como desativado, com as paradas "atendidas diretamente pelo veículo".
- `browser/components/LaboratoryMap.tsx` mostra no popup "Raio de agrupamento configurado: 10 m" e "acima do limite
  a pé de 11 m" (linhas 790 e 822).

O editor de variante mostra os parâmetros só pela chave (`searchRadiusMeters:`…), sem explicação, e a receita não
tem "Como funciona" (`browser/recipeHelp.ts` não tem entrada para ela). A chave `searchRadiusMeters` da receita tem o
mesmo nome do "Raio de Busca Espacial" do card, mas significa a caminhada pela malha da âncora até a frente do
endereço, que é o equivalente da "Distância Máxima a Pé desde a Parada".

Pedido explícito: não mexer em como a receita funciona.

### Desenho

**1. Regra única de aplicabilidade** (`core/grouping.ts`):
`groupingLimitsApply(limits, capabilities)` devolve `false` quando `limits.enabled === false` e
`capabilities.formsOwnStops === true`; `true` nos demais casos. A receita aplica as próprias regras ao gerar as
paradas (caminhada pela malha, cruzamentos, folga do cruzamento); os limites do card só valem quando o operador liga
o card.

**2. Leitores usam a regra** sem mudar o contexto de comparação:
- `eligibility.ts`: os motivos de limite da tentativa agrupada só entram com a regra verdadeira (a tentativa traz
  `comparisonContext.limits` e `recipeSnapshot.capabilities`).
- `exportReport.ts`: lista de limites estourados e o limite da seção "Caminhada da âncora até cada endereço" seguem a
  regra; na seção 2.4, quando o card está desligado e a rodada tem receita que forma as próprias paradas, uma linha
  diz isso e lista os parâmetros efetivos dela (padrão + valores da variante).
- `LaboratoryMap.tsx`: no popup dessa receita, sem "Raio de agrupamento configurado" e sem o aviso de limite do card;
  no lugar, "Distância Máxima a Pé desde a Parada (receita): N m pela malha até a frente do endereço, sem o trecho
  final", sem comparação ⚠️ (a medida do popup inclui o trecho final, então comparar daria aviso falso).

O `comparisonContext` (e a impressão digital do protocolo) não muda: separar os limites por tentativa tiraria a
receita da coorte das individuais e quebraria o balanço individual × agrupada.

Com o card **ligado**, nada muda: a receita continua julgada pelos limites do card.

**3. Ajuda dos parâmetros** (`browser/recipeHelp.ts` + `RecipeEditorModal.tsx`):
mapa por receita base (achada como as explicações, pela função `execute`, então vale para variantes) com rótulo,
unidade e ajuda. O editor mostra o rótulo, um (?) com a ajuda no `title` (padrão do GroupingControls) e a chave
interna discreta, que continua sendo a gravada. Abaixo dos parâmetros, um aviso: "Esta receita forma as próprias
paradas. Do card de agrupamento ela não usa Raio de Busca Espacial, Limite de Circuito a Pé nem Máximo de Pacotes por
Parada; a Distância Máxima a Pé desde a Parada é o parâmetro abaixo." A receita ganha também a entrada "Como
funciona" em `recipeHelp.ts`.

Texto proposto (valores padrão entre parênteses):

| Chave | Rótulo | Ajuda |
|---|---|---|
| `searchRadiusMeters` (60) | Distância Máxima a Pé desde a Parada (m) | Caminhada máxima, só ida, pela malha de ruas (a pé não respeita mão), da parada até a frente do endereço. Não conta o trecho final até o pino, que o card conta. Também limita onde a receita procura paradas. Aumentar: paradas e grupos mais longe do endereço; busca mais lenta. Apesar do nome interno, não é o Raio de Busca Espacial do card. |
| `sampleStepMeters` (5) | Passo entre paradas testadas (m) | A cada quantos metros, ao longo de cada rua, a receita testa um ponto para parar. Aumentar: menos pontos e rodada mais rápida, mas a parada pode ficar alguns metros longe do melhor lugar (até perto de um passo). |
| `junctionClearanceMeters` (8) | Folga mínima do cruzamento (m) | Regra de nunca parar dentro do cruzamento: nenhuma parada, nem a em frente ao endereço, fica a menos disso de um cruzamento. Aumentar: paradas empurradas para longe das esquinas; endereço perto da esquina passa a ser atendido de uma parada mais distante. |
| `maxCrossStreetJunctions` (1) | Cruzamentos que a caminhada pode atravessar | Com a parada em outra rua (a esquina), a caminhada pode atravessar até este número de cruzamentos; na mesma rua, um a menos (com 1, nenhum: a pé só até a próxima esquina). Aumentar: atende a pé mais para dentro da transversal e junta endereços de quarteirões diferentes. |
| `maxWalkOptionsPerDelivery` (3) | Paradas a pé por endereço | Além da parada em frente ao endereço, quantas paradas a pé (as de menor caminhada, uma por trecho de rua) cada endereço leva para a busca. Aumentar: mais combinações; rodada mais lenta. |
| `maxMoveEvaluations` (200000) | Limite de avaliações da busca | Quantas soluções a busca avalia antes de parar com a melhor até ali (aparece no diagnóstico quando atinge). Aumentar: mais tempo, mais chance de melhorar em romaneios grandes. Não muda as regras. |
| `perturbationRounds` (60) | Rodadas de perturbação | Depois da busca, quantas vezes ela desmonta parte da solução (com a semente da rodada) e busca de novo, para sair de um "falso melhor". Aumentar: mais chance de achar o laço do operador; mais lento. |

### Arquivo por arquivo

| Arquivo | Muda |
|---|---|
| `__utilidades-back-office__/routing-lab/core/grouping.ts` | `groupingLimitsApply` |
| `__utilidades-back-office__/routing-lab/core/eligibility.ts` | motivos de limite só com a regra verdadeira |
| `__utilidades-back-office__/routing-lab/core/eligibility.test.ts` | card ligado × desligado; receita × demais |
| `__utilidades-back-office__/routing-lab/core/exportReport.ts` | violações, limite da caminhada desde a âncora e seção 2.4 |
| `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` | dossiê com card desligado e a receita |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx` | popup com os parâmetros da receita |
| `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.test.tsx` | popup da receita com card desligado |
| `__utilidades-back-office__/routing-lab/browser/recipeHelp.ts` | "Como funciona" da receita e ajuda dos 7 parâmetros |
| `__utilidades-back-office__/routing-lab/browser/components/RecipeEditorModal.tsx` | rótulo, (?), chave e aviso dos limites do card |
| `__utilidades-back-office__/routing-lab/browser/components/RecipeEditorModal.test.tsx` | editor da receita e de uma variante |
| `__utilidades-back-office__/routing-lab/browser/labels.ts` | textos novos |

### Critérios de aceite

1. Card desligado + receita que forma as próprias paradas: sem motivo de limite do card, pode vencer a coorte; card
   ligado: motivos continuam (`core/eligibility.test.ts`).
2. Demais receitas agrupadas e as individuais: avaliação de limites igual à de hoje (`core/eligibility.test.ts`).
3. Dossiê com card desligado: sem violação do card para a receita; 2.4 com os parâmetros efetivos
   (`core/exportReport.test.ts`).
4. Popup: sem raio nem limite do card; caminhada máxima da receita com o rótulo do card e a medida explicada
   (`browser/components/LaboratoryMap.test.tsx`).
5. Editor: 7 parâmetros com rótulo, (?) e chave; `searchRadiusMeters` como Distância Máxima a Pé desde a Parada;
   aviso dos limites do card; chave gravada inalterada; outras receitas seguem com a chave
   (`browser/components/RecipeEditorModal.test.tsx`).
6. Algoritmo inalterado: `algorithms/operatorRouteAnchors.test.ts` passa sem alteração.
7. Validação manual no laboratório (roteiro abaixo).

### Alternativas consideradas

- **Contexto de comparação próprio por tentativa:** resolveria, mas o limite entra na impressão digital do
  protocolo; a receita sairia da coorte das individuais e o balanço individual × agrupada deixaria de comparar.
- **Traduzir parâmetros da receita em limites do card:** a receita mede pela malha até a frente do endereço e a
  elegibilidade mede rede + trecho final até o pino; geraria violações falsas, ou exigiria mudar medida (mexe no
  funcionamento).
- **Metadados de parâmetro no registro (esquema por receita):** maior que o pedido; muda o contrato `Recipe` para
  todas as receitas. O mapa em `recipeHelp.ts` segue o padrão das explicações que já existem.

### Discordância

Nada a objetar no escopo. O rótulo do card fica só em `searchRadiusMeters`, que é o único equivalente, e a ajuda diz
a diferença de medida. Com o card ligado a receita continua julgada pelos limites do card: é o que o operador pede ao
ligar, e fica registrado.

### Riscos

- Rodadas antigas reabertas no histórico passam a mostrar a receita como elegível (a regra é aplicada na leitura); o
  ranking delas pode mudar ao reabrir. É o comportamento correto.
- Popup e dossiê leem a mesma regra por caminhos diferentes; a função única evita divergência.

### Proporcionalidade

Pediram consertar os limites do card que aparecem para a receita com o card desligado e explicar os parâmetros com
os termos do card. Proponho uma função de aplicabilidade usada pela elegibilidade, pelo dossiê e pelo popup, e um
mapa de ajuda dos 7 parâmetros no arquivo de ajuda que já existe, renderizado no editor. Nenhum artefato novo além da
função; é do tamanho do pedido porque o mesmo bug aparece em três leitores e precisa de uma regra só.

### Validação

Testes automatizados (Vitest, sem rede) e os gates do projeto (tipos, lint, testes, build) por `task gate`.
Validação manual recomendada no laboratório, por ser mudança de UI (roteiro na seção própria).

### Avaliação

- Planejamento: M, complexidade moderada, dominante acoplamento (a mesma configuração alimenta coorte,
  elegibilidade, dossiê e mapa), perfil geral, effort médio.
- Execução: G (11 arquivos de código), complexidade moderada, dominante acoplamento, perfil geral, effort médio.

### Revisão 1 do plano (17/10/2026, pedido do operador na aprovação)

**O que mudou:** a chave interna `searchRadiusMeters` da receita passa a ser `maxWalkFromStopMeters`, o mesmo nome
do card para a mesma ideia ("não é raio"). Entram `algorithms/operatorRouteAnchors.ts` (só o nome do parâmetro e a
normalização), `algorithms/operatorRouteAnchors.test.ts` e `algorithms/operatorRouteAnchors.md`, e um critério de
aceite.

**Compatibilidade:** as variantes salvas no navegador (v2 a v5) e os manifestos do histórico têm a chave antiga.
`normalizeOperatorRouteAnchorsParameters` troca a chave antiga pela nova na leitura (a nova vence se as duas
existirem). A usam a receita ao executar, o editor ao abrir a variante e o dossiê e o popup ao mostrar os valores
efetivos. Comportamento da receita igual.

**Tamanho:** 14 arquivos de código, ainda coesos (um pedido, a mesma receita); sem divisão.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- **Regra única `groupingLimitsApply`** (`core/grouping.ts`) e o atalho `appliedGroupingLimits(attempt)`
  (`core/eligibility.ts`): com o card desligado, os limites dele não valem para receita que forma as próprias paradas.
  Elegibilidade, dossiê e mapa leem por aí; o `comparisonContext` e a impressão digital do protocolo não mudam, para a
  receita continuar na coorte das individuais.
- **Card ligado não muda nada**: a receita segue julgada pelos limites do card.
- **CLI sem configuração de agrupamento não muda**: o runner resolve o card padrão com `enabled: true` quando há receita
  agrupada, então pela linha de comando a receita continua julgada pelos limites padrão (200 m, 120 m, 15 pacotes).
- **Chave renomeada (revisão 1)**: `searchRadiusMeters` virou `maxWalkFromStopMeters`, o nome do card.
  `normalizeOperatorRouteAnchorsParameters` troca a chave antiga na leitura (a nova vence se houver as duas) e
  `resolveOperatorRouteAnchorsParameters` completa com os padrões; a receita, o editor, o dossiê e o popup usam a mesma
  função. As variantes salvas não são regravadas: a troca acontece ao executar e ao abrir no editor; salvar no editor
  grava só a chave nova.
- **Popup sem comparação ⚠️ para o limite da receita**: ela mede até a frente do endereço, sem o trecho final; o popup
  mede com o trecho final. Comparar daria aviso falso, então o popup só informa o limite.
- **HTML do popup em `labMapPopups.ts`** (fora da lista original do plano): é onde os tooltips são montados; a âncora
  expandida e os pinos dos endereços também deixam de mostrar o raio do card.
- **Dossiê**: lista de limites estourados e a seção da caminhada desde a âncora seguem a regra; a 2.4 ganha a exceção
  com os parâmetros efetivos de cada receita que forma as próprias paradas, pela chave.
- **Ajuda no editor**: rótulo, (?) com `title` (padrão do card) e a chave interna em letra pequena; aviso dos limites do
  card que não se aplicam. A receita ganhou a entrada "Como funciona" que não tinha.

## O que nao foi feito, e por que
- **Funcionamento da receita**: pedido do operador; só o nome da chave mudou.
- **Lista de parâmetros no diálogo "Como funciona"**: o editor já mostra a ajuda de cada um; repetir no diálogo seria
  duplicar texto.
- **Barra de rolagem horizontal no editor**: vem do seletor "Carregar Modelo de Fórmula" (seção de fórmula), já existia
  e não foi tocado.
- **Limite de circuito a pé ou raio em volta da âncora na receita**: mudaria o funcionamento; fica para tarefa própria,
  se o operador quiser.

## Testes de descoberta
- **Expansão da parada**: além do popup da parada, a âncora expandida e os pinos dos endereços mostravam o raio do card
  (`fora do raio de 10 m`). Virou teste em `labMapPopups.test.ts` (âncora expandida com o limite da receita, e o raio do
  card como controle).
- **Evidência sem endereços**: o popup só usa a medida desde a âncora quando a evidência traz os endereços
  (`anchorEvidenceFor`); o primeiro fixture do teste do mapa não trazia e o controle falhou por isso.
- **Clone soma parâmetros**: `cloneRecipe` mistura os parâmetros da origem com os novos, então a chave antiga voltava ao
  salvar uma variante antiga. O editor normaliza depois do clone; o teste confere que a chave antiga some.

## Aprendizados
- O mesmo `comparisonContext.limits` alimenta coorte, elegibilidade, dossiê e mapa; cortar na leitura, com uma regra
  só, evita mexer na comparação entre modalidades.
- Os números do card continuam no estado mesmo com ele desligado; qualquer leitor novo de limites precisa passar por
  `appliedGroupingLimits`.
- O servidor do laboratório num worktree só serve arquivos de dentro dele (`/@fs` fora da raiz dá 403).
- §6 (varredura obrigatória): sem achado de segurança, dado pessoal (só ids, ruas e distâncias), desempenho, requisito
  ausente ou gate que não checa nada.

## Roteiro Sugerido de Validacao Manual (Usuario)
O que já está pronto para testar, no laboratório (`npm run dev:lab` no worktree ou na `main` depois do fechamento):

1. **Ranking com o card desligado**: importe o romaneio de 48 entregas (`06-07-2026.xlsx`) ou o teste E. Ligue o card,
   ponha valores pequenos (ex.: 10, 11, 12, 13) e desligue. Rode as suas variantes da Âncoras na Rota do Operador com o
   A* por tempo. Esperado: "Melhor Agrupada" com a variante de menor tempo, sem "Nenhuma receita agrupada elegível".
2. **Popup**: passe o mouse numa parada agrupada da receita. Esperado: "Distância Máxima a Pé desde a Parada (receita):
   N m …", sem "Raio de agrupamento configurado" nem "acima do limite a pé de 11 m". Dê duplo clique para expandir e
   confira a âncora e os pinos dos endereços (sem "fora do raio").
3. **Dossiê**: baixe o dossiê. Esperado: sem "> limite 11 m" para a receita; na 2.4, a exceção com os parâmetros de cada
   variante, já com `maxWalkFromStopMeters`.
4. **Editor**: abra "Personalizar" numa variante antiga (v2 a v5). Esperado: os 7 parâmetros com nome, (?) com a ajuda e
   a chave pequena; a caminhada máxima aparece com o valor que você tinha posto em `searchRadiusMeters`; o aviso dos
   limites do card. Salve e reabra: o valor continua.
5. **Controle**: ligue o card e rode de novo; a receita volta a ser julgada pelos limites do card.

## Desfecho e Validacao Real
**Comportamento observado no laboratório (IA, 17/10/2026, servidor do worktree):** teste E, A* por tempo, card ligado
com 10/11/12/13 e desligado de novo. A Âncoras na Rota do Operador ficou elegível e venceu a coorte agrupada (937 m,
121 m a pé, 1147,4 s); o balanço individual × agrupada saiu normal (agrupada 15,6% menor). O popup da parada agrupada
mostrou "Distância Máxima a Pé desde a Parada (receita): 60 m pela rede até a frente do endereço, sem o trecho final",
sem o raio de 10 m e sem o aviso de 11 m. O editor mostrou os 7 parâmetros com nome, (?) e chave, e o aviso dos limites
do card.

**Armadilhas:** o servidor do worktree não serve arquivos de fora dele (403 em `/@fs`); os valores do card ficam no
estado com ele desligado, e eram eles que tiravam a receita do ranking.

**Gates** (todos por `task gate`): tipos ✓, lint ✓, testes ✓ (suíte inteira, com `ROUTING_LAB_PYTHON` apontando para o
Python com OR-Tools), build ✓. Vermelho de testes registrado antes da implementação (9 testes novos falhando).

**Validação manual do operador (17/10/2026, romaneio de 48 entregas, A* por tempo, card desligado com 5/6/7/8, tempo de
parada 60 s, variantes v1 e v2):** o popup da parada agrupada e o da âncora expandida mostraram "Distância Máxima a Pé
desde a Parada (receita): 220 m …" (o valor da v2), sem o raio do card; o dossiê saiu sem os limites do card para a
receita, com a exceção da 2.4 listando os parâmetros de cada variante já com `maxWalkFromStopMeters`, e a seção da
caminhada com o limite da receita. Os limites do card deixaram de tirar a receita do ranking.

**O que ainda tirou a receita do ranking nessa rodada, fora do escopo:** o trecho Epitácio Pessoa 854 → Clube dos
Caiçaras (345 m) não tinha caminho na malha do cache do navegador (855 nós) e entrou como estimativa; o perfil estrito
não aceita trecho estimado. Com a malha gerada do extrato OSM local para a área do romaneio (1.465 nós, `lab:malha-local`),
a mesma receita fecha o romaneio sem trecho estimado. Armadilha de ambiente da sessão: a malha fica no IndexedDB por
origem; abrir o laboratório em outra porta (5198) começou sem cache e dependeu da Overpass, que falhava.

```json mentor:memoria
{
  "resultado": "Com o card de agrupamento desligado, os limites dele não valem mais para a receita que forma as próprias paradas (elegibilidade, dossiê e mapa por uma regra só); a chave searchRadiusMeters da Âncoras na Rota do Operador virou maxWalkFromStopMeters, com a antiga aceita na leitura; o editor de variante mostra nome, ajuda e chave de cada parâmetro e a receita ganhou o Como funciona.",
  "aprendizados": [
    "comparisonContext.limits alimenta coorte, elegibilidade, dossiê e mapa; a regra de aplicabilidade fica na leitura (appliedGroupingLimits) para não separar a coorte.",
    "Os números do card ficam no estado com ele desligado; leitor novo de limites precisa passar por appliedGroupingLimits.",
    "cloneRecipe soma os parâmetros da origem: renomear chave exige normalizar depois do clone."
  ],
  "limites_conhecidos": [
    "Com o card ligado, a receita continua julgada pelos limites do card.",
    "Pela CLI sem configuração de agrupamento, o card padrão vale como ligado.",
    "As variantes salvas só trocam a chave quando são reabertas e salvas no editor."
  ]
}
```
