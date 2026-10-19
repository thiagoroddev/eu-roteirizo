# TASK-RF-102 · Régua geodésica interativa no criador de romaneios do Lab

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-18--calibracao-de-tempos-referencia-no-laboratorio
<!-- mentor:plano:inicio sha256="92a9de4be04a6f2171b5efcdbee294277bf0c28433f41e244f4e547251bd20fd" -->

# Épico: Referência temporal medida para calibrar solvers no Laboratório

Status: planejamento aprovado para registro. Este plano não inicia implementação. Cada fatia terá planejamento individual e aprovação antes de execução.

## Problema e propósito

O Laboratório já estima tempos veiculares e permite ajustar suas premissas, mas seus valores padrão são estimativas. Além disso, a referência humana atual é recalculada pelo mesmo avaliador e pelas mesmas premissas da bancada. Ela compara a sequência humana de paradas, mas não é um tempo de percurso medido.

Sem uma observação temporal independente, não há como afirmar o quanto uma previsão do solver se aproxima de um percurso real nem calibrar seus custos com evidência. O objetivo deste épico é permitir construir trechos controlados no mapa, associar tempos medidos a esses percursos e comparar as medições com as estimativas do Laboratório.

Problema de engenharia: calibração e validação de um modelo de tempo de viagem contra observações empíricas. A iniciativa não promete que uma amostra ou um modelo de veículo prove precisão geral.

## Evidências do estado atual

- O motor A* por tempo soma distância sobre velocidade média por classe OSM, custo de conversões e penalidade média por semáforo. Os próprios comentários de providers/timeAwareAStar.ts declaram os padrões como estimativas de partida, não medições.
- A TASK-RF-101 tornou os TimeCosts do A* por tempo ajustáveis e rastreáveis por rodada.
- O criador interativo de romaneios já posiciona pontos no mapa, mas não exibe a distância do cursor ao último ponto criado.
- A inspeção de trecho já exibe distância viária, tempo estimado e, quando disponíveis, parcelas temporais.
- core/referenceEvaluation.ts reavalia a referência humana com o mesmo avaliador da bancada; portanto, essa referência não fornece ground truth temporal independente.
- RF-67 cobre comparação de tentativas com referência visual/humana; RF-69 cobre romaneios fictícios; RF-70 cobre custos de semáforos/travessias; RF-71 inclui Valhalla. Nenhum desses requisitos afirma que o tempo é medido no mundo real.

## Resultado esperado

1. Posicionar pontos de teste com uma régua visível e inequívoca sobre o mapa.
2. Registrar tempos medidos externamente para percursos específicos, sem substituir ou sobrescrever previsões.
3. Comparar apenas medições e previsões compatíveis, apresentando erro em segundos, erro absoluto, erro percentual e síntese agregada quando houver amostras suficientes.
4. Preservar a procedência da previsão, da configuração e da medição para permitir repetição e auditoria.
5. Ao final, decidir com evidência se o modelo atual do Laboratório basta, se merece ajuste de custos ou se há uma lacuna que justifique um simulador em trabalho posterior.

A primeira referência de campo pode usar a Honda CG 160 e piloto de 70 kg mencionados pelo operador. O perfil e as condições efetivas da amostra devem ser identificados; esses valores não serão tratados como parâmetros físicos já medidos.

## Hipótese e recomendação

A hipótese é que os recursos já existentes no Lab sejam suficientes para a primeira régua: cenários no mapa, malha OSM, cálculo de tempo por trecho, custos ajustáveis, inspeção e exportação. Primeiro devemos observar a diferença para tempos medidos. Um simulador agora criaria mais parâmetros e outra previsão sem demonstrar que ela representa melhor a realidade.

A recomendação é acrescentar capacidades ao Laboratório atual. Se medições comparáveis revelarem erro sistemático que os custos existentes não conseguem representar, replanejar. Uma eventual simulação física fica fora deste épico e precisa de uma decisão e planejamento próprios.

