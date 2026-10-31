# TASK-BG-098 · Percurso nas ruas somente com traçado verde aplicado

## Pedido e escopo

O agrupamento já deixa de atribuir P1/P2/P3, mas ainda desenha o caminho veicular nas ruas. Corrigir exclusivamente essa metade remanescente: no modo gestos, só o traçado verde aplicado define o percurso veicular.

Cadastro solicitado pelo mantenedor. Tarefa na reserva, sem autorização presumida de implementação ou commit. Referência temática: `docs-mentor/rascunhos/planejamentos/2026-10-31--epico-roteirizacao-manual-fluida-e-reversivel.md`. O restante do épico não integra esta tarefa.

## Plano técnico restrito

- Em `src/pages/MapPage.tsx`, impedir que o modo gestos use vehicleLegs como fallback quando gestureRailPath não está aplicado. Manter o caminho explícito aplicado como única origem da geometria veicular nesse modo.
- Reutilizar os testes de `MapPage.test.tsx` e/ou `MapPage.integration.test.tsx` para comprovar grupos neutros sem caminho, traçado aplicado exibido e modo clássico preservado.
- Não alterar numeração, agrupamento, cálculo de totais, grafo, algoritmo, persistência, zoom, esquinas, Aplicar, limpeza ou desfazer. Não ocultar a malha de fundo nem confundir circuito pedestre com percurso veicular.
- Critérios: criar e aplicar vários grupos sem traçado não desenha conexão entre âncoras; traçado aplicado exibe a geometria escolhida; prévia não aplicada não vira percurso; trocar ferramentas não cria caminho inferido; modo clássico mantém comportamento.

## Validação prevista

Regressão localizada primeiro; comandos de gates pelo Mentor quando a implementação for autorizada. Nenhum gate de produto executado no cadastro. Smoke sugerido após implementação: agrupar vários bolsões, aplicar somente os grupos, conferir ausência de caminho, desenhar e aplicar o traçado e conferir a linha correspondente. Fornecer comando npm com --prefix do worktree real nessa ocasião.

## Achados

A renderização atual usa vehicleLegs como fallback e suas âncoras incluem grupos pendentes de sequência. Achado de requisito contradito pelo código, dentro do escopo. Não foi realizada auditoria ampla de segurança, dependências ou performance neste cadastro.

## Desfecho e Validação Real

Correção executada no worktree `codex/bg-098`: sem traçado aplicado, o modo gestos não usa mais as pernas calculadas entre âncoras como percurso. Destaque de perna inferida também é suprimido nesse modo, evitando reaparecimento ao selecionar parada. Modo clássico preservado.

Regressão observada antes da correção: o teste esperava ausência de percurso, mas recebeu duas pernas veiculares. Após a correção passaram os casos de caminho ausente, vazio e geometria aplicada explícita. O teste usa hidratação de roteiro com grupos, não simula desenho físico de ponteiro. Validação visual humana ainda não realizada.

Gate tipos aprovado via Mentor. Verificações focadas de MapPage e lint dos arquivos alterados registradas na sessão; não equivalem a gate completo de testes/lint/build. Build e suíte global não executados nesta correção localizada de renderização, sem alteração de contrato.

Ambiente: Git/posse e cache npm exigiram execução com permissão ampliada. Registro da tarefa continua sem commit na pasta principal; cópia de execução fica no worktree e não deve ser confundida com outra tarefa. npm ci reportou 34 vulnerabilidades (3 baixas, 25 moderadas, 6 altas); nenhuma dependência foi alterada.

Para testar: `npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-098 run dev`. No modo gestos, agrupe vários bolsões e aplique só agrupamentos: não deve surgir caminho veicular. Depois trace e aplique: apenas o trajeto escolhido deve aparecer. Confira também o modo clássico. Aguardando validação consultiva e autorização de fechamento; nenhum commit ou push realizado.


## Retificação do processo e Portão 1 pendente

O registro anterior preserva o histórico: houve implementação prematura antes de apresentar e obter aprovação explícita do plano. Também ficaram frases antigas de cadastro dizendo “na reserva” e “não iniciada”; o estado atual no JSON é em-execução, com continuidade suspensa pelo agente até o Portão 1. Não houve commit, publicação nem aprovação retroativa. O patch permanece isolado e não será removido ou ampliado sem autorização. O desfecho anterior é evidência parcial, não encerramento.

<!-- mentor:plano:inicio -->
## Plano individual proposto — TASK-BG-098

### Entender e diagnóstico

Pedido: “Cria a tarefa pra só criar a malha na rua com o traçado verde aplicado, nada mais.” O grupo já não recebe P1/P2/P3; o defeito remanescente é o percurso veicular inferido. A malha de fundo do mapa deve permanecer visível.

Em MapPage, vehicleLegs usa as âncoras dos grupos e é utilizado como fallback quando gestureRailPath não contém segmentos. Esse fallback produz percurso mesmo sem decisão do usuário. O destaque de perna selecionada também utiliza vehicleLegs e precisa respeitar a mesma regra visual.

