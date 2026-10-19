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