## Alternativas consideradas

| Abordagem | Adequação ao objetivo | Custo e limite |
|---|---|---|
| Registrar tempos realmente observados e comparar com o modelo atual | Recomendada: fornece uma referência independente para testar a estimativa e reaproveita o mapa e a inspeção existentes. | Exige medições repetidas e condições identificadas; amostras diferentes de tráfego ou caminho não são diretamente comparáveis. |
| Usar somente os tempos do A* por tempo ou do Valhalla | Serve para comparar previsões e rotas sob configurações conhecidas. | Cada motor continua sendo um modelo; não valida o tempo real de uma moto específica. |
| Criar já um jogo/simulador de física | Pode produzir cenários repetíveis e controlados. | A física e os parâmetros do jogo também precisam de validação; introduz novo motor antes de medir a lacuna do Lab. Deve ser considerado após o diagnóstico empírico. |

A animação do veículo não faz parte do plano: ela não adicionaria evidência temporal independente.

## Contratos comuns entre fatias

- Uma medição observada é dado de referência independente; nunca entra silenciosamente no custo do solver, na fórmula de ranking ou na duração prevista.
- A medição deve se referir a um percurso dirigido e identificável. O comparador só calcula erro quando a geometria ou identidade do caminho puder ser comparada. O mesmo par de pontos com caminhos diferentes não é automaticamente uma amostra equivalente.
- Guardar a duração observada e sua procedência separadas da previsão, do motor de roteamento, do hash/configuração de custos e da geometria do trajeto. Reavaliar o contrato de persistência e exportação ao planejar a fatia B.
- A régua ao vivo mostrará a distância em linha reta do último ponto criado ao cursor. Após o ponto ser confirmado e a rota calculada, a distância pela malha será mostrada separadamente. O sistema não fará chamadas de rede nem repetirá A* em cada movimento do cursor.
- Não haverá trânsito ao vivo. Condições que afetem uma medição podem ser anotadas; medições com caminhos ou condições não comparáveis não serão agregadas como se fossem equivalentes.
- Não definir meta percentual de precisão antes de obter o baseline. Relatar amostras, cobertura e erros sem declarar precisão geral a partir de poucos trechos.

## Reuso no Laboratório

- browser/components/ScenarioCreatorCard.tsx e LaboratoryMap.tsx: criação e exibição dos pontos de teste.
- src/utils/routing/geo.ts: haversine para distância geométrica, se a interface atual continuar compatível.
- browser/components/LegInspector.tsx: distância viária, tempo previsto e parcelas do trecho já são apresentados.
- providers/timeAwareAStar.ts e providers/timeCostSettings.ts: modelo de tempo e configuração já existentes.
- core/manifest.ts, browser/importExport.ts e core/exportReport.ts: identidade de configuração, persistência/intercâmbio e relatório; confirmar compatibilidade ao planejar B e C.
- core/referenceEvaluation.ts: referência humana existente, que deve permanecer conceitualmente distinta da medição real.

## Fatias candidatas

A · Régua de distância no criador de romaneios — planejamento individual detalhado incluído em fatias/a-regua-de-distancia.md.

B · Registro local de tempos observados por percurso — resultado futuro: medições independentes recuperáveis e vinculadas a um caminho identificável. O modelo exato de dados, arquivos e retrocompatibilidade será planejado após A.

C · Comparação de previsões com medições — resultado futuro: erro temporal rastreável por percurso e resumo de calibração sem alterar o ranking dos solvers. Refinar após B com o contrato de dados implementado.

A e B não têm dependência técnica de código entre si; C depende de B. A sequência recomendada é A, B, C por fluxo de uso e prioridade. Não há trabalho paralelo planejado.

## Critérios de saída do épico