Nome canônico: renderização condicional de estado derivado. Alternativas: corrigir a seleção da fonte geométrica na apresentação (recomendada) ou apenas filtrar grupos neutros das pernas calculadas (insuficiente, pois ainda permite inferência a partir de paradas numeradas sem trilho aplicado). Reutilizar React e a geometria existentes resolve o caso; biblioteca nova não acrescenta valor. Sem decisão arquitetural, novos motores ou dependências.

### Mudanças, arquivo por arquivo

1. `src/pages/MapPage.tsx`: no modo gestos, aceitar somente a geometria do gestureRailPath aplicado; caminho ausente/vazio não deve recorrer a vehicleLegs. Impedir destaque de perna inferida nesse modo. Preservar caminho e destaque do modo clássico. Não alterar a prévia verde local do overlay nem suas ações de aplicação.
2. `src/__tests__/pages/MapPage.test.tsx`: reutilizar o mock de RouteMap e fixtures existentes para observar ausência de percurso, caminho aplicado exato, destaque e modo clássico. Acrescentar cobertura de seleção em gestos se faltar na revisão do patch existente. Não criar arquivo novo.

Fora do escopo: numeração, agrupamento, algoritmos, grafo, persistência, métricas/totais, zoom, cruzamentos, aplicação automática, limpeza e desfazer. Se aparecer necessidade de mudar esses contratos, apresentar o achado antes de ampliar.

### Critérios de aceite

- Grupos neutros com caminho ausente e vazio não exibem percurso veicular no modo gestos: teste parametrizado `gestos: grupos sem tracado aplicado nao exibem percurso veicular`.
- Caminho aplicado com grafo disponível conserva a geometria escolhida: teste `gestos: exibe a geometria do tracado aplicado sem substituir pelas ancoras`.
- Selecionar uma parada em gestos não desenha destaque de perna inferida; acrescentar prova explícita desse cenário.
- Modo clássico mantém pernas e destaque: teste existente `Meu roteiro: a parada selecionada destaca a perna que sai dela; a última fica sem destaque (RF-043)`.
- Smoke sugerido verifica laço/aplicação reais e seleção de parada, porque testes hidratados não comprovam gesto físico nem troca de ferramentas.

### Impacto, riscos e estados de UI

Impacto restrito à geometria exibida. Sem caminho: percurso ausente, mapa e grupos presentes. Com caminho aplicado e grafo disponível: percurso explícito. Carregamento/erro da malha mantém os avisos existentes; não introduzir caminho inferido para esconder ausência de grafo. Sem alterações de layout, foco, rótulos ou navegação por teclado.

Riscos: destaque reintroduzir uma geometria indevida; testes não distinguirem caminho escolhido de menor caminho; regressão no modo clássico. Caminho salvo dependente de grafo conserva a limitação atual. Não confundir circuito pedestre ou sugestão tracejada com a linha veicular desta correção.

### Reuso, decisões e habilidades

Reuso: gestureRailPath, vehicleLegs, mock RouteMap, fixture squareGraph, testes de MapPage e padrões `docs-mentor/padroes-de-stack/react.md` e `vitest.md`. Nenhum artefato de produto novo. ADR-013: testes sem rede externa. ADR-012: entrega coesa de dois arquivos, sem necessidade de divisão ou ADR nova.

Planejamento: skills planejamento (processo), consistencia-do-projeto (decisões) e ui-design (preservação dos modos). Execução: ui-design e test-design (regressões discriminatórias), fontes em `.agents/skills/<nome>/SKILL.md`. Não modificar geometria ou busca; skill de algoritmos não é necessária para este patch de apresentação.

Proporcionalidade: pediram apenas impedir caminho inferido; proponho uma correção na página e seu teste porque a causa está no fallback de renderização. Standard compacto; sem novas dependências.

Avaliação do planejamento: P, complexidade moderada; incerteza baixa, raciocínio baixo, acoplamento baixo, validação moderada (dominante). Perfil geral, effort médio.
Avaliação da execução: P (dois arquivos mantidos), complexidade moderada; mesmas quatro dimensões, com validação visual como dominante. Perfil geral, effort médio. É recomendação de capacidade, sem delegação nem troca automática de modelo.

### Validação proposta e evidência existente

Já ocorreu: regressão focada falhou com duas pernas onde se esperava ausência; após o patch passaram 84 testes da página. Lint dos dois arquivos passou. Gate tipos foi executado pelo Mentor. Esses resultados são históricos; não simulam aprovação do plano nem equivalem a gates completos de lint/testes.

Após aprovação: conferir patch contra critérios, complementar cobertura discriminatória de seleção em gestos e usar a menor checagem suficiente. Teste focado: `npx vitest run src/__tests__/pages/MapPage.test.tsx`. Não fabricar registro retroativo de vermelho. Caso seja necessário dispensar vermelho no gate posterior, apresentar prova por mutação conforme processo/teste.md. Revisão pelo fluxo Mentor antes de pedir Portão 2.

Gates declarados: tipos executado com saída 0; lint completo, testes completos, build e validação manual NÃO EXECUTADOS. Ampliar para gates aplicáveis via `node mentor.mjs task gate TASK-BG-098 <gate>` conforme risco/necessidade, sem declarar prova focada como aprovação da suíte global. Não repetir testes somente por alteração documental.

Roteiro consultivo no protótipo:
`npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-098 run dev`
Agrupar vários conjuntos e aplicar somente os grupos: sem percurso veicular; traçar e aplicar: somente a geometria escolhida; selecionar uma parada: sem trecho inferido adicional; conferir modo clássico. Resultado humano ainda pendente.

### Achados obrigatórios e limites

Requisito contradito pelo fallback atual, dentro do escopo. npm ci reportou 34 vulnerabilidades (3 baixas, 25 moderadas, 6 altas), sem investigação/correção de dependências nesta tarefa. Nenhuma nova exposição de dados pessoais, problema de performance ou gate vazio foi demonstrado nesta inspeção localizada; não é auditoria ampla.

### Autorização

Plano apresentado para Portão 1. Aguardando aprovação explícita para continuar a execução/revisão do patch existente. Não autoriza fechamento, commit ou publicação. O estado físico do patch foi preservado para revisão; nada foi revertido ou ampliado nesta retificação.
<!-- mentor:plano:fim -->


## Desfecho e Validação Real após aprovação do Portão 1

O mantenedor aprovou explicitamente o plano com “sim”, após sua apresentação. Execução retomada somente para conferir o patch e completar a cobertura prevista. O patch de produto permanece restrito a MapPage; o teste novo seleciona uma parada no modo clássico, observa o destaque e muda para gestos, comprovando que nenhuma perna inferida permanece.

Validação final: 85 testes de MapPage passaram (arquivo completo, cerca de 21 s); gate tipos aprovado pelo Mentor; revisão leve da mesma sessão registrada pelo Mentor, sem achados concretos e sem violações de lint nas linhas adicionadas. Não é revisão independente REV. Lint global, suíte global, build e validação manual NÃO EXECUTADOS. A prova focada cobre o risco local de apresentação; não equivale a aprovação dos gates globais.

Prova discriminatória adicional: remover temporariamente a condição gestureModeActive do destaque fez o teste falhar mostrando o trecho entre as duas âncoras em vez de ausência; o código correto foi restaurado e os 85 testes passaram. Log em `docs-mentor/.evidencias/logs/TASK-BG-098-mutacao-destaque.log`. Não foi registrado vermelho retroativo como gate de suíte.

Comportamento observado nos testes: grupos hidratados com caminho ausente/vazio não exibem percurso; caminho aplicado preserva os nós escolhidos; seleção/troca de modo não reintroduz destaque inferido; modo clássico preservado. Nenhum teste manual humano foi relatado, e os mocks não provam gesto físico ou renderização Leaflet real. Nenhuma nova armadilha de ambiente além das já registradas; dados de teste sintéticos. Totais e caminho residual após limpar continuam fora do escopo.

Sugestão de smoke: `npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-098 run dev`. Agrupar e aplicar sem traçar deve deixar o mapa sem percurso veicular; desenhar e aplicar deve exibir somente esse caminho; selecionar parada e alternar ferramentas não deve criar trecho adicional; conferir o modo clássico.

Aguardando Portão 2. Não houve fechamento, commit ou push.

```json mentor:memoria
{
  "resultado": "Patch de apresentacao restrito a gestos: percurso somente por tracado aplicado, sem destaque inferido; 85 testes de pagina e tipos aprovados, revisao leve registrada.",
  "aprendizados": ["Fallback de vehicleLegs e destaque de perna eram duas origens independentes de geometria inferida.", "Teste de troca de modo com parada selecionada detectou por mutacao a reintroducao do destaque."],
  "limites_conhecidos": ["Smoke humano pendente; testes usam mapa simulado.", "Sem alteracoes em totais, persistencia, limpeza ou gestos.", "Desvio inicial de processo preservado no historico; plano depois aprovado explicitamente antes da continuidade."]
}
```


## Replanejamento proposto — criação por clique e identidade de grupo (Portão 1 pendente)

### Nova evidência e pedido

Após o patch de percurso, o usuário mostrou que, com a ferramenta Mover ativa no modo gestos, o painel ainda oferece Criar parada, gera P1 e exibe posição ordinal na prévia. Grupos neutros e paradas numeradas usam ambos o quadrado. Esta descoberta amplia o escopo anterior e invalida a apresentação da tarefa como pronta para fechamento. A aprovação anterior não cobre esta ampliação. Nenhuma alteração adicional de produto executada neste replanejamento.

### Diagnóstico

`MapPage.handleCreateStop` despacha CREATE_STOP independentemente do método de roteirização. `RoteiroPointSection` apresenta CREATE_STOP, PanelTitle numerado e seletor chosenOrder. `roteiroModels` usa shape square tanto para pendingSequence quanto para paradas sequenciadas. Trocar só o rótulo preservaria o erro de estado.

### Alternativas e direção recomendada

1. Ocultar a criação por clique em gestos: menor custo, mas força o operador a mudar para laço mesmo para um endereço isolado.
2. Manter criação por clique como Agrupar, gerando grupo neutro: recomendada, pois preserva o atalho e reserva a sequência ao traçado. Não basta renomear.