- O Lab permite posicionar um segmento de teste e entender a diferença entre distância geométrica e distância viária.
- Uma duração observada pode ser associada ao caminho correspondente sem se misturar ao tempo estimado.
- O Lab apresenta erros de estimativa apenas nas amostras comparáveis, preservando quantidade de amostras, procedência e configuração.
- A revisão final descreve o baseline encontrado e registra uma decisão: manter o modelo, ajustar seus custos numa tarefa futura, ou abrir um planejamento separado para simulação.
- Nenhum critério presume uma precisão numérica sem medições suficientes para sustentá-la.

## Impacto, limites e risco

Escopo de produto restrito a __utilidades-back-office__/routing-lab e aos registros Mentor relacionados. Não alterar src/ do aplicativo, solvers de produção, fórmula operacional, perfil padrão, mapa público nem serviço externo.

Riscos principais: tratar distância em linha reta como distância de rua; medir caminhos diferentes entre o mesmo par; comparar medições sob condições incompatíveis; OSM não conter todos os semáforos; médias atuais por classe não modelarem aceleração/frenagem em trechos curtos; ou interpretar uma amostra como calibração geral. Os rótulos, vínculo de caminho, procedência e cobertura das amostras mitigam esses riscos, mas não eliminam a necessidade de validação humana.

A identidade de caminho e a persistência de medições podem tocar contratos de exportação do Lab. Confirmar impacto antes de B. Não há ADR nova proposta nesta onda; se a solução precisar mudar um contrato compartilhado ou arquitetura além do módulo isolado do Lab, parar e reavaliar em análise de impacto.

## Rastreabilidade e refinamento

RF-67 não cobre medição temporal independente. Antes de abrir a primeira tarefa RF, registrar um requisito específico de calibração por tempo observado ou justificar formalmente outro vínculo válido. Os IDs serão atribuídos pelo Mentor; nenhum ID é reservado ou inventado neste rascunho.

Cada fatia será convertida em tarefa pelo Mentor, com requisitos, arquivos exatos, critérios testáveis, impacto, riscos, reuso, decisões, habilidades e avaliação próprios. Replanejar a fatia seguinte com base no código e nas evidências aprendidas. O plano registrado não autoriza começar implementação automaticamente.

## Proporcionalidade, avaliação e competências

Pediram uma régua para calibrar solvers por referência. Proponho três incrementos porque a interação de posicionamento, o registro de observações e a comparação estatística têm contratos e validações diferentes. O tamanho está proporcional ao objetivo: reaproveita o Lab e deixa simulação como decisão posterior. Construir animação ou simulador agora excederia a evidência disponível.

- Planejamento geral: carga M; complexidade moderada; dimensão dominante incerteza, pela falta de amostras temporais reais; perfil geral; effort médio.
- Execução do épico: carga G dividida em três fatias; complexidade alta; dimensão dominante validação_discriminatoria, pois uma comparação justa depende de geometria e procedência compatíveis; perfil avançado; effort alto.
- Competências previstas: planejamento do Mentor; UI de mapa para A; modelagem de dados e persistência local para B; desenho de testes e métricas para C. Reutilizar .mentor/skills/ui-design, .mentor/skills/data-modeling e .mentor/skills/test-design conforme o escopo refinado de cada tarefa.
- Nenhuma dependência externa nova nesta onda.

## Próximo passo

Planejar e abrir somente a fatia A. Antes de executar, revisar o plano individual no Portão 1. Depois de A concluída, planejar B com a implementação observada. C permanece em alto nível até o contrato de medições existir.

<!-- mentor:plano:fim -->

## Plano individual detalhado da Fatia A

Documento de origem integral: `docs-mentor/rascunhos/planejamentos/2026-10-18--calibracao-de-tempos-referencia-no-laboratorio/fatias/a-regua-de-distancia.md`.

# Fatia A — Régua de distância no criador de romaneios

## Objetivo

Ao preparar um romaneio fictício no mapa, exibir a distância entre o último ponto criado e o cursor para facilitar a construção de trechos de controle. Distinguir a distância geométrica da distância pela malha que o Lab calcula depois de confirmar o ponto e calcular a rota.

## Estado atual observado