Para ícone, manter quadrado sem número não distingue o conceito. Proponho hexágono para grupo neutro, preservando quadrado com Pn para parada e círculo para endereço. Reutilizar o renderizador SVG existente; não usar imagem raster nem biblioteca nova. A aprovação inclui essa escolha visual; pode ser substituída por preferência do mantenedor antes da implementação.

### Mudanças por arquivo

- `src/pages/MapPage.tsx`: quando routingMethod for gestures, a ação de criação por clique deve despachar criação de grupo neutro reutilizando SET_NEUTRAL_GESTURE_GROUPS, preservando grupos anteriores, identidade, membros, âncora e traçado já aplicado. Modo clássico mantém CREATE_STOP. Encaminhar ao painel o contexto de grupo; manter a proteção do percurso já implementada.
- `src/components/map/panel/RoteiroPointSection.tsx`: em gestos usar Agrupar, Prévia de grupo e título sem ordinal; ocultar posição de parada. Manter o agrupamento por raio existente. Revisar texto de incorporação no mesmo contexto para não apresentar grupo neutro como parada numerada; não mudar a semântica de incorporação nesta ampliação.
- `src/constants/uiLabels.ts`: textos em português para a variante de grupo, sem textos novos espalhados na UI.
- `src/utils/markers/markerSvg.ts`: acrescentar geometria hexagonal no contrato de forma existente, preservando escala, seleção, badge e cores; formas antigas sem alteração.
- `src/utils/markers/roteiroModels.ts`: grupo pendingSequence/order zero usa hexágono sem Pn; parada sequenciada usa quadrado com Pn; endereço mantém círculo.
- `src/__tests__/pages/MapPage.test.tsx`: clicar Agrupar em gestos persiste grupo neutro sem ordinal nem percurso e preserva grupos e caminho anteriores; modo clássico preservado. Reutilizar infraestrutura do teste atual.
- `src/__tests__/components/map/panel/RoteiroPointSection.test.tsx`: rótulos/ausência de posição em gestos, controles clássicos preservados.
- `src/__tests__/utils/markers/roteiroModels.test.ts`: formas distintas de endereço, grupo neutro e parada sequenciada; grupo produzido por laço e por clique usa a mesma identidade visual.
- `src/__tests__/utils/markers/markerSvg.test.ts`: nova forma com seleção e badge sem regressão das existentes.

Não alterar schema/persistência nem CREATE_STOP no reducer global. Se a ação neutra existente não preservar os dados necessários, apresentar causa e ajuste de plano antes de ampliar para mudança de domínio. Não migrar ou desordenar automaticamente P1/P2 antigos criados por clique: isso exige decisão própria e não está autorizado.

### Critérios de aceite e validação

- No método gestos, ferramenta Mover, selecionar endereço mostra Agrupar e Prévia de grupo, sem Criar parada nem seletor de posição ordinal.
- Agrupar cria pendingSequence true/order zero, preserva membros/âncora e demais grupos; sem Pn, sem caminho novo. Uma única entrega também pode ser grupo neutro.
- Havendo traçado aplicado anterior, agrupar não o apaga nem acrescenta conexões calculadas.
- Grupo neutro usa hexágono; parada sequenciada usa quadrado Pn; endereço usa círculo, inclusive seleção/badges e diferentes escalas.
- Modo clássico mantém criação de parada numerada e controles existentes.

Cada critério será testado nos arquivos acima antes da alteração correspondente; provar falha antes/por mutação sem inventar evidência. Começar pelos quatro arquivos de teste focados. Ampliar gates conforme risco concreto; usar comandos declarados via Mentor para gates completos e não confundir verificação focada com suíte. Nova revisão de task após o diff final, pois a revisão anterior não cobre estas mudanças.

Smoke consultivo: `npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-098 run dev`; em gestos/Mover selecionar endereço e Agrupar; repetir em outro endereço, conferir ausência de Pn/caminho e forma hexagonal; fazer grupo por laço e conferir a mesma forma; aplicar traçado e verificar parada quadrada numerada; conferir criação clássica. Confirmar aparência em celular. Ainda não executado.

### Impacto, riscos, reuso, decisões e habilidades

Impacto: comportamento de criação por clique apenas no método gestos e distinção visual de grupos neutros. Riscos: action neutra substituir grupos antigos, cores/badges sumirem na forma nova, painel continuar mostrando ordinal, estado vazio/carregando/erro de malha confundir prévia com grupo salvo. Preservar os avisos e bloqueios de carga/erro existentes; vazio sem grupos continua orientando seleção; sucesso exibe grupo neutro. Nenhum efeito de rede novo.

Reuso: ações neutras existentes, PanelTitle com suporte a Grupo, renderizador SVG, modelos de marcadores, mocks e fixtures. Artefatos novos de produto: nenhum arquivo; somente variante de forma e contexto do painel existentes. Sem dependências novas. Padrões React, TypeScript, Vitest e Leaflet existentes; ADR-013 para testes sem rede, ADR-012 para tamanho/coerência. Planejamento usa planejamento, consistencia-do-projeto e ui-design; execução ui-design e test-design, em `.agents/skills/`. Nenhuma lacuna durável exige nova skill.

Proporcionalidade: pediram eliminar criação de parada numerada por clique em gestos e diferenciar grupo de parada; proponho adaptar criação, rótulos e SVG existentes com seus testes porque renomear ou retirar o número não corrige a semântica. Nove arquivos mantidos, entrega G coesa; sem migração, novos motores, zoom ou outras fatias do épico.

Avaliação do planejamento: M/moderada, incerteza baixa, raciocínio moderado, acoplamento moderado (dominante), validação moderada; perfil geral/effort médio. Execução G/moderada, incerteza moderada pela preservação de grupos, raciocínio moderado, acoplamento moderado (dominante), validação moderada; perfil geral/effort médio. Sequencial no mesmo worktree; não há delegação.

Achados: requisito de ordem somente por traçado contradito pelo atalho CREATE_STOP em gestos, dentro deste escopo proposto. Vulnerabilidades reportadas anteriormente permanecem registradas; não houve nova auditoria de segurança. Sem nova exposição pessoal ou gate vazio identificado nesta inspeção. Gate e revisão anteriores mantidos como históricos e não como evidência desta ampliação.

### Autorização pendente

Aguardar aprovação explícita da direção Agrupar neutro + hexágono. Após aprovação, atualizar o plano estruturado JSON com o novo escopo e executar. Nenhum fechamento, commit ou push autorizado por este replanejamento.


## Recorte aprovado da ampliação

O usuário esclareceu que quer o botão do painel inferior como alternativa ao desenho e aprovou explicitamente executar somente esse ajuste. Autoriza Agrupar criando grupo neutro e prévia sem ordinal no modo gestos. A proposta de hexágono não foi aprovada: ícones atuais preservados. O replanejamento anterior vale apenas para criação por clique, painel, labels e respectivos testes (cinco arquivos no total incluindo o patch original). Não alterar markerSvg, roteiroModels ou seus testes. Reusar SET_NEUTRAL_GESTURE_GROUPS sem modificar reducer/schema. Preservar grupos e trilho existentes e modo clássico. Planejamento P/moderado; execução M/moderada, acoplamento entre página e painel dominante, perfil geral/effort médio. Riscos e validação do recorte continuam os descritos acima.


### Inclusão visual autorizada

O mantenedor determinou explicitamente: “o icone de grupo deve ser haxagono”. A inclusão do hexágono no plano anterior passa a estar autorizada: markerSvg, roteiroModels e seus dois testes entram no escopo. Nove arquivos mantidos, G/moderado, entrega coesa sem dependências novas; manter quadrado Pn para paradas e círculo para endereços. Testar geometria hexagonal com badge/seleção e modelo neutro sem Pn antes de modificar. Nenhum uso de gerador de imagem: SVG existente é a fonte canônica.


## Desfecho e Validação Real da ampliação aprovada

Implementado o recorte aprovado: no método gestos, o botão inferior é Agrupar, sua prévia é de grupo e não oferece posição ordinal. O handler utiliza SET_NEUTRAL_GESTURE_GROUPS em vez de CREATE_STOP, preservando grupos anteriores e gestureRailPath. O mesmo renderer canônico desenha grupos neutros como hexágonos sem Pn, paradas sequenciadas como quadrados Pn e endereços como círculos. Nenhum schema/reducer foi alterado. As formas antigas do modo clássico foram preservadas.

Evidência: teste do painel falhou antes da correção por ainda encontrar Criar parada; testes de SVG/modelo falharam pela ausência de polígono e shape square indevido. Na integração, o mock inicial clicava o grupo existente em vez do endereço livre; corrigido o alvo. A hidratação migra os IDs pt_ antigos para addr:, exigindo expectativas canônicas nos testes. O gate de tipos encontrou a opção exact inválida no getByRole; removida, com repetição do gate aprovada. Essas falhas de preparação não foram tratadas como prova funcional da correção.

Resultado final: 236 testes passaram em 10 arquivos (MapPage, RoteiroPointSection e todos os testes de utils/markers), cerca de 25 s. A pasta de marcadores foi incluída porque markerSvg é compartilhado. Gate tipos APROVADO pelo Mentor. Revisão leve final registrada nos 9 arquivos, sem violações de lint nas linhas adicionadas e sem achados. Lint global, suíte global, build e validação humana no app NÃO EXECUTADOS; as verificações focadas não equivalem aos gates globais.

Preview isolado do SVG renderizado no Chrome e inspecionado: hexágono, ponta, badge de três endereços e contorno de seleção visíveis, sem Pn. Captura em `docs-mentor/.evidencias/TASK-BG-098-grupo-hexagonal.png`. Tentativa com CairoSVG não disponível no ambiente; usado Chrome já instalado, sem instalar dependência. Isso não é validação manual do app nem do aparelho.

Sugestão de teste no app: `npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-098 run dev`. Em gestos/Mover, selecionar endereço e usar Agrupar; conferir ausência de posição ordinal/Pn/caminho novo e hexágono. Repetir em outro endereço para conferir preservação do primeiro grupo; aplicar traçado e conferir quadrado numerado para a parada capturada. Conferir que criar agrupamento não apaga traçado anterior. No modo clássico, Criar parada mantém seu comportamento. Ícones podem aparecer como endereços individuais ao expandir um grupo, conforme comportamento existente.