- LaboratoryMap.tsx recebe cliques do mapa e adiciona o ponto sequencial.
- ScenarioCreatorCard.tsx exibe coordenadas e dados do ponto selecionado; não recebe uma distância de prévia.
- A distância viária final e o tempo estimado aparecem no LegInspector.tsx depois que a tentativa de rota existe.
- A geometria e o grafo de ruas são tratados pelos provedores existentes; movimento do cursor não deve disparar rede nem executar buscas repetidas.

## Mudanças candidatas, a confirmar no plano individual

- ScenarioCreatorCard.tsx: incluir controle/instrução acessível para a régua e um rótulo de distância legível, indicando distância em linha reta.
- LaboratoryMap.tsx: observar movimento do cursor em modo de criação e desenhar a linha de prévia entre o último ponto e o cursor; atualizar a distância geométrica em metros.
- LaboratoryPage.tsx: passar ao card/mapa o ponto de origem da medição e o valor prévio, sem acoplar a régua ao estado de execução do solver.
- browser/labels.ts: adicionar os rótulos de interface em português no catálogo central, se necessário.
- ScenarioCreatorCard.test.tsx, LaboratoryMap.test.tsx e LaboratoryPage.test.tsx: cobrir estado sem origem, atualização da prévia, remoção/seleção de pontos e clique que confirma ponto.
- Nenhum módulo de simulação, serviço externo ou chamada de rede nova.

A lista final de arquivos deve ser confirmada ao abrir a tarefa, porque o estado pode mudar enquanto o plano aguarda execução.

## Critérios de aceite

1. Sem pontos criados, a régua não apresenta distância; a partir do primeiro ponto, usa o último ponto criado como origem.
2. Com ao menos um ponto, mover o cursor mostra a distância geométrica desde o último ponto criado, atualizada durante o movimento.
3. A legenda deixa explícito que essa prévia é em linha reta, não o caminho da rua.
4. Confirmar o próximo ponto não gera paradas extras por eventos do mouse e torna esse ponto a nova origem da régua.
5. Depois que o Lab calcula a rota, a distância viária continua identificável separadamente na inspeção de trecho.
6. Trocar a seleção, apagar o último ponto, limpar ou cancelar a criação não deixa distância obsoleta na tela.
7. Nenhuma chamada de rede ou busca A* é disparada por movimento do cursor.

Testes automatizados candidatos: testes de componente e integração nos arquivos ScenarioCreatorCard.test.tsx, LaboratoryMap.test.tsx e LaboratoryPage.test.tsx. No plano individual, nomear os casos e o comando focal exato usando o gate declarado pelo projeto.

## Impacto e riscos

A alteração é aditiva e isolada ao criador do Lab. Não altera geometria salva, rede viária, cálculo de rota, custos ou resultado dos solvers.

Riscos: confundir distância em linha reta com distância viária; mousemove conflitar com arraste/pan do mapa; evento de clique duplicar ponto; toque em tela pequena não ter fluxo equivalente ao mouse. O rótulo explícito, modo de interação claro e roteiro manual em navegador/tela de toque precisam cobrir essas bordas. Validação manual é obrigatória para uma mudança de interação com mapa.

Limite intencional: a régua em movimento não calcula percurso pela malha. A distância de rua só é mostrada depois da confirmação do ponto e do cálculo normal da rota. Se a evidência de uso demonstrar que é indispensável prever distância viária antes de confirmar, replanejar como diferença material; não forçar cálculos de rota em cada movimento do cursor.

## Reuso

- Leaflet e os handlers já usados em LaboratoryMap.tsx.
- Coordenadas e helper haversine existente em src/utils/routing/geo.ts, confirmando sua assinatura antes de implementar.
- Componentes shadcn já usados pelo ScenarioCreatorCard.
- Rota e distância viária já apresentados no LegInspector.

## Decisões aplicáveis