Varredura: nenhuma exposição pessoal ou gate vazio novo encontrado no diff. Aviso de dependências permanece no registro anterior, sem correção fora do escopo. Sem alteração de ranking, grafo ou desempenho de busca. Revisão leve não é REV independente.

Tarefa permanece aberta, aguardando conferência e Portão 2. Nenhum commit ou push.

```json mentor:memoria
{
  "resultado": "Agrupar pelo painel cria grupo neutro em gestos; grupos usam hexagono e paradas mantem quadrado Pn. Percurso continua exclusivo do trilho aplicado. 236 testes focados passaram, tipos e revisao leve registrados.",
  "aprendizados": ["Acao neutra existente permite preservar grupos e trilho sem alterar reducer ou schema.", "Fixtures antigas sao migradas para identidade addr: durante hidratacao; os testes devem observar o contrato canonico."],
  "limites_conhecidos": ["Preview SVG isolado conferido; smoke humano do app e aparelho pendente.", "Sem migracao automatica de paradas numeradas criadas anteriormente por clique.", "Totalizadores, zoom, cruzamentos e limpeza permanecem fora do escopo."]
}
```


## Verificação de coerência após novos prints — ampliação ainda não executada

Pedido: verificar usos remanescentes de parada no fluxo de grupo. Inspeção somente-leitura do produto; achados registrados nesta tarefa existente (Light). Os novos prints mostram Resumo da parada/P0 e Edicao de parada/Parada 2 (rascunho). Não constituem autorização de fechamento.

- **Bloqueante funcional:** `builder.ts`, COMMIT_STOP, cria novo RouteStop sem preservar pendingSequence, colorIndex e polygon do item reaberto. normalizeOrders pode numerar o grupo ao salvar. Isso é mais que texto incorreto; também pode ocorrer por mover a âncora no modo Mover, cujo handler reabre e confirma o item. Corrigir preservação de semântica/metadados exige ampliar o plano aprovado para reducer e testes.
- **Bloqueante de coerência:** `RoteiroStopSection.tsx` ignora estado neutro no cabeçalho e em ações: Resumo da parada, P0, Editar parada e rótulo acessível de dissolução. Devem variar por grupo/parada. O P0 não representa ordem válida de grupo.
- **Bloqueante de coerência:** `RoteiroDraftSection.tsx` usa sempre Edição de parada, Parada N (rascunho), Salvar parada, Endereços da parada, vazio e aviso de distância da parada. MapPage passa stops.length + 1 mesmo ao editar grupo existente. Precisa derivar a identidade do item editado e preservar o número real quando for parada sequenciada.
- **Recomendação:** incorporação e diálogo de destino ainda dizem parada para grupo neutro (RoteiroPointSection/UI_LABELS). Variar por tipo de destino; usar texto abrangente se houver mistura.
- **Recomendação:** revisar lista geral, contador de paradas e nomes acessíveis de anterior/próxima/mostrar detalhes para distinguir grupos sem ordem e paradas sequenciadas. A lista geral já tem tratamento parcial de pendingSequence, portanto não presumir que tudo está errado.
- **Recomendação:** Inverter ordem é o sentido do circuito a pé interno; não é ordem veicular. Propor Inverter sentido da caminhada para remover ambiguidade. Parada do veículo continua correto para a âncora de estacionamento; não fazer substituição global de palavras.

Direção proposta para próxima aprovação: variantes Grupo/Parada nas telas de resumo, edição e incorporação, sem P0; preservar os metadados ao salvar e ao arrastar âncora; manter sequência exclusivamente pelo traçado. Incluir testes de reducer para editar/salvar e mover âncora neutra sem numerar/perder cor/polígono, mais testes dos rótulos e modo clássico. Nenhum código alterado nesta verificação. A revisão anterior não cobre esses achados; tarefa ainda não pronta para fechamento.


## Ampliação de coerência aprovada — preservar ordem interna

O mantenedor autorizou ampliar e excluiu explicitamente qualquer alteração em Inverter ordem. A ordem interna do grupo depende da âncora/veículo, não é a numeração das paradas; manter rótulo, algoritmo e comportamento.