- `.mentor/processos/laboratorio.md`: manter o código deste incremento dentro do módulo do Lab; não alterar o produto fora dele.
- `docs-mentor/padroes-de-stack/leaflet.md`: reutilizar a integração de Leaflet já existente.
- ADR-013: os testes automatizados não acessam serviços de rede externos; esta prévia não faz chamadas de roteamento.
- A régua geométrica é apoio visual temporário e não substitui evidência OSM nem muda o contrato de roteamento.
- Sem nova dependência e sem nova ADR nesta fatia, salvo descoberta de mudança de arquitetura.

## Validação

- Testes de unidade/componente nos casos acima.
- Gate de tipos e lint declarados no contexto do projeto.
- Validação manual em navegador: criar dois ou mais pontos, mover cursor, confirmar ponto, navegar/remover pontos e conferir que a medida muda de origem.
- Validar fluxo de toque em tela mobile/tablet; conferir que pan/zoom e criação continuam previsíveis.
- Não rodar gates nesta etapa de planejamento; serão executados ao implementar a tarefa aprovada.

## Proporcionalidade e avaliação

Pediram uma régua para controlar a separação dos pontos. Proponho uma prévia geométrica, com caminho viário mostrado pelo fluxo de cálculo já existente, porque uma busca de rota em cada movimento do cursor seria mais cara e poderia depender de malha ainda não carregada. A solução permanece localizada no criador e não cria um simulador.

- Planejamento individual: carga P; complexidade moderada; dimensão dominante acoplamento da interação com eventos do Leaflet; perfil geral; effort médio.
- Execução: carga M; complexidade moderada; dimensão dominante validação_discriminatoria devido a gestos, mouse e toque; perfil geral; effort médio.
- Habilidades: ui-design e test-design para execução; reutilizar Leaflet e os padrões atuais do Lab.

## Contrato executável da TASK-RF-102

### Arquivos confirmados