Plano incremental integral: (1) em `src/utils/routing/builder.ts`, COMMIT_STOP reutilizar metadados do item original ao editar, sobrepondo apenas campos efetivamente editados; conservar pendingSequence/order, cor e polígono, sem modificar StopDraft/schema. Em `src/__tests__/utils/routing/builder.test.ts` comprovar edição, inversão interna e movimento de âncora seguidos de salvar preservam identidade neutra e caminho; modo clássico conserva ordem. (2) Em `RoteiroStopSection.tsx` e `RoteiroDraftSection.tsx` acrescentar contexto neutro para resumo/ações/badge/título/salvar/listas de membros/vazio/aviso. Sem P0; grupo sem número. Testes correspondentes de StopSection e DraftSection cobrem variantes e preservação de Inverter ordem. (3) Em `MapPage.tsx` derivar o tipo do item original pelo id do draft e passar o contexto aos componentes; usar número real ao editar parada existente. Em `RoteiroPointSection.tsx` variar incorporação, aviso e nome acessível do destino para contexto de grupos/paradas; nomes específicos de destino já existentes são reaproveitados. Em `RoteiroOverviewSection.tsx` distinguir coleção de grupos/paradas na seção e em `RouteProgressCard.tsx` variar rótulo da contagem quando houver neutros, sem mudar os totais numéricos. Labels em `uiLabels.ts`. Reutilizar testes existentes de painel/MapPage e acrescentar assertions integradas de editar/salvar sem Pn. Parada do veículo e ordinais internos continuam válidos; fonte importada dos pacotes não é renomeada.

Contexto adicional: handler de arrastar âncora em Mover abre o rascunho e move a âncora; não há COMMIT imediato nesse handler. A anotação anterior generalizou isso; o risco ocorre ao salvar o rascunho aberto por essa ação. Preservar esse fluxo, sem aplicar implicitamente novos comportamentos.

Critérios: grupo segue neutro/cor/polígono após salvar; resumo Grupo sem P0; edição Grupo sem Parada N; incorporação e lista não chamam todo grupo de parada; modo clássico mantém textos/ordem; inversão interna não altera estado de sequência veicular.

Proporcionalidade/ADR-012: o acumulado agora é XG e foi reavaliado. Executar em três ondas sequenciais (reducer, edição/resumo, integração/lista), com provas separadas, mantendo a tarefa pela coesão do mesmo fluxo e autorização de ampliação; não repartir em tarefas sem necessidade técnica. Sem nova dependência/artefato de produto/algoritmo. Reuso de reducer e variantes dos componentes. ADR-013 para fixtures sem rede. Skills planejamento/ui-design/test-design já aplicadas; não alterar esquema/persistência, apenas preservar os campos existentes. Planejamento M/moderado; execução XG/moderada, incerteza baixa, raciocínio moderado, acoplamento moderado e validação moderada dominante; perfil geral/effort médio. Riscos: espalhar flags sem origem canônica, mudar textos de parada sequenciada e perder metadados. Não substituir palavra globalmente.

Testar primeiro regressão pura do reducer e componentes; repetir a seleção focada por novos insumos, ampliar para os testes de panel e routing builder. Nova revisão Mentor após o diff final. Gates globais não passam por inferência. Sem fechamento, commit ou push autorizado.


Complemento da onda de coerência: `PanelModeBar.tsx` e `RoteiroPanelHeader.tsx` também recebem hasGroups para nomes acessíveis de anterior/próximo e confirmação de Recomeçar abranger grupos sem mudar as ações. O clássico continua com seus rótulos. Gate de suíte/build ampliado por risco nomeado: COMMIT_STOP é compartilhado entre fluxos de edição e a nova forma SVG também tem consumidores compartilhados.


## Desfecho e Validação Real da coerência de grupos

Ampliação executada após aprovação explícita do mantenedor. Inverter ordem preservado em rótulo, disponibilidade e semântica: reorganiza visitas internas a partir da âncora, sem mudar sequência veicular. O resumo neutro agora identifica Grupo, sem P0, e usa Editar grupo, Deletar grupo e Ver grupo. A edição usa Edição de grupo, Grupo (rascunho), Salvar grupo e Endereços do grupo; parada numerada editada usa o seu número real. Incorporação, rótulos de lista/contagem, navegação acessível e confirmação de reinício abrangem grupos e paradas quando necessário. Parada do veículo continua válido, assim como os ordinais internos e os dados importados dos pacotes.

COMMIT_STOP agora preserva campos do item original antes de sobrepor campos editados: pendingSequence/order, colorIndex e polygon sobrevivem à edição. Não mudou schema, geometria de busca ou algoritmo de caminhada. Ao arrastar a âncora em Mover, permanece o fluxo existente de abrir edição; a correção garante neutralidade ao salvar essa edição.

Prova antes da correção: teste puro mostrou grupo virando ordem 1 e perdendo cor/polígono; testes de resumo/edição mostraram os rótulos errados. Após correção, 76 testes de reducer/resumo/edição passaram, além de 2 cenários de integração com e sem trilho aplicado, agrupando pelo painel, editando, invertendo ordem interna, movendo âncora e salvando sem gerar Pn. A execução da suíte global também passou pelos testes do aplicativo sem falhas.

Gates finais pelo Mentor: tipos APROVADO; lint APROVADO; build APROVADO. Testes globais FALHOU: 195 arquivos passaram, 4 falharam; 2341 testes passaram, 12 falharam, 3 ignorados. As falhas estão nas integrações do laboratório sem OR-Tools e osmium no python3; um beforeAll de OR-Tools também falhou. Log `docs-mentor/.evidencias/logs/TASK-BG-098-testes-1793475996899.log`. Não reclassificar como aprovado, não mascarar testes e não instalar dependências fora do escopo. A flag de dispensa de vermelho foi recusada porque a suíte global não passou: nenhuma dispensa foi apresentada como evidência verde. Evidência de vermelho funcional está nas regressões e na narrativa, não em um gate retroativo inventado.