- `__utilidades-back-office__/routing-lab/browser/components/ScenarioCreatorCard.tsx` — controle acessível e leitura identificada como distância em linha reta.
- `__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx` — handler do cursor e linha temporária em camada separada.
- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` — estado e origem derivada do último ponto criado, não do ponto selecionado.
- `__utilidades-back-office__/routing-lab/browser/labels.ts` — texto centralizado do controle e da leitura.
- `ScenarioCreatorCard.test.tsx`, `LaboratoryMap.test.tsx` e `LaboratoryPage.test.tsx` nos diretórios acima — testes de UI, eventos Leaflet e integração do estado.

### Comportamento fechado

Um ponto já é uma origem válida. Com a régua ligada, pressionar o botão direito inicia a medição; o arrasto atualiza, via Haversine local, uma polilinha temporária e a leitura arredondada em metros. Soltar o botão encerra o movimento e mantém a última leitura. O menu de contexto do navegador é suprimido no mapa enquanto a régua está ligada. O ponto selecionado não troca a origem; criar outro ponto pelo clique normal move a origem para esse novo ponto, sem criar parada extra. Desativar, remover o último ponto, limpar ou cancelar apaga leitura e linha. A distância em linha reta permanece distinta da distância viária que aparece depois no fluxo normal de cálculo/Inspeção de trecho.

O handler não chama A*, Valhalla, OSRM, rede ou qualquer executor de rota. A camada da régua não é limpa junto com a camada de marcadores em cada redesenho normal do mapa; a leitura React só é atualizada quando o metro arredondado muda. A polilinha acompanha os eventos `pointermove`; não foi adicionado throttling por `requestAnimationFrame`, pois os gates e a validação manual não indicaram atraso perceptível. O efeito de criação só chama `fitBounds` quando a lista/posição dos pontos muda, preservando o zoom manual durante a medição e ao ligar/desligar a régua. O evento de ponteiro não usa `preventDefault`; somente `contextmenu` é prevenido durante o modo da régua.

### Testes e validação

- `ScenarioCreatorCard.test.tsx`: controle alternável, leitura explicitamente em linha reta e estado sem origem.
- `LaboratoryMap.test.tsx`: botão direito e arrasto atualizam a distância a partir do último ponto; menu de contexto é suprimido; `pointermove` não adiciona ponto nem solicita roteamento/rede; zoom permanece estável; listener e linha são limpos.
- `LaboratoryPage.test.tsx`: a origem segue a ordem de criação embora outro ponto esteja selecionado; novo clique desloca a origem; desligar, remover, limpar e cancelar eliminam estado obsoleto.
- TDD do projeto: criar/assertar os casos primeiro, registrar o teste focal vermelho, implementar e observar verde; depois executar gates declarados.
- Validação humana de UI obrigatória: navegador e viewport/tela touch disponíveis; conferir movimento, pan/zoom, clique único, seleção antiga, novo ponto e todas as formas de limpeza.

### Limites da fatia

Esta entrega posiciona pontos com uma distância geométrica controlável para preparar amostras. Não grava tempo observado, não calcula o tempo real de uma moto, não altera o solver, não mede rota pela rua durante o movimento e não inclui animação ou simulador. Essas decisões ficam para as fatias seguintes e para o resultado das medições.

## Desfecho e Validação Real

A fatia A foi implementada no Laboratório existente. A régua mede em linha reta do último ponto criado ao cursor durante o arrasto com o botão direito; ao soltar, conserva a leitura, e o menu do navegador não abre sobre o mapa enquanto a ferramenta está ativa. A distância viária e o tempo calculado continuam no fluxo normal de inspeção de trecho. Nenhuma rota ou chamada de rede é executada pelo gesto.

O reenquadramento automático era acionado por rerenders do mapa durante as atualizações da régua. A correção atrela `fitBounds` a mudanças reais nos pontos criados, evitando saltos de zoom durante a medição e ao desligar a ferramenta. O teste integrado teve de simular o botão direito após trocar a origem porque a medição agora começa por pressão, e não por movimento livre do cursor.

O gate de testes foi observado vermelho antes da implementação das regressões e todos os gates finais passaram: testes, tipos, lint e build. A revisão leve do Mentor foi registrada sem achados. Em verificação local no navegador, um clique direito atualizou a leitura para 72 m sem mostrar o menu de contexto; em seguida, o usuário confirmou a validação manual da interação final e do zoom: “tudo ok validado”.

Não foram incluídos registro de tempos observados, calibração dos solvers, animação ou simulador. A régua apenas ajuda a construir trechos controlados; a suficiência do modelo temporal continuará sendo avaliada com medições nas próximas fatias do épico. As atualizações da linha acompanham `pointermove` sem `requestAnimationFrame`; a leitura de estado só muda por metro arredondado, e não se observou lentidão na validação executada.

```json mentor:memoria
{
  "resultado": "A régua geodésica da TASK-RF-102 foi implementada e validada no Laboratório: arrasto com botão direito mede desde o último ponto criado, suprime o menu de contexto, mantém a leitura ao soltar e preserva o zoom manual.",
  "aprendizados": [
    "Atualizações de interação no mapa não devem reenquadrar os pontos em todo rerender; o fitBounds precisa depender de mudanças reais na geometria criada.",
    "A distância em linha reta é útil para posicionar amostras controladas, mas deve permanecer identificada separadamente da distância viária e do tempo calculado pela rota.",
    "A validação manual do usuário confirmou a interação e o comportamento do zoom depois dos gates automatizados e da inspeção local no navegador."
  ],
  "limites_conhecidos": [
    "A régua mede distância geodésica, não o percurso na malha viária; a distância de rua continua disponível após o cálculo normal da rota.",
    "Esta fatia não grava tempos observados nem calibra a fórmula temporal dos solvers; essa suficiência depende das próximas medições planejadas no épico.",
    "A linha visual atualiza em pointermove sem requestAnimationFrame; não se observou lentidão na validação realizada, mas dispositivos menos capazes podem justificar nova avaliação."
  ]
}
```