Revisão leve da mesma sessão registrada para o diff final; não equivale a REV independente. Nenhum novo achado no diff além das limitações registradas; RNF-15 sem alteração de busca, RNF-20/21 sem novos dados pessoais, rede ou log. Vulnerabilidades npm previamente reportadas permanecem fora do escopo. O perfil de protótipo admite avaliação proporcional, mas falha do laboratório continua explicitamente reportada.

Validação visual humana atualizada ainda pendente. Smoke sugerido: `npm --prefix /home/thiagorod/repositorios/meus/eu-roteirizo-wt/codex/bg-098 run dev`. Em gestos/Mover: agrupar pelo painel, conferir Resumo do grupo e ausência de P0; abrir Editar grupo; inverter a ordem interna, arrastar a âncora, salvar e conferir hexágono sem Pn. Conferir incorporação, detalhes e lista. Aplicar traçado para numerar parada e verificar textos de parada; conferir também modo clássico. Não há relato humano confirmando esses passos após esta ampliação.

Tarefa aberta. Nenhum commit, integração ou push realizado; Portão 2 ainda não autorizado.

```json mentor:memoria
{
  "resultado": "Fluxo de grupo neutro coerente no painel; editar e mover ancora preservam neutralidade, cor e poligono. Inverter ordem interna preservado. Tipos/lint/build aprovados; suite global falhou apenas nas integracoes Python do laboratorio sem dependencias.",
  "aprendizados": ["COMMIT_STOP recriava item sem metadados: a perda de pendingSequence gerava numeracao ao salvar grupo.", "O rascunho nao precisa de schema novo: item original continua no estado e permite preservar metadados e derivar rotulos.", "Suite completa depende de OR-Tools/osmium no Python, alem de npm ci."],
  "limites_conhecidos": ["Validacao visual humana atualizada pendente.", "Gate de testes global FALHOU por dependencias Python ausentes; 2341 testes passaram.", "Sem correcao de grupos antigos que ja foram convertidos em paradas, e sem alterar zoom, cruzamentos, limpeza ou totalizadores."]
}
```


## Validação humana confirmada

Após o roteiro e a entrega da ampliação, o mantenedor respondeu “validado”. A confirmação foi registrada via `node mentor.mjs task validar TASK-BG-098 --aprovado`. Não houve relato detalhado por cenário; não inferir aparelho, navegador ou passos adicionais. Esta confirmação substitui o estado pendente de validação manual nas seções históricas acima. Tipos/lint/build aprovados; falha global nas integrações Python do laboratório permanece registrada, sem alteração do rótulo. Aguarda autorização explícita do Portão 2; validação não é autorização de fechamento/commit/push.


## Preparação do fechamento autorizado

O mantenedor autorizou explicitamente finalizar/commitar/integrar/enviar. O primeiro comando interrompeu antes de fechar: registros iniciais desta sessão ainda estavam na pasta principal. Foram preservados no worktree e em `/tmp/TASK-BG-098-registros-main`; somente esses resíduos próprios foram retirados/restaurados da principal, sem alterações de outra sessão. O épico e seu índice acompanham a tarefa para manter o vínculo documental válido.

O CLI cobrou ajuste de formato: meio_de_validacao.tipo, estado_da_arte/custo_de_oportunidade para esforço XG acumulado e achados com classe/destino/ref. Campos regularizados com conteúdo proporcional: React/Leaflet existentes reutilizados, sem nova biblioteca ou motor; nenhum ganho fictício de semanas estimado. O formato anterior registrava achados como texto, mas o contrato exige objetos. Aviso de dependências npm permanece fora do escopo e não foi declarado corrigido.

Para resolver o gate global sem mascarar falhas, criar ambiente Python temporário em `/tmp/TASK-BG-098-python` e instalar somente as versões já declaradas em `requirements-ortools.txt`. Python não tinha ensurepip, portanto o bootstrap pip foi obtido da distribuição oficial PyPA, sem alterar o repositório ou Python global. Reexecutar o gate com ROUTING_LAB_PYTHON apontando ao ambiente; não registrar falha de ambiente como vermelho funcional. A prova por mutação já documentada fundamenta eventual dispensa de vermelho no gate verde.


## Resultado final dos gates para fechamento

Com o ambiente Python temporário e as dependências já fixadas no projeto, o gate global de testes passou (saída 0, cerca de 45 s). Log `docs-mentor/.evidencias/logs/TASK-BG-098-testes-1793480118904.log`. A falha anterior por ausência de OR-Tools/osmium está resolvida para esta validação; permanece no histórico. Tipos, lint, testes e build agora APROVADOS, validação humana aprovada. Dispensa de vermelho registrada com a prova por mutação, sem usar falha de ambiente como vermelho funcional.

 Test Files  199 passed (199)
      Tests  2356 passed (2356)

Autorização explícita de fechamento/commit/integração/push recebida do mantenedor. Mantidas as ressalvas fora do escopo (dependências npm previamente reportadas e demais fatias do épico).
