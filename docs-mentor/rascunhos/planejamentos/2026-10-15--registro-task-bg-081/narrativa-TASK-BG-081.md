> Arquivo histórico da TASK-BG-081 (Codex), preservado sem alterações de conteúdo em 15/10/2026. Os links locais viraram texto porque os arquivos de origem foram descartados. O resumo e o destino de cada ideia estão no `README.md` desta pasta.

# TASK-BG-081 · Laboratório: agrupar endereços dinamicamente pelo custo da rota

## Plano técnico aprovado

### Problema e hipótese

O agrupamento prévio escolhe grupos antes de conhecer a rota, enquanto uma receita classificada como agrupada não recebe a sequência individual quando o agrupamento está desligado. Isso impede testar a hipótese do operador: ao chegar a uma entrega, agrupar uma candidata vizinha somente quando o circuito a pé custa menos que dirigir até ela, levando em conta a rota inteira e a possibilidade de o veículo passar naquela rua mais adiante.

A receita nova será selecionável no modo individual, receberá os endereços crus, sequenciará com uma receita existente e produzirá uma saída agrupada. O agrupador iniciará com uma parada por endereço. Para cada inclusão candidata, comparará dois contrafactuais completos: manter a parada veicular independente em sua melhor âncora, ou removê-la e incluí-la no circuito a pé de uma parada existente, procurando âncoras nos segmentos dirigíveis próximos. A comparação usa tempo de veículo + caminhada + atendimento + sobrecarga de paradas. A sobrecarga padrão de 30 segundos representa 15 segundos para sair e 15 para parar. Só aceita redução estrita; empate mantém a parada independente.

As âncoras serão amostradas aproximadamente a cada 10 m sobre segmentos de via dirigíveis. A caminhada será calculada pela malha pedestre, independente da mão da via, com limite inicial de 40 m por endereço e respeito aos limites de circuito/pacotes configurados. Cada hipótese recalcula a rota dirigida completa, incluindo endpoints e retorno à origem, para detectar se uma perna futura já atravessaria aquela rua. Após aceitar uma inclusão, a busca reavalia as candidatas restantes sobre a rota atualizada.

### Arquivos e responsabilidades

- `__utilidades-back-office__/routing-lab/algorithms/dynamicGrouping.ts`: criar/refinar a busca local de agrupamento e âncoras; reutilizar `generateAnchorAlternatives`, `evaluateGroupedSolution`, `createSingletonStops`, `BudgetController`, `LocalRoadProvider` e `LocalWalkingProvider`. O limite de avaliações e o orçamento da receita devem ser respeitados.
- `__utilidades-back-office__/routing-lab/algorithms/dynamicGrouping.test.ts`: grafos sintéticos dirigidos e provedores determinísticos para comparar caso positivo, custo de caminhada maior, empate, passagem futura pela rua, desconexão, endpoints aberto/retorno, mão única e conservação de ordem/pacotes.
- `__utilidades-back-office__/routing-lab/algorithms/refineAnchors.ts` e `refineAnchors.test.ts`: preservar o estágio opcional de refinamento de âncoras da receita OR-Tools como controle separado da nova receita dinâmica.
- `__utilidades-back-office__/routing-lab/core/capabilities.ts` e `core/capabilities.test.ts`: declarar a capacidade dinâmica como compatível com entrada individual/crua; rejeitar sua utilização como entrada já pré-agrupada.
- `__utilidades-back-office__/routing-lab/core/executionConfiguration.ts`: aceitar e preservar a nova modalidade dinâmica em configurações serializadas do laboratório.
- `__utilidades-back-office__/routing-lab/core/registry.ts` e `core/registry.test.ts`: registrar a nova receita e seus estágios/parâmetros; manter `ortools-grouped-anchor-refined-v1` disponível como controle comparativo.
- `__utilidades-back-office__/routing-lab/core/runner.ts` e `core/runner.test.ts`: não executar agrupamento prévio para a receita dinâmica; fornecer matriz de endereços, executar a etapa dinâmica depois do sequenciamento e avaliar/gravar as paradas finais como saída agrupada. Preservar tempos de veículo e caminhada separadamente em `LabRunAttempt`; manter o refinamento local da variante OR-Tools.
- `__utilidades-back-office__/routing-lab/providers/localRoadProvider.ts`: expor ao laboratório o grafo dirigido local usado para amostrar candidatos de âncora.
- `__utilidades-back-office__/routing-lab/core/categorization.ts` e `core/categorization.test.ts`: classificar snapshots dinâmicos sem metadado de execução como saídas agrupadas, mantendo `executionMode` como fonte primária.
- `docs-mentor/tarefas/abertas/TASK-BG-081.json` e `.md`: guardar critérios, escopo, decisão, validação e memória desta tarefa.

### Alternativas avaliadas

1. Modelar ordem, atribuição a grupos e seleção de âncoras juntas como problema de localização e roteamento. Pode representar a decisão global, mas exigiria restrições para escolher exatamente uma âncora por grupo, conectividade e circuito pedestre; complexidade alta para a primeira prova.
2. Usar OR-Tools ou VROOM para obter ordem veicular e fazer inserções locais com o custo da rota inteira. É a alternativa escolhida: reutiliza infraestrutura existente, compara a passagem futura do veículo e não adiciona dependência, embora possa ficar em ótimo local.

OR-Tools documenta visitas opcionais com penalidades, mas isso, sozinho, não expressa uma escolha exatamente-uma-âncora por parada nem o circuito a pé. VROOM cobre problemas de roteamento veicular e viagens abertas, mas também exige uma camada específica para o custo pedestre. Referências: [OR-Tools: visitas opcionais e penalidades](https://developers.google.com/optimization/routing/penalties), [VROOM](https://github.com/VROOM-Project/vroom) e [estudo de otimização de rota com pontos de embarque/desembarque e caminhada](https://www.sciencedirect.com/org/science/article/pii/S1547245022003693). Não há dependência nova; o OR-Tools segue como controle e sua remoção condicional só será considerada após a comparação da receita nova.

### Critérios de aceite

1. A nova receita é selecionável com o agrupamento prévio desligado, recebe endereços crus e produz uma tentativa agrupada.
2. A inclusão reduz estritamente o tempo total modelado da rota inteira — veículo, caminhada, atendimento e 30 s por parada — e empate mantém a parada independente.
3. Âncoras vêm de segmentos dirigíveis e são validadas pela malha pedestre por endereço; mão única, desconexão e endpoints são respeitados.
4. Ordem relativa, endereços únicos e todos os pacotes são conservados; tempos de veículo e caminhada seguem separados; a variante OR-Tools existente permanece disponível como controle.

### Impacto, limites e validação

A mudança fica no laboratório; não altera API, persistência ou cálculo do produto e não adiciona dependências. A busca mantém a ordem-base fixa, é local e limitada por orçamento, portanto não promete ótimo global. O A* respeita a direção codificada no OSM; conectividade da malha não comprova estacionamento legal nem acessibilidade das calçadas. Os tempos permanecem estimativas.

Os testes usam grafos sintéticos, sem rede. Depois da integração, a conferência manual consultiva será comparar, no mesmo romaneio de teste, endpoints, motor e premissas, a receita de ordem individual com a receita dinâmica; verificar no mapa a âncora escolhida, o percurso veicular e o circuito a pé, especialmente o endereço que a rota visitaria de qualquer forma numa perna futura.

## Decisoes tomadas

- A receita nova entra no catálogo como capacidade `dynamic`: fica compatível com a seleção individual quando o agrupamento prévio está desligado, mas a tentativa é classificada como saída agrupada.
- O nearest neighbor sequencia os endereços crus; depois o agrupador compara a rota completa com a candidata como parada própria e como membro de um grupo. Mantive a ordem dos endereços e dos grupos.
- A busca usa candidatos a cada 10 m em trechos dirigíveis, até 40 m de caminhada por endereço, e aceita somente melhoria estrita em veículo + caminhada + atendimento + overhead de paradas.
- A variante OR-Tools com refinamento permanece no catálogo como controle. Ainda não houve comparação manual da receita dinâmica com esse controle que justifique removê-la.

## O que nao foi feito, e por que

- Não foi feita otimização conjunta global de sequência, grupos e âncoras; a busca local mantém a sequência base e pode ficar em ótimo local.
- Não há confirmação de estacionamento legal ou acessibilidade de calçadas. A malha OSM e os tempos continuam estimativas.
- A comparação do romaneio no mapa ainda aguarda validação manual; por isso a tarefa permanece aberta.

## Testes de descoberta

- A ordem dos membros de uma parada podia inverter quando todos os custos empatavam; a receita agora conserva a ordem da sequência ao formar o circuito.
- A rota futura pode já passar pelo endereço candidato, caso em que o custo contrafactual completo mantém a parada separada.
- Cobertos também mão única, empate, desconexão pedestre, rota aberta e retorno à origem.
- A triagem de candidatas comparava o endereço vizinho com a âncora atual do grupo. Isso descartava endereços que ficam a mais de 40 m dela mesmo quando uma âncora comum no meio da rua mantém cada caminhada dentro de 40 m. A triagem agora procura cobertura por uma âncora viária comum e deixa a avaliação pedestre/veicular validar o candidato.
- O teste discriminatório usa dois endereços a 70 m, com âncoras comuns no intervalo de 30–40 m, e confirma a inclusão somente quando o contrafactual da rota melhora.

## Aprendizados

- Uma distância geométrica pequena ou uma vizinhança pedestre não basta para decidir agrupamento: a rota veicular futura e o overhead da parada alteram o contrafactual.
- A saída dinâmica precisa ser tratada como agrupada só depois do sequenciamento; se o runner criar paradas antes, volta a interferência que motivou a tarefa.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. No laboratório de roteirização, carregue `romaneio-teste-dificil-grupo-10-paradas.xlsx` com o cenário `2026-10-12-TEST-COPACABANA.json`, mantenha o motor local A* e confira se a malha OSM está carregada.
2. Desative o agrupamento inicial para que a entrada permaneça individual e selecione **Agrupamento Dinâmico por Custo de Rota** no seletor de receitas individuais.
3. Para isolar o efeito do agrupamento, rode também **Vizinho Mais Próximo** com o agrupamento desligado. Essa é a mesma sequência base usada pela receita dinâmica; mantenha cenário, motor, endpoints e premissas iguais. OR-Tools e Inserção Mais Econômica podem ser comparados como contexto, mas mudam também o sequenciador.
4. No mapa, confira cada parada criada: a âncora azul do veículo, o caminho dirigido de carro e o circuito a pé para todos os endereços da parada. Observe especialmente o endereço cuja rua já aparece em uma perna futura.
5. Compare os tempos de veículo e caminhada separados e o total modelado. Verifique se a caminhada ficou dentro do limite configurado e se todos os endereços e pacotes continuam presentes.

Pontos de atenção: a busca mantém a sequência base, empates preservam paradas separadas, o limite inicial é 40 m por endereço, e os candidatos vêm dos trechos dirigíveis disponíveis no grafo local. A inspeção no mapa continua necessária para julgar a posição de parada no contexto real.

## Desfecho e Validacao Real

Primeira rodada manual, antes da correção: o relatório registrou 9 paradas dinâmicas, 2,92 km de veículo, 134 m de caminhada e 29 min 59 s; o Vizinho Mais Próximo individual teve 10 paradas, 4,29 km de veículo, 34 m de caminhada e 31 min 08 s. A referência humana teve 7 paradas, 1,27 km de veículo, 306 m de caminhada e 28 min 52 s. O operador observou agrupamentos em algumas esquinas, outros esperados ausentes e sequência veicular inferior à rota humana; relatou também que a parada #9 deveria ocupar a posição da #5. O relatório agregado não inclui a lista de membros por parada, então não permite atribuir com certeza essa troca específica ao filtro encontrado.

Diagnóstico e correção: a busca rejeitava uma candidata antes de experimentar âncoras comuns quando a distância dela à âncora atual passava de 40 m. O teste novo reproduziu esse falso negativo com endereços a 70 m e uma âncora intermediária válida; falhou antes da mudança e passou depois. A receita continua mantendo a sequência do Vizinho Mais Próximo: a correção amplia a descoberta de grupos viáveis, mas não promete reotimizar a ordem global da rota.

Validação automatizada após a correção: teste focado `dynamicGrouping.test.ts` aprovado (7/7); gates de tipos, lint e build aprovados. A suíte completa registrou 2.037 testes aprovados, 7 falhas e 3 ignorados. As 7 falhas seguem restritas aos testes bridge/spike OR-Tools, cuja biblioteca Python não está instalada neste ambiente. Naquele registro, a validação manual pós-correção ainda estava pendente; a nova rodada manual é documentada abaixo. A tarefa permanece aberta, sem fechamento ou commit.

Nova rodada manual recebida: `run_2026-10-12T23-02-06-943Z` (romaneio de 10 entregas, A*, rota aberta). A receita dinâmica marcou 9 paradas, 2,92 km de veículo, 134 m a pé e 29min59s; a referência humana marcou 7 paradas, 1,27 km de veículo, 306 m a pé e 28min52s. O score ponderado ficou quase empatado (1847,21 contra 1841,96; +0,3%), mas o tempo total modelado sem ponderação foi 67 s maior na dinâmica: a caminhada caiu 124 s, enquanto o veículo aumentou cerca de 131 s e duas paradas acrescentaram 60 s de overhead. Portanto, o score quase empatado não significa menor tempo operacional.

As imagens confirmam a diferença de sequência/quantidade de paradas, mas o dossiê detalha o itinerário da referência humana, não os membros e a ordem produzidos pela receita dinâmica. Assim, não é possível identificar pelo relatório qual agrupamento individual foi aceito ou rejeitado. A implementação registrada em `registry.ts` usa somente `nearest-neighbor-road-v1` para sequenciar uma única ordem; `dynamicGrouping.ts` mantém essa ordem e só muda membros/âncoras. Logo, a parada que aparece na posição 9 não pode ser movida para a posição 5 por esta receita. Isso é uma limitação explícita do plano atual, não algo que a correção do filtro de âncoras resolva. A rodada também não traz um resultado elegível do Vizinho Mais Próximo individual para isolar o efeito do agrupamento: OR-Tools retornou rota vazia e foi excluído por cobertura incompleta. O relatório não registra hash/build do algoritmo executado, nem exporta a sequência dinâmica detalhada; esses dados devem ser incluídos numa próxima comparação discriminatória.

## Replanejamento — parâmetros próprios da receita dinâmica

Pedido adicional do usuário: disponibilizar na personalização da receita o raio para procurar entregas candidatas e o limite de caminhada quando uma entrega permanece em parada individual. A resposta à pergunta de esclarecimento escolheu **raio de busca (150 m) + caminhada individual**, com a caminhada agrupada mantida em 40 m.

Contrato implementado:

- `searchRadiusMeters`, padrão 150 m: distância geográfica em linha reta da entrega candidata ao membro mais próximo do grupo atual. Ela limita quais entregas são avaliadas como vizinhas, sem considerar mão da via; a validação posterior usa os caminhos pedestres/veiculares reais.
- `maxIndividualWalkMeters`, padrão 40 m: caminhada máxima pela malha entre a âncora e o endereço quando ele permanece em parada individual; esse mesmo valor limita a geração de alternativas de âncora individual.
- A caminhada de cada endereço em uma parada agrupada continua limitada internamente a 40 m. Aumentar o raio de busca não aumenta esse limite.
- Os dois parâmetros são salvos na própria variante da receita e prevalecem sobre os parâmetros declarativos do estágio e os limites globais de caminhada individual. Os limites globais restantes de pacotes e circuito continuam aplicáveis.

Arquivos deste replanejamento: `algorithms/dynamicGrouping.ts` aplica a triagem geométrica antes do contrafactual; `algorithms/dynamicGrouping.test.ts` cobre raio menor/maior, caminhada individual, limite de grupo e independência dos limites globais; `core/registry.ts` declara os padrões; `core/runner.ts` mescla estágio e parâmetros da receita com precedência da receita; `core/runner.test.ts` confirma o snapshot dos parâmetros; `browser/components/RecipeEditorModal.tsx`, `browser/labels.ts` e `browser/components/RecipeEditorModal.test.tsx` exibem, validam e salvam os campos; `core/registry.test.ts` protege os padrões e o limite agrupado.

Critério adicional: ao personalizar a receita dinâmica, o usuário edita e salva o raio de busca e a caminhada individual; uma candidata fora do raio configurado não é agrupada, uma dentro dele ainda precisa passar no contrafactual completo, e o teto de caminhada dos grupos permanece em 40 m. Nenhuma dependência ou API nova.

## Desfecho e Validação Real — replanejamento dos parâmetros

O código apresenta valores padrão próprios de 150 m para o raio geométrico da busca de candidatas e 40 m para a caminhada máxima de uma parada individual. O agrupamento mantém o teto de 40 m por endereço e exige melhoria estrita do tempo completo como antes. Os campos são validados como inteiros positivos e são preservados na variante/snapshot.

Validação automatizada: os quatro arquivos focados passaram (64/64); o gate de tipos passou; o gate de lint passou; o gate de build passou. A suíte completa terminou com 2.041 testes aprovados, 7 falhas e 3 ignorados. As falhas ficaram nos testes da ponte/spike OR-Tools porque este ambiente informa `OR-Tools: none` e a biblioteca Python `ortools` não está instalada; os testes focados da receita dinâmica e do editor passaram. O CLI registrou os gates e logs em `docs-mentor/.evidencias/logs/`.

Validação manual consultiva ainda pendente: abrir a personalização da receita dinâmica, confirmar os padrões, salvar uma variante com raio menor e caminhada individual maior, executar no mesmo cenário e conferir no mapa que o raio afeta somente a inclusão de candidatas e que a caminhada de cada grupo nunca supera 40 m. Registrar também veículo e caminhada separados. A tarefa permanece aberta, sem commit ou fechamento.

## Replanejamento inicial — busca conjunta (versão 4, supersedida pela v5 ao final)

> Registro da versão 4. O objetivo, o motor principal e a decisão de cobertura descritos nesta seção foram atualizados pela versão 5 abaixo; os números da tabela são medições históricas dos dossiês Valhalla.

Este replanejamento substitui a direção do plano aprovado anteriormente. O código e o relatório da receita `dynamicGrouping` permanecem como material de consulta; a nova busca não herda sua ordem-base fixa, sua decisão gulosa, seu score com atendimento/overhead ou seus limites de caminhada. A receita anterior não define os critérios de aceite nem restringe o espaço de busca.

### Evidência e mapeamento das rotas humanas

Os dossiês foram recalculados no Valhalla local com a mesma política de rota aberta, velocidade de veículo de 45 km/h, caminhada de 5 km/h e acesso pedestre de ida e volta. Para comparar, uso `vehicleTravelSeconds + walkingSeconds`; o score existente inclui atendimento, overhead por parada e, em alguns casos, peso 1,5 para caminhada, portanto não representa o objetivo informado pelo operador.

| Caso | Decisões humanas observadas | Movimento recalculado | Limitação observada |
|---|---|---:|---|
| Teste 1 | Agrupa endereços 1 e 2 sob uma âncora; depois atende o endereço 3. Âncoras padrão. | 37 s de veículo + 37 s a pé = **74 s** | As receitas do dossiê reproduzem os mesmos grupos e tempos; não há diferença entre elas que demonstre busca conjunta. |
| Teste 2 | Mantém dois grupos individuais em ordem 1 → 2; move manualmente a âncora do primeiro grupo. | 36 s + 36 s = **72 s** | As receitas avaliadas chegam juntas a 128 s de veículo + 6 s a pé = **134 s**, sem reproduzir a âncora/rota humana. |
| Teste 3, opção 1 | Três paradas na ordem 3 → 4 → 1; endereço 3 contém dois pacotes; primeira parada usa raio de 80 m e âncora padrão. | Referência: 113 s + 6 s = **119 s**. Melhores candidatos do dossiê: 84 s + 6 s = **90 s**. | Sequência e partição influenciam o resultado; as receitas não são equivalentes entre si. |
| Teste 3, opção 2 | Agrupa endereços 3 e 1 numa parada junto ao endereço 3. | Referência: 7 s + 125 s = **132 s** | O JSON/dossiê registra cobertura 2/3 e omite o endereço 4; fica inelegível para comparação com uma rota que cobre tudo até confirmação do operador. O circuito a pé tem 174 m. |
| Teste 4, opção 1 | Ordem 1 → 2; âncora do primeiro endereço movida manualmente. | 27 s + 118 s = **145 s** | O circuito a pé de 164 m ultrapassa o limite de 120 m usado na configuração do teste. |
| Teste 4, opção 2 | Inverte para 2 → 1; mantém âncoras padrão. | 114 s + 3 s = **117 s** | É 28 s mais rápida em movimento que a opção 1, apesar de dirigir bem mais; portanto, distância total não substitui tempo. |

O registro anterior da tarefa também mostra a receita dinâmica com 9 paradas e 2,92 km de veículo contra 7 paradas e 1,27 km na referência humana de 10 entregas. Seu tempo modelado de movimento ficou 67 s maior. O próprio relatório reconhece que a ordem veicular vinha do Vizinho Mais Próximo e não podia reposicionar uma parada da posição 9 para a 5. Essa evidência reforça que a busca precisa poder alterar ordem, agrupamento e âncora em conjunto.

### Problema e formulação

Encontrar uma rota aberta, com cobertura integral, que minimize somente o tempo de condução mais o tempo caminhado. As decisões são conjuntas:

1. particionar endereços em paradas veiculares, sem perder nem duplicar endereços ou pacotes;
2. ordenar as paradas do veículo a partir do início configurado;
3. escolher uma âncora viária para cada parada;
4. formar o circuito pedestre fechado âncora → endereços do grupo → âncora, medido na rede pedestre e com o trecho final de acesso;
5. comparar toda a solução usando `vehicleTravelSeconds + walkingSeconds`, sem serviço, overhead, distância ou ponderação extra.

A malha veicular continua dirigida, e a mesma instância/provedor, endpoints, parâmetros de velocidade e grafo precisam avaliar referências e candidatos numa rodada. A velocidade efetiva do dossiê é 5 km/h para converter a caminhada em tempo; o perfil pedestre do motor escolhe o caminho na malha. A busca não herda limites físicos de 40 m ou 120 m da receita anterior: precisa admitir os circuitos de 164 m e 174 m. Limite de operações é orçamento de computação e deve aparecer no resultado, não atuar como limite de caminhada.

### Abordagem recomendada e alternativas

**Recomendação:** nova receita independente de busca conjunta, com enumeração completa para instâncias pequenas (até quatro endereços únicos) e busca de vizinhança ampla com múltiplos pontos de partida para instâncias maiores. A enumeração pequena serve de oráculo para conferir a qualidade da heurística; a busca maior usa movimentos de juntar/dividir grupos, transferir endereços entre grupos, reordenar paradas e substituir âncoras, recalculando a rota inteira após cada alteração. Semente e desempate estáveis tornam a saída repetível. A lista finita de âncoras deve vir do grafo viário e ser limitada pelo orçamento declarado, sem excluir os casos humanos apenas por distância.

O problema é próximo ao *Park-and-Loop Routing Problem with Parking Selection*; a literatura apresenta uma variante de busca de vizinhança pequena e grande para escolher locais de parada e circuitos a pé ([artigo PLRP-PS](https://www.sciencedirect.com/science/article/abs/pii/S0377221723000085)). OR-Tools documenta ordenação de visitas e visitas opcionais por penalidade ([documentação de visitas opcionais](https://developers.google.com/optimization/routing/penalties)); isso pode fornecer uma sequência inicial ou comparação, mas não expressa por si só a atribuição a grupos, a escolha de uma âncora por grupo e o circuito pedestre. Esta limitação aplicada ao nosso domínio é uma inferência técnica a partir do modelo documentado.

Alternativas consideradas:

1. **Manter sequência-base e acrescentar inserções locais:** menor custo de implementação e reaproveita o código atual, mas repetiria a limitação observada de não mover paradas entre posições e não escapar de uma decisão gulosa inicial. Não atende ao propósito.
2. **Modelo exato conjunto para qualquer tamanho:** dá ótimo dentro do modelo e do pool de âncoras, mas o espaço cresce combinatoriamente e não cabe como única estratégia para romaneios maiores.
3. **Nova busca conjunta híbrida (recomendada):** exata nos casos pequenos desta evidência e heurística de vizinhança ampla nos maiores; reaproveita provedores e avaliador já existentes, sem biblioteca ou serviço novo. O resultado de instâncias grandes será “melhor encontrado dentro do orçamento”, não prova de ótimo global.

### Plano técnico — arquivos e responsabilidades

- `__utilidades-back-office__/routing-lab/algorithms/jointRouteSearch.ts`: nova busca conjunta; calcula solução de grupos, ordem e âncoras; usa a métrica de movimento e orçamento determinístico. Não importa nem chama `dynamicGrouping.ts`.
- `__utilidades-back-office__/routing-lab/algorithms/jointRouteSearch.test.ts`: oráculo exato para casos pequenos e grafos sintéticos dirigidos; cobre a decisão de grupo, ordem e âncora, empate estável, mão única, circuito fechado, cobertura integral e custo recalculado da rota inteira.
- `__utilidades-back-office__/routing-lab/formulas/presets.ts`: adicionar fórmula canônica de movimento, soma unitária de tempo veicular e caminhada.
- `__utilidades-back-office__/routing-lab/formulas/formulas.test.ts`: provar que a fórmula exclui serviço, overhead, distância e peso adicional de caminhada.
- `__utilidades-back-office__/routing-lab/core/registry.ts` e `core/registry.test.ts`: registrar nova receita com ID e estratégia próprios; preservar a receita antiga para consulta histórica.
- `__utilidades-back-office__/routing-lab/core/runner.ts` e `core/runner.test.ts`: despachar a nova estratégia dinâmica sem passar pelo agrupador antigo; avaliar referências e candidatos no mesmo grafo/provedor; conservar grupos, sequência, âncoras, pernas e tempos separados na tentativa.
- `docs-mentor/tarefas/abertas/TASK-BG-081.json` e `TASK-BG-081.md`: manter o plano replanejado, a evidência e os critérios de aceite; os arquivos de teste do operador ficam fora do repositório e não serão copiados com coordenadas.

Reuso: `core/evaluateGrouped.ts` já calcula circuito pedestre fechado, pernas veiculares, cobertura e métricas físicas; `LocalRoadProvider` expõe o grafo dirigido para alternativas de âncora; `LocalWalkingProvider`, `BudgetController`, `core/objective.ts` e o mecanismo atual de registro/execução cobrem a infraestrutura. Não adicionar dependências.

### Critérios de aceite

1. Nova receita executa sem dependência da implementação anterior e pode mudar grupos, ordem e âncoras.
2. O objetivo efetivo é exatamente `vehicleTravelSeconds + walkingSeconds`; serviço e overhead podem continuar visíveis nas métricas, mas não influenciam agrupamento, busca, desempate ou ranking desta receita.
3. A rota candidata cobre cada endereço e pacote exigido exatamente uma vez; uma solução parcial, como a opção 2 do teste 3 conforme registrada, não vence nem é comparada como solução equivalente.
4. Circuitos de 164 m e 174 m podem ser avaliados; não há filtro herdado de 40 m/120 m. Falha de conectividade continua sendo inelegível e explícita.
5. Repetir entrada, grafo, parâmetros, orçamento e semente produz a mesma solução e custo. A tentativa expõe ordem, composição de cada parada, âncora, circuito/trechos e tempos de veículo e caminhada separados.
6. Para os testes humanos completos, o dossiê e os candidatos usam o mesmo grafo Valhalla local, endpoints, velocidade e política de acesso. O resultado é comparado à referência humana recalcada nesse mesmo grafo; a opção parcial do teste 3 fica suspensa até confirmar a cobertura pretendida.
7. Grafos sintéticos determinísticos, sem rede, comparam a busca à enumeração independente nos casos pequenos. A execução manual no mapa confere os quatro cenários após o código ser autorizado.

### Impacto, riscos, validação e proporcionalidade

O impacto continua restrito ao `routing-lab`; nenhuma tela, persistência ou API do produto muda nesta tarefa. Complexidade de planejamento: alta, esforço M, dominada por profundidade de raciocínio. Execução: alta, esforço G, dominada por validação discriminatória. O pedido é criar um método que consiga escolher entre as decisões que a receita anterior mantinha fixas; uma busca híbrida e um oráculo pequeno têm esse tamanho porque precisam alterar exatamente as variáveis demonstradas pelos testes e provar a busca em instâncias controláveis. A enumeração não será aplicada sem limite a romaneios grandes.

Riscos: uma âncora sobre rua dirigível não prova estacionamento legal; OSM pode estar incompleto; circuito pedestre pode não provar acessibilidade; amostragem e orçamento podem deixar âncoras fora do pool; o fingerprint `valhalla:local` do dossiê não identifica por si só a revisão dos dados do motor. Portanto, guardar métricas e parâmetros de cada rodada e não chamar resultado limitado de ótimo global. A opção 2 do teste 3 requer confirmação humana antes de entrar no comparativo completo.

A mudança afeta cálculo/algoritmos; após autorização de implementação serão exigidos os gates automatizados declarados e validação manual no mapa. Nesta etapa de análise/plano, nenhum código ou teste foi alterado/executado.


## Replanejamento v5 — métrica completa e motor de tempo

Esta versão prevalece sobre os trechos anteriores deste replanejamento que excluíam o overhead de parada, tratavam Valhalla como motor principal ou rejeitavam automaticamente a referência do teste 3/2. O objetivo do laboratório continua sendo analisar as ações observadas e planejar uma receita independente; nenhum código foi alterado nesta revisão.

### Motor e critério de comparação

O motor primário para a busca será o A* por tempo (`TimeAwareRoadProvider`, `routingEngine: local-time`). O dossiê Valhalla permanece como base comparativa histórica e será produzido em paralelo para os mesmos traçados. Como os motores modelam parcelas diferentes, a escolha do vencedor usa somente a avaliação A*; os segundos Valhalla são exibidos ao lado, sem somar ou comparar diretamente valores absolutos entre motores.

No código atual, `TimeAwareRoadProvider` usa `durationSeconds` do A* por tempo. Essa duração já soma deslocamento pelas arestas, conversões, retornos em U e espera por semáforos configurados. O `timeBreakdown` explica essas parcelas; não deve ser somado novamente. As penalidades de proteção usadas apenas para escolher o caminho não integram a duração reportada. O avaliador agrupado mantém `stopOverheadSeconds` em campo separado, calculado pelo número de paradas, portanto a receita o soma uma vez ao tempo veicular. O tempo de atendimento (`serviceSeconds`) é excluído quando o conjunto de entregas/pacotes comparado é o mesmo, pois não depende do agrupamento nem da ordem.

**Objetivo final em segundos:**

`vehicleTravelSeconds (A* por tempo) + stopOverheadSeconds + walkingSeconds`

`vehicleTravelSeconds` inclui deslocamento, conversões, retornos em U e semáforos conforme o modelo A*. `stopOverheadSeconds` cobre o custo operacional por parada de entrega e varia com a partição; entra no total veicular uma única vez. `walkingSeconds` inclui o circuito fechado e o acesso conforme a política configurada. Serviço, distância e pesos adicionais não influenciam a busca nem o desempate. Se o cenário exigir retorno à origem, a perna correspondente é avaliada pelo mesmo A* e entra no tempo veicular.

A* usa custos estimados configuráveis, não tempos observados em campo. A identificação do perfil, grafo, conjunto de semáforos, endpoints, velocidades e orçamento precisa acompanhar cada resultado. Pernas fallback/estimadas sem prova de rede não podem ser apresentadas como medição completa do A*; ficam marcadas e inelegíveis para a comparação principal.

### Leitura atualizada dos quatro testes

Os números do quadro anterior são as medições históricas do Valhalla presentes nos dossiês, não o score final. Eles continuam úteis para reproduzir e contextualizar o que o operador viu. A comparação principal recalcula cada referência humana e cada candidato com o mesmo grafo OSM disponível, o mesmo perfil A*, os mesmos endpoints e as mesmas premissas. Uma execução paralela com Valhalla registra o baseline secundário.

As decisões observadas continuam sendo: teste 1 — agrupar 1+2 sob âncora comum e depois atender 3; teste 2 — manter duas paradas na ordem 1→2 e mover a primeira âncora; teste 3/1 — três paradas na ordem 3→4→1, com dois pacotes no endereço 3; teste 3/2 — referência deliberada com 2/3 endereços e circuito de 174 m; teste 4/opção 1 — ordem 1→2, primeira âncora movida e circuito de 164 m; teste 4/opção 2 — ordem 2→1 com âncoras padrão. Em todos os casos, distância é apenas informação: o critério seleciona o menor tempo final A* + overhead de paradas + caminhada.

O teste 3/2 será tratado como uma alternativa humana registrada, não descartado por uma regra automática de cobertura integral. Para impedir que uma receita “melhore” a rota omitindo entregas sem autorização, cada avaliação precisa declarar o conjunto de entregas daquele cenário; a comparação algorítmica deve conservar esse conjunto. A questão de se o endereço ausente está intencionalmente fora do escopo dessa opção fica registrada para confirmar antes da implementação, pois uma rota de 2 entregas e uma de 3 entregas não têm cobertura equivalente.

### Busca recomendada

Criar receita nova e independente da `dynamicGrouping`, que fica como consulta histórica. Ela decide em conjunto: partição de endereços em paradas; ordem dirigida do veículo; âncora viária de cada parada; e circuito pedestre fechado de cada grupo. O critério avalia a solução agrupada completa com `evaluateGroupedSolution`, usando o provedor A* por tempo e o provedor pedestre local.

Para até quatro endereços únicos, usar enumeração completa do espaço finito de âncoras como oráculo da heurística. Para instâncias maiores, usar busca de vizinhança ampla com múltiplos pontos de partida, incluindo juntar/dividir grupos, mover entregas entre grupos, reordenar paradas e substituir âncoras; recalcular a rota inteira a cada alteração. Semente e desempate estáveis mantêm a saída repetível. O orçamento limita computação e é relatado; não vira limite físico de caminhada. Não herdar os tetos históricos de 40 m/120 m; os circuitos observados de 164 m e 174 m precisam ser elegíveis.

### Arquivos planejados e reuso

- `__utilidades-back-office__/routing-lab/algorithms/jointRouteSearch.ts` e `jointRouteSearch.test.ts`: nova busca conjunta e oráculo pequeno independente.
- `__utilidades-back-office__/routing-lab/core/runner.ts` e `runner.test.ts`: despachar o novo estágio de agrupamento sem chamar `dynamicGrouping`, avaliar a solução completa e confirmar o perfil A* exigido.
- `__utilidades-back-office__/routing-lab/core/registry.ts` e `registry.test.ts`: registrar a receita nova sem substituir a histórica.
- `__utilidades-back-office__/routing-lab/formulas/presets.ts` e `formulas.test.ts`: fórmula canônica com `vehicleTravelSeconds`, `stopOverheadSeconds` e `walkingSeconds`; garantir que serviço e distância não alteram o vencedor e que overhead variável altera.
- `docs-mentor/tarefas/abertas/TASK-BG-081.json` e `TASK-BG-081.md`: registrar o plano e os critérios atualizados.

Reuso: `TimeAwareRoadProvider`/`timeAwareAStar` fornecem o tempo veicular com eventos; `evaluateGroupedSolution` calcula tempos veiculares, circuitos, serviço e overhead separadamente; `LocalWalkingProvider`, `BudgetController`, o estágio dinâmico e o catálogo/runner já fornecem infraestrutura. Valhalla continua disponível por `prepareLabRun` para a linha de comparação paralela. Nenhuma dependência nova está proposta.

### Critérios de aceite atualizados

1. A nova receita atua independentemente da `dynamicGrouping` e pode mudar grupos, ordem e âncoras em conjunto; a receita anterior continua disponível apenas para consulta.
2. O score é exatamente `vehicleTravelSeconds (A*) + stopOverheadSeconds + walkingSeconds`. Conversões, retornos em U e espera de semáforos já incluídos na duração A* entram uma vez; overhead de parada entra uma vez; serviço e distância não afetam a classificação.
3. Cada comparação conserva o conjunto de entregas declarado para o caso. O teste 3/2 não é rejeitado por cobertura parcial, mas não permite omissões novas e silenciosas pela receita. Confirmar se a entrega ausente está fora do escopo dessa opção antes de implementar.
4. Os circuitos de 164 m e 174 m são avaliáveis; não se herdam filtros de 40 m/120 m. Desconexão e evidência fallback/estimada ficam explícitas e não competem como rota comprovada.
5. A enumeração pequena coincide com oráculo independente; em casos grandes a busca usa vizinhança ampla, semente e desempates estáveis e reporta o limite de orçamento, sem alegar ótimo global.
6. Referências e candidatos são recalculados na mesma rodada A*, grafo, semáforos, endpoints e premissas. Valhalla aparece em resultados paralelos como base histórica, sem servir de score da busca nem ser comparado em segundos diretamente ao A*.
7. O resultado registra cobertura, partição, ordem, âncoras, circuitos, `vehicleTravelSeconds`, decomposição de eventos, overhead, caminhada e os perfis dos motores usados.
8. Após autorização de implementação, validar manualmente os testes 1, 2, 3/1, 3/2 e 4 no mapa, incluindo a cobertura declarada e os circuitos longos.

### Impacto, risco e proporcionalidade

Impacto restrito ao `routing-lab`, com uma nova receita, sua busca, fórmula e despacho. O pedido é aprender a decisão humana e obter o resultado com custo temporal completo; a busca conjunta e o oráculo pequeno têm esse tamanho porque a evidência exige alterar grupos, ordem e âncoras simultaneamente, enquanto `dynamicGrouping` não é reproduzível em todos os casos. A receita usa o A* já existente e nenhum pacote novo. O risco principal é tratar um modelo estimado como medição real ou comparar segundos incomparáveis entre Valhalla e A*; perfil e motor ficam explícitos, e apenas a avaliação A* define a ordenação principal.

Complexidade do planejamento: alta, dominada por profundidade de raciocínio; esforço de planejamento M. Execução: alta, dominada por validação discriminatória; esforço de implementação G. A mudança afeta cálculo/algoritmos; após Portão 1, os gates aplicáveis e roteiro manual no mapa serão executados conforme o processo do projeto. Até aprovação do Portão 1, esta etapa permanece análise e planejamento, sem código.


## Correção v6 — estados diferentes na pasta do teste 3/2

A pergunta anterior sobre “endereço ausente” foi formulada como se houvesse uma única versão da rota 3/2. A pasta contém evidência de estados diferentes, então não devo tratar a cobertura 2/3 como omissão confirmada da rota que você quer comparar.

- O dossiê diz que o cenário tem 3 entregas e que a referência humana avaliada cobre 2/3. O JSON usado nessa rodada lista os pontos `addr:residencial|1`, `addr:residencial|3` e `addr:residencial|4`; a referência salva tem uma parada agrupada com `addr:residencial|3` e `addr:residencial|1`.
- A captura `opcao2.png`, na mesma pasta, mostra outro estado do roteiro: 3/3 endereços e 4/4 pacotes em duas paradas, com o grupo de dois endereços/3 pacotes e uma parada adicional com um endereço/1 pacote.
- Na imagem enviada nesta conversa, `Trecho a Pé #1/3` significa o primeiro de três trechos caminhados dentro do circuito; o código usa `totalWalkLegs` para essa numeração. Não é o indicador de cobertura. `Parada #1/1` indica uma parada veicular na visualização selecionada.

Portanto, o dado correto para o plano é: há pelo menos dois estados de rota documentados para o teste 3/2 (um snapshot de referência 2/3 no dossiê/JSON e uma configuração 3/3 nas capturas). O trabalho deve mapear e avaliar cada opção registrada como candidata conforme o pedido do operador, preservar a cobertura de cada snapshot e exibir a cobertura no resultado. Não rotular o terceiro endereço como perdido nem descartar uma opção até correlacionar qual estado cada arquivo representa. A pergunta anterior sobre intenção de omissão pode ser desconsiderada.

O objetivo A* + overhead de parada + caminhada e o papel comparativo do Valhalla definidos na v5 não mudam. A nova evidência altera somente a leitura da cobertura e a catalogação das opções do teste 3/2.

## Correção v7 — teste 3/2 completo; artefatos anteriores descartados

Esta revisão substitui, para o teste 3/2, a dúvida descrita na correção v6 e as referências incompletas no replanejamento v5. Conforme a instrução do operador, o print enviado por último e o JSON anterior exportado sem a parada final não são evidência para o plano e não devem ser tratados como uma opção separada. A fonte atual é o dossiê atualizado da pasta `3/2` e o arquivo `2026-10-14-TEST-3-COPACABANA-opcao2.json`.

### Ação humana registrada

- Cenário aberto, com partida independente do veículo e sem retorno à origem; três endereços e quatro pacotes.
- Cobertura completa: 3/3 endereços, distribuídos em duas paradas veiculares na ordem importada.
- Parada 1: grupo dos endereços 3 e 1, total de três pacotes, na âncora escolhida para o grupo. O JSON preserva a ordem de IDs `[endereço 3, endereço 1]`.
- Parada 2: endereço 4 como singleton, um pacote, na segunda âncora.
- O dossiê informa política de acesso `round_trip`; para a referência humana registra 176 m de caminhada (168 m pela rede e 8 m de trecho final), 127 s de caminhada, 291 m e 34 s de veículo Valhalla, e 60 s de overhead (duas paradas de 30 s).

### Tradução para variáveis algorítmicas

O exemplo demonstra uma decisão conjunta: partição `{3,1}|{4}`, ordem veicular `grupo(3,1) → 4`, âncora por grupo, rota aberta e circuito pedestre fechado para o grupo com múltiplos endereços. A solução deve cobrir exatamente os três endereços do cenário e conservar os quatro pacotes. O circuito de 176 m é uma observação válida e não pode ser eliminado por um teto histórico de 120 m.

Pela métrica escolhida para esta tarefa, a decomposição histórica da referência produz `34 s Valhalla + 60 s overhead + 127 s caminhada = 221 s`, somente como leitura diagnóstica do dossiê. Não é o score para escolher o vencedor: a avaliação usa tempos do A* por tempo, recalculados para a referência e todas as candidatas no mesmo grafo e perfil. O score original do dossiê (674,5 s) inclui 390 s de atendimento e caminhada com peso 1,5; ambos divergem da régua atual. Atendimento fica fora quando o conjunto de entregas/pacotes é igual, e caminhada entra com peso 1.

A correção v6, que supunha dois estados contraditórios de cobertura, fica preservada como histórico do erro de interpretação, mas está substituída por esta conclusão. A medida de caminhada de 174 m anotada no plano anterior também está superada para esta rota: o dossiê atualizado registra 176 m (168 m pela rede e 8 m de trecho final). Não há pergunta pendente sobre endereço ausente no teste 3/2.

O critério de A* + overhead variável + caminhada, o papel do Valhalla como baseline e a busca conjunta independente da `dynamicGrouping` permanecem sem alteração. Esta revisão só atualiza a evidência e a interpretação algorítmica do teste 3/2; continua sendo análise e planejamento, sem código ou execução de testes.

## Implementação autorizada — progresso técnico

O operador autorizou o Portão 1 em 14/10/2026. A execução implementou a receita `joint-route-search-v1`, mantendo `dynamic-neighborhood-cost-v1` no catálogo como referência.

- `__utilidades-back-office__/routing-lab/algorithms/jointRouteSearch.ts` constrói alternativas de âncoras, grupos e ordenações de membros, avalia a solução inteira com `evaluateGroupedSolution` e pontua `vehicleTravelSeconds + stopOverheadSeconds + walkingSeconds`. O modo exato enumera o espaço finito enquanto cabe no limite; ao excedê-lo, o modo LNS usa início determinístico e vizinhanças de troca de âncora, troca conjunta de duas âncoras, inversão de ordem, junção/separação e realocação de entregas. Os candidatos precisam ter evidência de conectividade da rede. O pool respeita capacidade de pacotes, não herda os tetos históricos de caminhada e informa quando a geração ou busca foi limitada.
- `core/runner.ts` integra o novo estágio sem despachar pela receita dinâmica anterior, exige o provedor A* local por tempo para a busca e mantém Valhalla fora do score. `core/registry.ts` registra a receita selecionável; `formulas/presets.ts` registra a fórmula canônica sem serviço nem distância.
- Os testes da busca cobrem combinação conjunta de âncoras mesmo quando as alterações isoladas não vencem, grupo com circuito de 200 m acima do teto antigo e execução LNS determinística. Os testes de runner, catálogo e fórmula cobrem despacho e componentes do score.

Evidências automatizadas da última versão: o conjunto focado da busca, runner, catálogo e fórmula passou (4 arquivos, 63 testes). Os gates declarados de tipos, lint e build passaram; logs: `docs-mentor/.evidencias/logs/TASK-BG-081-tipos-1791988613127.log`, `docs-mentor/.evidencias/logs/TASK-BG-081-lint-1791988641805.log` e `docs-mentor/.evidencias/logs/TASK-BG-081-build-1791988662931.log`. O gate completo de testes falha em 7 verificações da integração OR-Tools/Python (3 arquivos; 173 passaram, 2049 testes passaram e 3 foram ignorados), porque o ambiente relata `OR-Tools: none` e não tem a biblioteca instalada; a mesma indisponibilidade já aparecia na execução anterior à implementação. Registro atual: `docs-mentor/.evidencias/logs/TASK-BG-081-testes-1791988710117.log`.

A validação manual dos casos do mapa ainda está pendente. Esta implementação não afirma que reproduziu os cinco estados históricos: falta recalcular as referências e candidatas no mesmo grafo A*, confirmar visualmente as âncoras/circuitos e comparar o Valhalla apenas como baseline. A tarefa permanece aberta para essa validação e ajustes que a evidência exigir.

## Esclarecimento v8 — teste 2: parada na esquina e âncora na rua da próxima candidata

O replanejamento v7 já permitia mudar grupos, ordem e âncoras em conjunto, e a tabela dizia que no teste 2 a primeira âncora foi movida. Isso não especificava o movimento concreto que você descreveu. Portanto, a capacidade estava coberta em termos gerais, mas o plano não deixava claro que esse caso fazia parte do espaço de busca. Esta revisão torna a decisão explícita.

### Ação humana observada

- O cenário completo contém dois endereços, duas paradas individuais e ordem 1 → 2. O JSON exportado marca a primeira âncora como editada (`vehicleStopIsDefault: false`) e a segunda como padrão.
- No trecho mostrado, havia um endereço depois do cruzamento. Você virou à direita, parou na esquina e caminhou até ele. Primeiro criou a parada e depois moveu a âncora para a rua em que estava a próxima candidata mais próxima.
- A imagem exibe `Trecho a Pé #1/2` e `Parada #1/2`: é a primeira perna pedestre da primeira de duas paradas. Nesse trecho, o painel registra 21 m e 15 s pela rede, pelas ruas Barão da Torre e Maria Quitéria. O dossiê mede 50 m e 36 s de caminhada para a rota humana completa.
- A referência humana tem 311 m e 36 s de veículo Valhalla, duas paradas (60 s de overhead no laboratório) e 50 m/36 s a pé. Sob a métrica desta tarefa, a soma histórica diagnóstica é 132 s. As receitas atuais do dossiê têm 128 s de veículo, 6 s a pé e 60 s de overhead, ou 194 s pela mesma soma sem serviço. Isso mostra uma diferença de 62 s no baseline Valhalla; a decisão final ainda exige recalcular referência e opções no mesmo A* por tempo.

### Tradução algorítmica e cobertura do plano

O endereço de entrega permanece fixo; o ponto onde o veículo para é variável e distinto dele. Para a primeira parada, a busca deve manter como candidata a âncora inicial/default e incluir uma operação de realocação para uma esquina ou segmento viário dirigido na rua da próxima candidata. O circuito pedestre liga essa âncora ao endereço atendido. A avaliação então recalcula a rota veicular aberta inteira: chegada à esquina com a conversão à direita, percurso até a parada seguinte, overhead por parada e tempo da caminhada. Só o score completo decide se a âncora movida é melhor; distância geométrica não decide.

Na implementação planejada, essa realocação entra como movimento explícito da vizinhança de âncoras e como item do conjunto finito usado pelo oráculo pequeno. Para instâncias maiores, a busca ampla também pode propor essa troca a partir de cada parada e da rua da próxima candidata. Os testes precisam provar que a cobertura 2/2 e a ordem 1 → 2 permanecem intactas enquanto a âncora muda, e que as duas alternativas são avaliadas com os mesmos custos A* + overhead + caminhada.

Assim, a resposta precisa à sua dúvida é: **a busca conjunta já previa âncoras variáveis, mas o movimento específico do teste 2 ainda não estava descrito nem garantido no plano. Agora está incluído como caso de busca, critério de aceite e validação manual.** Esta ampliação esclarece a candidata e o operador local da busca; continua sem código nesta fase.

## Refinamento v9 — manter alternativas de âncora até a comparação global

A explicação do operador acrescenta uma regra de raciocínio importante ao caso do teste 2. A comparação relevante não foi somente entre endereço de entrega A e endereço de entrega B. Você comparou duas posições para a âncora da mesma parada: a posição automática inicial e uma posição na rua vizinha, alinhada à próxima candidata. A segunda venceu. Em cenários maiores, a próxima candidata pode ser diferente para cada parada, e a melhor escolha só fica evidente depois de calcular todas as pernas.

### Modelo de decisão

Para cada parada `i`, manter um conjunto de âncoras candidatas `A_i`, incluindo a âncora automática e posições alternativas viáveis em segmentos dirigíveis, esquinas e ruas associadas a candidatas próximas. A localização da entrega não muda quando a âncora muda. Para uma solução completa, selecionar um vetor `(a_1, a_2, …, a_k)`, uma ordem e uma partição, então recalcular de ponta a ponta:

`score = Σ duração A* entre início/paradas (inclui conversões, retornos e sinais) + Σ overhead por parada + Σ caminhada dos circuitos`

Não fixar `a_i` escolhendo o menor custo local da parada `i`. Uma âncora localmente mais econômica pode criar um trecho veicular longo ou uma conversão ruim depois; por outro lado, uma caminhada local um pouco maior pode permitir que o veículo vire na esquina e alcance a parada seguinte pela rua adequada. A decisão só é consolidada ao comparar o custo da rota completa com as âncoras escolhidas em conjunto. A referência humana entra nessa mesma avaliação como baseline.

### Busca e limite de enumeração

O oráculo exato enumera o produto dos candidatos de âncora com as partições e ordens quando esse espaço cabe no orçamento declarado. “Até quatro endereços” pode ser um atalho inicial, mas não basta para prometer enumeração: várias âncoras por endereço podem multiplicar o espaço. Portanto, o critério decisivo para enumeração exata é o tamanho efetivo do espaço combinado e do orçamento; fora dele, a busca ampla pode realocar uma ou várias âncoras por movimento e reavaliar a solução completa. O resultado informa o orçamento e se a busca cobriu todo o espaço ou apenas encontrou o melhor candidato dentro dele.

O teste 2 vira um caso discriminatório: comparar a âncora automática da primeira parada com a âncora na rua vizinha indicada pela próxima candidata; manter os dois endereços e a ordem 1 → 2; medir veículo A*, incluindo a conversão, overhead de duas paradas e a caminhada completa; verificar que a âncora vizinha só vence se reduzir o total completo. Um fixture sintético deve confirmar também que escolhas locais independentes podem diferir da melhor combinação global.

Esta revisão esclarece a estratégia de decisão, sem fixar uma regra manual para escolher a próxima candidata. A busca mantém as alternativas e as compara no resultado total; o teste 2 fornece uma candidata observada para caracterizar esse mecanismo.

## Decisão de desenho v10 — uma receita, um solver, modos de busca por orçamento

A entrega planejada é **uma única receita selecionável**, respaldada por **um solver de busca conjunta** que decide grupos, ordem e âncoras. Não serão criadas várias receitas para experimentar e comparar entre si nesta tarefa.

O solver terá dois modos internos com o mesmo modelo e avaliador:

1. **Enumeração exata**, quando o produto finito de grupos, ordens e âncoras couber no orçamento da rodada. O resultado é ótimo dentro do conjunto de candidatos enumerado.
2. **Busca de vizinhança ampla (LNS)**, quando o espaço exceder o orçamento. Parte de vários estados iniciais e pode juntar/dividir grupos, reordenar paradas e realocar uma ou várias âncoras. Usa semente e desempates estáveis e informa o orçamento e o melhor resultado encontrado, sem alegar ótimo global.

A escolha do modo depende do tamanho estimado do espaço combinatório, não de um número fixo de endereços isoladamente. Os modos compartilham a geração de candidatos e a mesma avaliação integral por A* + overhead variável + caminhada; não há comparação de métricas diferentes entre modos. Os resultados continuam reprodutíveis e explicáveis por grupos, ordem, âncoras, trechos e decomposição do score.

Uma enumeração independente em fixtures pequenos será usada como oráculo de teste para conferir o solver. Esse oráculo não será outra receita disponível no catálogo. A `dynamicGrouping` permanece como consulta histórica e não participa da nova busca.

A etapa atual continua sendo planejamento: nenhum solver, receita ou teste foi implementado nesta revisão. A execução começa somente após aprovação do plano no Portão 1.

## Avaliação v11 — texto de referência sobre solver de rotas

O texto é útil como lista de conceitos e alternativas, mas não como especificação pronta: combina um modelo genérico de VRP com o caso local de Park-and-Loop e sugere pesos e limites que contradizem os critérios já informados pelo operador.

### O que ajuda e entra no plano

- **Separar malha, variáveis de domínio, avaliação e busca.** Isso confirma a arquitetura já existente no laboratório: provedores de grafo e caminhada, `evaluateGroupedSolution`/objetivo, runner/registry e módulos de algoritmo. A tarefa reutiliza essas camadas; não reconstrói o A* ou a malha.
- **Gerar opções de âncora em mais de uma rua e olhar para as próximas paradas.** Isso reforça os refinamentos v9/v10: cada parada mantém alternativas, inclusive âncora automática, esquina e rua da próxima candidata, e só decide depois do score completo.
- **Usar movimentos de busca como relocate, troca, destruição e reconstrução.** A busca ampla do plano pode implementar esses operadores sobre grupo, ordem e uma ou várias âncoras. Uma escolha adaptativa de operadores (ALNS) pode ser considerada depois, se medições mostrarem que a vizinhança inicial não encontra soluções suficientemente boas; não é uma segunda receita nesta tarefa.
- **Avaliação incremental por delta.** É uma otimização possível se o perfil mostrar que a avaliação integral é cara. A versão inicial conserva o avaliador integral como referência correta. Um delta futuro precisa demonstrar equivalência em testes, pois uma âncora pode alterar as duas pernas veiculares, os eventos de conversão e o circuito pedestre completo.

### O que não será copiado sem ajuste

- O score proposto por distância ponderada e tempo de atendimento conflita com a régua acordada: a decisão usa segundos (`A* por tempo + overhead variável por parada + caminhada`), sem distância como peso e sem atendimento quando o conjunto de entregas/pacotes é igual.
- Limites fixos `r60`/`c120` e a penalidade angular `D3 > 110°` não têm evidência nestes testes. Circuitos de 164 m, 174 m e 176 m precisam continuar elegíveis. Conversões, retornos e sinais já entram pela duração A*; penalidade adicional no score poderia alterar o objetivo ou duplicar tempo.
- OR-Tools, PyVRP e Timefold são alternativas reais para partes de roteamento ou busca, mas não são um substituto direto para este modelo. A documentação do OR-Tools mostra `AddDisjunction` como mecanismo de visitas opcionais com penalidades; isso não codifica sozinho a exigência de atender cada entrega com uma âncora escolhida e o circuito pedestre dependente do grupo. PyVRP oferece operadores de busca configuráveis, úteis como referência de desenho, mas introduzir uma ponte/runtime adicional não é proporcional enquanto a busca TypeScript e os avaliadores existentes podem cobrir o problema.
- O Web Worker e uma arquitetura client-side de produção estão fora do escopo desta fatia: a execução planejada permanece no `routing-lab`, sem mudança no produto ou na interface.

Assim, o texto reforça a receita única com solver adaptativo já planejada; acrescenta operadores como repertório e delta como possível otimização posterior, sem criar dependências ou alterar a função objetivo.

Referências oficiais consultadas: [OR-Tools — Penalidades e visitas opcionais](https://developers.google.com/optimization/routing/penalties), [PyVRP — métodos de busca](https://pyvrp.org/api/search.html) e [PyVRP — operadores configuráveis](https://pyvrp.org/notebooks/pyvrp_implementation.html).

## Atualização da implementação — âncoras da referência e Teste 2

A primeira execução integrada do Teste 2 havia mostrado 265,2 s para a receita contra 155,1 s da referência. A investigação localizou a lacuna: o runner avaliava a referência separadamente, mas não entregava as âncoras humanas ao pool da busca. O teste 2 depende justamente da âncora ajustada após a criação da parada.

`jointRouteSearch.ts` agora inclui as âncoras válidas da referência como opções de parada antes de podar o pool e preserva essas opções junto da âncora padrão. Se a referência cobre integralmente o cenário, respeita a capacidade de pacotes e os endpoints, o solver também a recalcula primeiro pelo mesmo `evaluateGroupedSolution` como ponto de partida. Isso dá à busca um limite comparável conhecido; não fixa a solução, pois alternativas ainda podem vencê-la pelo score completo. Referência parcial pode contribuir âncoras, mas nunca inicia nem substitui uma solução de cobertura integral. Um grupo humano que exceda a capacidade não entra como grupo candidato; sua âncora ainda pode ser usada para avaliar seus endereços individualmente. `runner.ts` passa a resolução canônica da referência para o solver.

Foram adicionados testes para verificar que (a) uma rota humana completa com âncoras fora do conjunto amostrado é recalculada antes da enumeração e não some quando o limite de opções por parada é baixo; a busca liberada pode igualar ou melhorar o custo, (b) uma referência parcial não se torna a saída, que continua cobrindo todos os endereços do cenário, e (c) grupo humano acima da capacidade não é injetado como agrupamento. O conjunto focado do solver e runner passou: 2 arquivos, 39 testes.

### Resultado manual observado — Teste 2

No laboratório, cenário `romaneio-teste-2-2-paradas.xlsx`, a comparação foi executada com A* por tempo, endpoints abertos do JSON e a fórmula comum `veículo + overhead de paradas + caminhada`. A referência e a busca conjunta empataram em **155,1 s**. Ambas registraram **312 m de veículo**, **46 m a pé**, dois grupos individuais na ordem 1 → 2 e tempo veicular de 62 s (45 s de deslocamento + 15 s de semáforo + 2 s de conversão à direita). Somando overhead de 60 s e caminhada de 33 s, chega-se aos 155 s do score, sujeito ao arredondamento exibido.

Ao inspecionar a primeira parada candidata no mapa, o painel mostrou a âncora na coordenada `-22.983049891663534,-43.20713171159659`, igual à âncora editada no JSON humano, e o circuito a pé de volta ao endereço. Assim, nesta instância, o solver recuperou a decisão de parar na esquina/rua vizinha e preservou a parada seguinte. O empate demonstra que a escolha humana é alcançável e não é pior no protocolo recalculado; não demonstra que toda instância encontrará o ótimo global.

Uma tentativa intermediária foi incompatível porque a seleção voltou a `Local (A*)`, que não satisfaz o contrato da nova receita. Depois de selecionar explicitamente `A* por tempo`, a rodada final usou grafo viário, teve prova de rede nos 2/2 trechos veiculares e 4/4 segmentos caminhados, e gerou a comparação válida acima. Registrar essa seleção do motor ao reproduzir casos no laboratório.

### Gates desta versão

- Tipos: aprovado, `docs-mentor/.evidencias/logs/TASK-BG-081-tipos-1791989877600.log`.
- Lint: aprovado, `docs-mentor/.evidencias/logs/TASK-BG-081-lint-1791989902825.log`.
- Build: aprovado, `docs-mentor/.evidencias/logs/TASK-BG-081-build-1791989966485.log`.
- Suíte completa: 2.053 passaram, 3 ignorados e 7 falharam em três arquivos de integração OR-Tools/Python. O log registra `OR-Tools: none`, ausência da biblioteca Python e enumeração `routing_enums_pb2` indisponível; os testes focados do solver e runner passaram. Evidência: `docs-mentor/.evidencias/logs/TASK-BG-081-testes-1791989944156.log`.

Validação manual concluída somente para o Teste 2. Ainda falta comparar no mesmo A* os testes 1, 3/1, 3/2 atualizado e as opções do teste 4, além de conferir os circuitos e grupos no mapa. Portanto, isto é progresso de execução; a tarefa continua aberta e a validação manual global continua pendente.

## Retificação — reprodução independente do Teste 2 ainda não comprovada

Esta seção corrige as afirmações da atualização imediatamente anterior sobre empate em 155,1 s. A âncora humana foi passada à busca como entrada e como início possível. Isso viola o contrato de comparação independente (`referenceEvaluation.ts`: a referência humana é baseline, nunca entrada da receita); portanto, o empate observado foi circular e não comprova reprodução. A afirmação de que o solver reproduziu o Teste 2 fica expressamente retirada.

Na execução independente anterior, antes de corrigir o provedor, a receita marcou 265,2 s contra 155,1 s da referência, mas o `TimeAwareRoadProvider` não expunha `anchorSearchGraph`. O runner entregava `null` para a geração de âncoras; a busca fez só duas operações e não avaliou as âncoras alternativas necessárias. Esse resultado também não é comparação conclusiva da busca planejada.

A correção atual adiciona `anchorSearchGraph` a `TimeAwareRoadProvider`, atribuído ao mesmo grafo recebido pelo construtor, e um teste que confirma a identidade do grafo exposto. Depois da correção, os testes focados de `timeAwareRoadProvider`, `jointRouteSearch` e `runner` passaram: 3 arquivos, 45 testes.

Uma nova tentativa manual não gerou evidência comparável: após HMR a seleção voltou a `Local (A*)` e a receita ficou incompatível; ao selecionar `A* por tempo` separadamente, a rodada mostrou `Prova de rede: veículo 0/2, caminhada 0/4`, estado “rodada sem malha viária” e permaneceu em “Executando”. O console do navegador registrou `DataCloneError: ... PointerEvent object could not be cloned` na passagem ao Worker. Essa tentativa não deve ser usada como resultado do solver. Investigar a execução presa e repetir Teste 2 com a malha comprovada antes de concluir a validação.

A extensão do Chrome impediu abrir `chrome://extensions` para conceder o acesso a arquivos locais. A política do navegador bloqueou a navegação e veda contornar esse bloqueio por outra superfície. Nenhuma permissão foi alterada; para importar os pacotes restantes pela UI, o operador precisará habilitar manualmente “Allow access to file URLs” na extensão ou continuar a análise estática dos dossiês e JSONs.

### Gates após a correção do provedor

- Tipos: aprovado, `docs-mentor/.evidencias/logs/TASK-BG-081-tipos-1791990934267.log`.
- Lint: aprovado, `docs-mentor/.evidencias/logs/TASK-BG-081-lint-1791990959001.log`.
- Build: aprovado, `docs-mentor/.evidencias/logs/TASK-BG-081-build-1791991023673.log`.
- Suíte completa: falhou em 8 testes de integração OR-Tools/Python. O log volta a indicar OR-Tools ausente e incompatibilidade de `routing_enums_pb2`; investigar só se houver mudança de ambiente ou indício de regressão. Evidência: `docs-mentor/.evidencias/logs/TASK-BG-081-testes-1791990999598.log`.

A tarefa permanece aberta; a validação manual está pendente. Não registrar o empate anterior como acerto nem fechar a tarefa até obter uma execução independente com prova de rede nos mesmos cenários.

## Resultado manual válido — Teste 2 com busca independente e orçamento limitado

Esta atualização substitui a observação provisória acima de “execução presa” como estado atual. Com `TimeAwareRoadProvider.anchorSearchGraph` exposto e orçamento da receita ajustado para até 500 avaliações (150 para enumeração exata), a execução concluiu normalmente em aproximadamente 4,6 s. O export local é `experimento-run_2026-10-14T15-20-51-529Z.json`.

A entrada do solver não contém a rota de referência nem suas âncoras. O código integra `JointRouteSearchInput` somente com o grafo do provedor, cenário, provedores, endpoints, premissas, agrupamento, orçamento e semente; a referência continua sendo avaliada em paralelo como baseline. A comparação válida no Teste 2 foi:

- Cobertura: 2/2 endereços e 2/2 paradas individuais, na ordem 1 → 2; prova de rede: veículo 2/2 trechos e caminhada 4/4 segmentos.
- Referência humana recalculada: score 155,055 s = 62,055 s de A* veicular + 60 s de overhead + 33 s de caminhada; 311,527 m de veículo e 46 m de caminhada (38 m pela rede + 8 m de acesso).
- Busca conjunta: score 136,968 s = 59,968 s de A* veicular + 60 s de overhead + 17 s de caminhada; 311,527 m de veículo e 24 m de caminhada (16 m pela rede + 8 m de acesso). Resultado 18,087 s menor (−11,7%).
- A primeira âncora escolhida foi `(-22.9830556, -43.2070258)`, na Rua Barão da Torre. A referência tinha `(-22.9830498917, -43.2071317116)`; os pontos ficam a aproximadamente 10,9 m. A segunda âncora permaneceu igual à referência. Isso reproduz a decisão observada de parar na rua vizinha e caminhar, mantendo a entrega e a próxima parada; a busca encontrou posição ligeiramente diferente e melhor no objetivo atual.
- A execução usou LNS com 499 avaliações, 373 âncoras viárias e 56 configurações de grupo. O diagnóstico registra limite de geração e vizinhança; portanto, é o melhor candidato encontrado dentro do orçamento, não uma prova de ótimo global. A execução anterior com 5.000 avaliações não concluiu em tempo prático; o limite 500 tornou a tentativa utilizável sem remover a exploração de âncoras.

O `DataCloneError` observado em um log anterior não impediu aquela rodada de concluir e não explica a tentativa longa posterior; não o atribuir ao solver sem nova evidência. A validação manual válida confirma o mecanismo no Teste 2, mas não encerra a validação da tarefa. Permanecem os testes 1, 3/1, 3/2 atualizado e as opções do teste 4, além da inspeção visual do circuito/âncora no mapa.

O Chrome continuou bloqueando a navegação automatizada para `chrome://extensions`; o agente não alterou a permissão nem usou outra superfície para contornar o bloqueio. Se for necessário importar os pacotes JSON no laboratório para os demais mapas, o operador deve habilitar manualmente “Allow access to file URLs” na extensão. Os dossiês e JSONs continuam disponíveis para análise estática enquanto isso.

### Gates após o orçamento de 500 avaliações

- Tipos: aprovado, `docs-mentor/.evidencias/logs/TASK-BG-081-tipos-1791991427123.log`.
- Lint: aprovado, `docs-mentor/.evidencias/logs/TASK-BG-081-lint-1791991452092.log`.
- Build: aprovado, `docs-mentor/.evidencias/logs/TASK-BG-081-build-1791991512951.log`.
- Suíte completa: falhou nos testes da integração OR-Tools/Python já ausente/incompatível no ambiente. Evidência: `docs-mentor/.evidencias/logs/TASK-BG-081-testes-1791991492818.log`.
- Testes focados depois da alteração do orçamento: 4 arquivos, 58 testes passaram (`timeAwareRoadProvider`, `jointRouteSearch`, `runner` e `registry`).

O estado da tarefa permanece aberto e a validação humana completa continua pendente; não registrar `## Desfecho` nem finalizar nesta etapa.

## Evidência manual adicional — Teste 1 e geração de candidatos

Após o operador habilitar “Allow access to file URLs” na extensão do Chrome, a importação local do JSON do Teste 1 e a execução com `A* por tempo` concluíram. A malha usada tinha 769 nós; a referência teve prova de rede em 2/2 trechos veiculares e 5/5 segmentos a pé. A referência recalculada marcou 155,4 s; a busca conjunta marcou 164,3 s (+5,7%), conservando 3/3 entregas. A busca escolheu três paradas individuais, 314 m de veículo e 20 m de caminhada, enquanto a referência usou duas paradas, 314 m de veículo e 46 m de caminhada. A parada extra adicionou 30 s de overhead; a economia de caminhada e dois segundos veiculares não compensou esse custo. Portanto, no Teste 1 a versão atual não reproduziu a escolha humana nem encontrou score melhor dentro da execução observada. A execução contabilizou 500 avaliações e aproximadamente 3,1 s de CPU reportada.

No Teste 3/1, o JSON atualizado foi importado com 3/3 endereços e 4 pacotes; a execução foi iniciada sobre a malha OSM de 719 nós com A* por tempo. Ela permaneceu em andamento por mais de 90 s observados, sem resultado ainda. Um clique no botão de cancelar registrou `DataCloneError: PointerEvent object could not be cloned` em `useLabRunner.ts`: o callback recebe o evento como `reason` e tenta passá-lo ao worker. O botão não cancelou a execução. Essa falha de cancelamento é um defeito concreto encontrado durante a validação; qualquer correção fora dos arquivos já aprovados no plano deverá ser replanejada antes de alterar o escopo.

O tempo longo do Teste 1/3/1 parece ocorrer na preparação síncrona do conjunto de alternativas, pois a avaliação reporta cerca de 3 s de CPU mesmo quando o tempo de parede excede 90 s. Isso é uma hipótese baseada na telemetria atual, não uma medição direta por fase. Investigar limites de geração e instrumentação antes de chamar a busca de utilizável para casos de três ou mais endereços.

## Evidência manual adicional — Teste 3/1 interrompido e Teste 4/opção 1

A execução do Teste 3/1 permaneceu sem resultado por mais de dois minutos. O pedido de cancelamento falhou pelo `DataCloneError` descrito acima; a página foi recarregada para terminar o worker. O cenário importado permaneceu no laboratório, mas nenhuma saída dessa tentativa será comparada ou registrada como válida.

No Teste 4/opção 1, com 2/2 entregas, o A* recalculou a referência com prova de rede em 2/2 trechos veiculares e 4/4 segmentos a pé. Referência: 230,7 s; busca conjunta: 195,0 s (−15,5%). A referência percorreu 233 m de veículo e 166 m a pé, em duas paradas; o solver percorreu 666 m de veículo e 4 m a pé, também em duas paradas. O overhead e o serviço são iguais entre candidatas, e o ganho vem de reduzir a caminhada apesar do percurso veicular mais longo. O solver usou 499 avaliações, reportando 2,607 s de CPU. Resultado elegível e conectado; a opção humana não foi promovida para a entrada do solver.

A permissão de “Allow access to file URLs” foi habilitada pelo operador e os JSONs agora podem ser importados. A latência de importação variou de 29 s a 257 s entre arquivos de 8 KB; isso é uma peculiaridade operacional observada, separada do tempo de cálculo reportado pelo solver.

### Correção de interpretação — uso concorrente do navegador

O operador informou que também estava interagindo com o navegador durante as tentativas e que pode ter clicado em controles errados. Portanto, as latências de importação, o estado incompleto do Teste 3/1 e a tentativa da opção 2 não demonstram erro de importação nem lentidão do algoritmo; ficam sem valor de validação até repetição coordenada. Tratar os números completos que apareceram no Teste 1 e no Teste 4/opção 1 como observações provisórias, não como evidência final, pois a concorrência pode ter alterado o fluxo.

A inspeção estática continua mostrando que `RunControls.tsx` entrega `onCancel` diretamente a `onClick`, enquanto a função `cancelRun` aceita um motivo textual. Quando o callback recebe o evento do botão, o hook tenta enviá-lo ao worker; o `DataCloneError` observado é compatível com esse caminho, mas a ocorrência manual desta sessão também deve ser repetida sem interação concorrente antes de afirmar impacto real.

## Revalidação isolada no navegador — pacote completo de casos

Depois que o operador deixou somente a aba do laboratório para esta execução, os JSONs foram reimportados e os casos foram rodados com `A* por tempo` e a receita `Busca Conjunta de Paradas, Ordem e Âncoras`. A referência humana foi recalculada no mesmo grafo e comparada pelo tempo de veículo + overhead de parada + caminhada. O tempo de entrega ficou igual entre candidatas do mesmo cenário, conforme a regra do experimento.

- **Teste 2:** importação e execução concluídas. Referência 155,1 s; busca conjunta 137,0 s (−11,7%). Ambas mantiveram duas paradas na ordem 1 → 2 e 312 m veiculares; a caminhada caiu de 46 m para 24 m. O overhead das duas paradas e o tempo de entrega foram iguais. A âncora da primeira parada foi deslocada cerca de 10,9 m para a rua vizinha, reproduzindo a decisão manual descrita pelo operador e reduzindo o tempo total.
- **Teste 1:** importação concluída com 3/3 endereços e malha de 769 nós. A busca ficou em “Executando” por mais de três minutos sem resultado; a página foi recarregada para interromper a tentativa. Não há resultado de solver válido neste caso.
- **Teste 4, opção 1:** referência 230,7 s; solver 195,0 s (−15,5%). A referência percorreu 233 m de veículo e 166 m a pé; o solver percorreu 666 m de veículo e 4 m a pé, preservando duas paradas. A menor caminhada compensa o trecho veicular mais longo no objetivo acordado.
- **Teste 4, opção 2:** referência 225,0 s; solver 195,0 s (−13,3%). Entre as duas opções humanas, a opção 2 é 5,7 s mais rápida que a opção 1 sob o mesmo A* e a mesma fórmula. A busca encontrou a mesma solução de 1 → 2 que na opção 1, com 666 m de veículo e 4 m a pé; portanto, não dependeu da referência importada para escolher a candidata.
- **Teste 3, opção 1:** referência 257,4 s; busca conjunta 227,9 s (−11,5%). Ambas tiveram três paradas, 8 m de caminhada, 390 s de serviço e 90 s de overhead. O tempo veicular caiu de 161 s para 132 s. A ordem humana era 3 → 4 → 1; o solver encontrou 1 → 3 → 4, preservando as 3 entregas e 4 pacotes. A tela atual mostra prova de rede para 3/3 trechos veiculares e 6/6 segmentos a pé.
- **Teste 3, opção 2 (JSON corrigido):** importação concluída com 3 entregas e 4 pacotes, confirmadas pelo cenário e pelo romaneio `romaneio-teste-3-3-paradas.xlsx`. A busca permaneceu em “Executando” por mais de cinco minutos sem resultado; a página foi recarregada. Essa tentativa não comprova falha de importação nem fornece score comparável.

As importações tiveram tempos de parede muito variáveis, de cerca de 6,5 s a 210 s; esses tempos não são tempo de solver. Nas quatro buscas concluídas, a telemetria de CPU reportou aproximadamente 2,5–2,9 s, enquanto o tempo de parede da interface variou de menos de 30 s a cerca de 3,5 min. Os dois casos sem resultado foram encerrados com recarga, não com cancelamento.

Ao clicar em `Cancelar Execução` durante uma tentativa do Teste 4/opção 2, o console registrou `DataCloneError: PointerEvent object could not be cloned` em `useLabRunner.ts`; o cancelamento não concluiu e a página precisou ser recarregada. Isso confirma um defeito independente no fluxo do botão, mas a correção toca a integração da UI e deve ser replanejada antes de sair do escopo de algoritmo já aprovado.

Conclusão parcial desta revalidação: o mecanismo reproduziu o deslocamento de âncora do Teste 2, melhorou o tempo nos dois casos terminados do Teste 3/1 e venceu as duas referências do Teste 4. Não encontrou melhoria no Teste 1 numa tentativa sem resultado, e o Teste 3/2 atualizado também não terminou no tempo observado. Portanto, há evidência de capacidade útil, mas ainda não de desempenho consistente em todos os casos ou de ótimo global. A tarefa continua aberta; esta seção não é `## Desfecho` e não autoriza finalização.

## Reclassificação do Teste 2 e causa do resultado com Valhalla

O operador esclareceu que, para a hipótese de edição de âncora e agrupamento, **somente o Teste 2 é válido**. Nos demais cenários já havia caminhos melhores sem editar a âncora; seus resultados anteriores não demonstram nem refutam essa capacidade. Os dois dossiês anexados nesta rodada tratam do mesmo romaneio/roteiro e comparam `Local (A*)` e `Valhalla (Local)`.

- No dossiê `run_2026-10-15T00-23-52-289Z` (`Local (A*)`), `Agrupamento Dinâmico por Custo de Rota` marcou 350,44 s, com 312 m de veículo e 24 m a pé; a referência marcou 374,44 s, com os mesmos 312 m de veículo e 46 m a pé.
- No dossiê `run_2026-10-15T00-22-58-404Z` (`Valhalla (Local)`), a mesma receita marcou 437,00 s, com 985 m de veículo e 8 m a pé. A avaliação não mostra que Valhalla tenha comparado âncoras alternativas e rejeitado a edição.
- Em ambos os dossiês, `Busca Conjunta de Paradas, Ordem e Âncoras` aparece como `N/D`, com a razão de que exige o provedor `A* por tempo`. Portanto, esses dois dossiês não executaram a busca conjunta nova, nem no `Local (A*)` comum nem no Valhalla.

A causa técnica identificada para a receita dinâmica é que `prepareLabRun.ts` cria `ValhallaRoadProvider` sem grafo de busca de âncoras; ao contrário, `LocalRoadProvider` e `TimeAwareRoadProvider` expõem `anchorSearchGraph`. `runner.ts` passa `roadProvider.anchorSearchGraph` ao agrupamento dinâmico. Quando o valor falta, `dynamicGrouping.ts` retorna as paradas singleton iniciais com o diagnóstico “grafo viário local ausente”, sem chamar o gerador de alternativas. O runner ainda avalia essa saída como candidata da receita. Assim, no dossiê Valhalla, o resultado do agrupamento dinâmico é uma avaliação sem refinamento de âncora, e não uma busca que decidiu manter a âncora.

Há uma segunda condição para dar suporte real: `ValhallaRoadProvider` aquece a matriz N×N antes da receita, apenas com pontos do cenário, extremos e referência (`collectScenarioPoints`). Âncoras descobertas depois pela busca não estariam nessa matriz; a integração teria de definir como preparar/avaliar esses pontos candidatos com Valhalla. Portanto, apenas expor o grafo OSM ao provedor Valhalla não bastaria para uma comparação correta.

O gerador compartilhado de alternativas amostra pontos sobre segmentos OSM, incluindo projeções, extremos e amostras a cada `sampleStepMeters`; não modela se o local permite parar nem uma distância mínima de cruzamentos. A âncora observada no meio do cruzamento é conectada à malha, mas operacionalmente inválida. A próxima rodada deve tratar segurança/viabilidade de parada como requisito explícito de elegibilidade de âncora.

Esta reclassificação substitui, para a hipótese de edição de âncora, a leitura anterior de “sucesso/falha” dos Testes 1, 3 e 4. Nenhuma mudança de código foi feita nesta investigação. A tarefa permanece aberta para o operador concluir e preparar a segunda rodada de casos.


## Análise documental dos novos romaneios A a E

Por pedido do operador, foi criada e aplicada a habilidade pessoal `analisar-raciocinio-de-roteirizacao`, em `/home/th/.codex/skills/analisar-raciocinio-de-roteirizacao/SKILL.md`. Escopo desta rodada: somente os novos A, B, C, D (duas opções) e E; os testes numéricos antigos não foram usados como evidência para as novas conclusões. Os seis vídeos foram observados por amostragem de 1 quadro/s em toda a duração, conciliados com capturas, JSONs finais e rodadas fornecidas. Não houve implementação nem execução de solver nesta revisão.

Os documentos ficam na pasta indicada pelo operador no checkout principal: `__utilidades-back-office__/romaneios/testes/analise-raciocinio-A-E.md` e `analise-algoritmica.md` em A, B, C, E e nas duas subpastas de D. A análise geral anterior foi revisada, preservando as nove respostas atribuídas ao operador. Os dossiês gerados das rodadas foram preservados como fontes. As análises registram sequência, âncoras finais, evidências por intervalo, hipóteses concorrentes, formas de adaptação/criação/combinação e experimentos ainda não executados.

Achados: B exige considerar atender cedo com âncora na rua vizinha; D demonstra vantagem de adiar uma visita para uma passagem posterior; E combina âncora e posição do grupo 5+6 na sequência. O score ponderado da rodada não equivale ao objetivo humano de tempo físico. As rodadas fornecidas usam caminhada de 1,3889 m/s e peso comum 1,5, diferentes de 1 m/s e peso 1 registrados pelo operador. O JSON da rodada E por tempo ainda não está na pasta; nesse caso, a fonte quantitativa é o dossiê Markdown. Não se atribuiu ótimo nem causa definitiva às truncagens da Busca Conjunta.

Requisitos/lacunas a investigar: representar a área operacional proibida do cruzamento; conferir continuidade de conversões e restrições entre pernas, pois o A* por tempo começa cada busca sem aresta anterior; rastrear diversidade de candidatos, sementes e vizinhanças antes dos cortes. A receita conjunta do catálogo limita efetivamente a etapa exata a 150 avaliações e o total a 500. Propostas incluem controles de decisões fixas, refinamento alternado, busca conjunta com sementes/diversidade, várias continuações e referência discreta para casos pequenos. São hipóteses de investigação; nenhuma foi aprovada como mudança de arquitetura ou implementada aqui.

Verificações desta entrega: habilidade instalada passou em `quick_validate.py`; links e hashes de fontes nos documentos foram conferidos; seis JSONs finais têm cobertura de entregas sem repetição. Essas verificações não são gates do produto nem validam uma nova rota. Não foram identificados novos achados de segurança, exposição de dados pessoais ou gate vazio nesta inspeção limitada. A tarefa continua aberta, sem autorização de fechamento, commit ou publicação nesta rodada.


## Plano aprovado — família de receitas para os novos A a E

Plano solicitado pelo operador, preservado integralmente abaixo. O usuário autorizou sua implementação e, em seguida, autorizou acrescentar ao laboratório a exportação separada do snapshot do grafo. Esta autorização não inclui fechamento, commit, integração ou publicação. Fonte original no checkout principal: `__utilidades-back-office__/romaneios/testes/plano-receita-A-E.md`.

<!-- task-bg081:plano-a-e-proposto:inicio -->
# TASK-BG-081 — Plano proposto para reproduzir as decisões dos novos testes A a E

**Estado:** implementação autorizada pelo usuário. Escopo de evidência: A, B, C, D com duas opções e E. Fontes locais: `analise-raciocinio-A-E.md` e os seis `analise-algoritmica.md`. Este plano substitui como proposta técnica as recomendações genéricas da revisão; não altera o histórico das implementações anteriores.

## 1. Resultado pretendido e escolha de abordagem

Criar uma nova família experimental de receita que escolha conjuntamente **agrupamento, âncora, circuito a pé e sequência veicular**, explorando mais de uma continuação. O objetivo é chegar às decisões humanas quando vantajosas, ou encontrar uma solução operacional com tempo igual ou menor. Não se exige imitar os cliques nem copiar as coordenadas humanas.

Recomendação: **duas variantes de busca sobre o mesmo modelo e avaliador**, aproveitando o laboratório existente:

| Variante proposta | Identificador proposto | Papel |
|---|---|---|
| Busca Conjunta com Portfólio | `joint-route-portfolio-v2` | Parte de várias soluções válidas independentes e aplica movimentos de ordem, grupos e âncoras com exploração equilibrada |
| Busca Conjunta com Continuação | `joint-route-lookahead-v2` | Mantém vários estados parciais por grupos/âncoras e compara suas continuações, antes de refinar as melhores soluções completas |

A receita `joint-route-search-v1` e o Agrupamento Dinâmico serão controles. Seus limites não passam a ser regras da nova família. A primeira variante aproveita mais a lógica existente; a segunda investiga diretamente a capacidade de comparar próximos destinos diferentes a partir de cada âncora. Ambas são hipóteses a medir, sem promessa de ótimo global.

O trabalho necessário ultrapassa mudar parâmetros no catálogo: inclui representação de candidatas, geração, exploração e avaliação de trânsito entre paradas. Tudo ficará no laboratório, reutilizando os módulos do aplicativo por importação. Não há alteração planejada de persistência ou dos fluxos do aplicativo.

## 2. Contrato de tempo e viabilidade

`J = trânsito veicular + caminhada + overhead das paradas`

- Configuração da rodada A–E: A* por tempo; caminhada **1 m/s**, peso **1**; overhead **30 s por parada**; partida do respectivo JSON e término livre.
- Esses valores são configuração explícita da rodada, não constantes escondidas no solver. A receita deve respeitar e registrar as configurações efetivas do usuário.
- Serviço das mesmas entregas fica fora da escolha e identificado no total apresentado. Distância permanece uma medida explicativa.
- Conversões, retornos e semáforos entram uma vez no trânsito; overhead é o ato de parar/retomar, sem duplicar manobras já cobradas pelo motor.
- A âncora do veículo é livre; a entrada do endereço permanece fixa. A caminhada é pela rede e volta ao veículo, inclusive na última parada.
- Cobertura exata de todas as entregas, sem repetição; capacidade por parada mantida quando declarada. Sem fallback em linha reta elegível.
- Parar dentro da área de um cruzamento é proibido. Não interpretar nó conectado ou ícone no mapa como estacionamento válido.
- Não impor um teto rígido de caminhada ou a regra “não atravessar o próximo cruzamento”. Podas por tempo precisam de limite inferior válido; prioridades heurísticas devem ser declaradas como prioridades.
- Guardar tempos em precisão de cálculo e arredondar na apresentação. A implementação atual arredonda caminhada por parada; o novo protocolo deve evitar que esse arredondamento altere artificialmente a vantagem de fundir/separar.

Comparar uma nova execução completa com sua referência recalculada na mesma configuração. Os tempos e scores antigos dos dossiês não serão usados como limiares de aprovação.

## 3. Fatos do código que determinam o plano

Base de implementação inspecionada: `/home/th/.codex/worktrees/anchor-refinement/eu-roteirizo-ubuntu`. Base dos dados/documentos: `/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu`. Há alterações locais existentes em ambos; preservar essas alterações e trabalhar a implementação no checkout da tarefa, sem trocar o ramo da pasta principal.

Todos os caminhos de código nas próximas seções são relativos a `__utilidades-back-office__/routing-lab/`, salvo indicação diferente.

| Evidência inspecionada | Consequência |
|---|---|
| `algorithms/jointRouteSearch.ts`, `makeCandidatePool`: permutações de membros consomem o limite de configurações | Separar escolha de grupo/âncora da otimização interna da caminhada |
| Mesmo arquivo: grupos maiores são priorizados para enumeração/sementes | Preservar diversidade de tamanhos e ruas, sem declarar grupos grandes inválidos |
| Mesmo arquivo: até 75% da vizinhança é reservada primeiro para pares de âncoras; outras trocas podem nem entrar antes do corte | Intercalar famílias de movimentos e contar o que chegou a ser avaliado |
| Mesmo arquivo: vários movimentos reordenam por `importedSequence` | Separar a chave canônica de identidade da ordem real da rota; fusões e transferências devem testar posições de inserção |
| `core/registry.ts`: receita atual usa 150 avaliações na etapa exata e 500 totais | Comparar limites efetivos e tempo total, incluindo geração e sementes, sem supor que os defaults internos estejam em uso |
| `core/runner.ts`: referência é tratada separadamente; há restrição da busca conjunta a A* por tempo | Reutilizar a barreira da referência e a elegibilidade de motor; verificar também preparação de grafos/caches |
| `providers/timeAwareAStar.ts`: uma perna começa sem aresta anterior/restrição pendente | Modelar continuidade ao atravessar uma parada; uma conversão não pode desaparecer na fronteira de duas buscas |
| `core/evaluateGrouped.ts`: soma pernas independentes e arredonda caminhada por parada | Adicionar perfil explícito de avaliação contínua/precisa, usado igualmente por busca e comparação |
| `node/snapshotAdapter.ts`: leitura de `coords/adj` reconstrói o grafo sem `turnRestrictions` | Preservar restrições na ida/volta do snapshot; o replay não pode parecer mais barato por perder regras |
| `src/utils/routing/graph.ts`: grafo atual não contém largura/contorno de ruas | Contorno de cruzamento exige evidência geométrica adicional ou aproximação explicitamente identificada |

Não atribuir a falha a uma só dessas causas sem localizar, pelo trace, onde a alternativa relevante foi perdida.

## 4. Modelo compartilhado das duas variantes

### 4.1 Candidata de parada

Uma opção representa `(entregas cobertas, âncora no segmento, estado veicular, circuito pedestre, evidência de parada)`. Não deve embutir a posição humana como preferência, nem confundir sua identidade com a posição na sequência.

Reutilizar `generateAnchorAlternatives` de `src/utils/routing/autoRouteAnchors.ts` como matéria-prima, por meio de um adaptador exclusivo do laboratório. Acrescentar alternativas nos segmentos incidentes às esquinas, antes/depois da área proibida, preservando a frente do endereço como alternativa quando operacionalmente válida. Isso vale tanto para singleton como para grupo.

Separar os limites de **posições**, **subconjuntos** e **circuitos pedestres**. Distribuir a geração entre ruas, tamanhos e entregas; expandir o raio em etapas configuráveis se necessário. O limite computacional deve produzir diagnóstico de cobertura incompleta, não uma alegação de que não existe solução melhor fora dele.

Resolver o circuito interno sob demanda para cada grupo/âncora e guardar o resultado em cache. Para os pequenos grupos desta rodada, comparar ordens pela avaliação pedestre canônica; se usar programação dinâmica com custos entre pares, primeiro demonstrar que esses custos preservam as regras/side hints do provedor. Caso haja truncagem interna, declarar que o circuito é aproximado.

Uma amostra inicial de segmentos pode ser mais espaçada, seguida de refinamento nos segmentos promissores. Refinar também a solução completa para reduzir a perda por discretização. O espaçamento não deve ser ajustado caso a caso para coincidir com a coordenada humana.

### 4.2 Área operacional de parada

Introduzir contexto local de áreas de cruzamento, com geometria, origem e nível de confiança. Para os testes, a geometria pode ser produzida de metadados OSM disponíveis ou de contornos geográficos conferidos uma vez no mapa. Esses contornos são dados da rua, independentes das soluções e das âncoras humanas.

Quando faltarem larguras, a estimativa por geometria/classe de via deve ser identificada como estimativa. Não declarar uma distância fixa ao centro como regra do humano. A classificação deve distinguir proibida, fora da área conhecida e incerta. Uma candidata incerta pode participar de exploração identificada, mas não sustenta o aceite operacional final sem resolução da incerteza.

O mesmo filtro vale para geração, sementes, vizinhanças e avaliação final. Filtrar só o resultado final pode deixar a busca inteira explorando pontos inválidos. Não presumir que uma âncora padrão é válida apenas por ser padrão.

### 4.3 Trânsito contínuo

Propor uma capacidade opcional do provedor do laboratório para avaliar uma sequência ordenada de âncoras com continuidade de estado. O contrato atual `findRoute(from,to)` permanece disponível para os usos existentes.

No A* por tempo, o estado deve preservar a aresta/sentido de chegada e as informações de restrição e semáforo que afetam o futuro. Para uma sequência fixa, considerar estados de chegada alternativos; carregar só a chegada mais barata de cada perna pode eliminar uma chegada um pouco mais cara que permita a melhor saída.

Desenho recomendado: busca sobre `(próxima parada obrigatória, nó, aresta anterior, restrição pendente, estado de semáforo/rotatória)`, reutilizando os custos de transição do motor. A passagem por uma âncora avança a sequência sem apagar o histórico. A avaliação retorna pernas e eventos, atribuindo cada custo uma única vez. Cache precisa incluir estado e perfil de custo; apenas o par de coordenadas é insuficiente.

A primeira versão dessa capacidade pode usar heurística conservadora ou nula, até demonstrar admissibilidade. Uma avaliação posterior do traçado costurado serve como diagnóstico, mas não substitui uma busca capaz de escolher outra chegada quando isso muda o melhor futuro.

O novo perfil será explícito e serializável no manifesto. Busca, sementes, referência e ranking final usam o mesmo perfil. Os resultados do perfil legado ficam identificados separadamente. A regra de parada não redefine as restrições físicas de circulação.

Transportar o perfil e seu contexto operacional como campo opcional, versionado, das premissas da rodada (`OperationalAssumptions`), incluindo política de precisão e áreas geográficas/evidência necessárias. Validar a estrutura na resolução de configuração. Assim, o runner, a referência e os snapshots recebem a mesma política sem ler um arquivo externo oculto. Campos ausentes conservam o protocolo legado. A nova família exige o perfil compatível; não compara uma candidata sob o novo modelo com referência calculada pelo antigo. O harness fornece a configuração completa, sem mudar silenciosamente a velocidade de caminhada selecionada no navegador.

## 5. Busca com Portfólio

1. Construir sementes independentes: ordenação individual por inserção econômica e vizinho viário, resultados de agrupamento admissíveis e versões refinadas. Reutilizar `cheapestInsertion.ts`, `nearestNeighbor.ts`, `dynamicGrouping.ts` e construtores de paradas quando seus contratos forem compatíveis.
2. Não depender de quais outras receitas o usuário marcou no laboratório. A composição interna declara suas sementes e cobra toda a sua preparação no orçamento/telemetria.
3. Reavaliar cada semente com o perfil comum e o filtro operacional. Sementes não válidas não podem estabelecer o incumbente; reparar ou descartar com motivo explícito.
4. Manter a melhor solução completa válida desde o início. Ao interromper, retornar a melhor conhecida com o estado real de truncagem/cancelamento. Garantia restrita: não piorar frente às sementes válidas efetivamente avaliadas.
5. Intercalar iteradores de movimentos: mudar âncora; trocar duas âncoras; realocar parada e reotimizar sua âncora; trocar ordem; fundir; dividir; transferir endereço; melhorar circuito. Remover duplicatas antes de consumir vagas úteis de avaliação.
6. Para fusão/divisão/transferência, explorar posições na sequência atual; não restaurar silenciosamente a ordem importada. Dar chance de avaliação a cada família quando o orçamento permitir e registrar famílias que ficaram sem cobertura.
7. Guardar mais de uma solução completa diversa para reinício/destruição e reconstrução, em vez de voltar sempre à mesma composição. Aceitar mudanças intermediárias controladas se forem necessárias para sair de um mínimo, preservando o melhor resultado completo.
8. Fazer refinamento final de âncoras dentro de segmentos válidos e reavaliar o custo completo.

O orçamento será comum à composição, com custos de geração, circuitos, sementes, avaliações e refinamento visíveis. A primeira comparação usa o orçamento atual de 500 avaliações; depois compara patamares pré-declarados, iguais para as variantes. Não aumentar orçamento até acertar um caso e chamar isso de evidência geral.

## 6. Busca com Continuação

Construir estados parciais com entregas já atendidas, sequência, custo acumulado e estado veicular relevante. Expandir cada estado por várias opções de `(próximo grupo, âncora, circuito)`. Assim, uma âncora pode apontar para 3+4 e outra para um grupo diferente, sem obrigar ambas a usar a mesma candidata seguinte.

Manter uma frente limitada de estados com diversidade de entregas atendidas e localização/chegada, por busca em feixe. Não fundir estados só porque atendem o mesmo subconjunto: a posição e a direção de saída podem mudar o futuro. Uma dominância definitiva exige mesmo estado futuro suficiente; diversidade entre estados distintos é uma decisão heurística.

Para ordenar o feixe, combinar custo acumulado e estimativa de conclusão, mantendo separado um limite inferior comprovado de uma simples estimativa. Completar soluções parciais promissoras com uma construção econômica fornece limites superiores. Uma caminhada longa não permite descartar sozinha uma alternativa cujo trânsito futuro possa compensar.

As melhores rotas completas alimentam o refinamento da variante anterior. Essa variante também recebe as mesmas sementes válidas para conservar uma saída completa sob orçamento. Largura do feixe, antecipação, geração e orçamento entram no snapshot da receita. A medição comparará custo total da composição e não apenas a última fase de busca.

## 7. O que cada teste deve discriminar

| Caso | Comportamento a investigar | Controle que deve revelar a falta da capacidade |
|---|---|---|
| A | Descobrir dois pares e âncora do grupo 4+5 na Barão, ou solução operacional melhor | Âncoras só em frente aos membros; filtro de cruzamento desligado |
| B | Considerar 1 cedo com âncora na Maria Quitéria e 3+4 na Barão | Proibir mudança de singleton; permitir só uma continuação; adiar sempre 1 |
| C | Considerar par 2+1, trio 3+6+4 e seus acessos pela rede | Gerar apenas pares; minimizar só caminhada; ignorar ordem pedestre do trio |
| D | Comparar atender 1 cedo a pé com visitá-lo depois pela Redentor | Ordem fixa; realocar sem reotimizar âncora; escolher só menor veículo |
| E | Considerar 5+6 entre 2 e 1, com âncora na Redentor | Fixar a ordem base e liberar apenas as âncoras |

Esses são alvos de diagnóstico. O aceite final permite uma configuração diferente que seja válida e tenha menor tempo. D/opção 2 é referência alternativa ruim, não uma sexta entrada diferente a ser aprendida: as duas opções devem gerar a mesma saída da receita quando as entradas operacionais forem iguais, independentemente da referência anexada.

## 8. Entrega por ondas e arquivos

O escopo total é XG por quantidade e carga de decisões. Conforme ADR-012, reavaliou-se a divisão: manter a investigação na TASK-BG-081, como solicitado, com ondas sequenciais e evidências próprias. Não criar novas tarefas nem declarar todo o plano como executado de uma vez. Detalhar novamente a próxima onda se aparecer mudança material.

### Onda 1 — Protocolo reproduzível e diagnóstico inicial

| Arquivo | Mudança planejada |
|---|---|
| `node/benchmarkHumanRoutes.ts` — novo | Executar exclusivamente A–E com um protocolo explícito, referência separada, snapshots locais e relatório comparativo; delegar cálculos ao runner/provedores canônicos |
| `node/benchmarkHumanRoutes.test.ts` — novo | Verificar protocolo, escopo A–E, referência isolada, cobertura, premissas e reprodutibilidade sem rede |
| `node/snapshotAdapter.ts` | Preservar grafo dirigido e todas as restrições nos formatos serializados usados pelo replay |
| `node/snapshotAdapter.test.ts` — novo | Ida/volta com conversão proibida e relação via-way, em grafo pequeno |
| `algorithms/jointRouteSearch.test.ts` | Acrescentar casos discriminatórios pequenos de ordem+âncora e cobertura de movimentos; medir o comportamento atual antes da nova variante |

Dados gerados: snapshot de grafo, semáforos, configuração e hashes em saída própria do laboratório. Reutilizar `node/run.ts` e sua API `runLabCli`, que já aceita premissas e semáforos; não inventar flags CLI que ainda não existem. Não alterar fórmulas globais para corrigir esta rodada.

**Aceite:** repetir o replay offline conserva custos/validez dentro da precisão de cálculo; todos os casos são os novos A–E; entrada do solver não contém roteiro humano. O JSON antigo ausente de E por tempo não impede uma nova avaliação de `teste-E.json`; apenas limita a auditoria daquela rodada passada.

### Onda 2 — Avaliação coerente da caminhada e do trânsito

| Arquivo | Mudança planejada |
|---|---|
| `core/types.ts` | Perfil opcional de avaliação e evidência necessária, compatível com snapshots antigos |
| `core/executionConfiguration.ts` e `.test.ts` | Validar e serializar o perfil/contexto opcional, recusando formato desconhecido sem descartar silenciosamente suas regras |
| `providers/localRoadProvider.ts` | Capacidade opcional de sequência contínua no contrato local, sem obrigar todos os motores a implementá-la |
| `providers/timeAwareAStar.ts` e `.test.ts` | Busca por sequência com histórico de transições, reutilizando custos e respeitando restrições |
| `providers/timeAwareRoadProvider.ts` e `.test.ts` | Expor capacidade, caches por estado/perfil e decomposição de eventos |
| `core/evaluateGrouped.ts` e `.test.ts` | Selecionar perfil, consumir sequência e preservar precisão dos tempos pedestres |
| `core/referenceEvaluation.ts` e `.test.ts` | Aplicar exatamente o mesmo perfil à referência |

**Aceite:** uma conversão/retorno proibido não fica permitido por inserir uma parada; custo não some na fronteira nem é contado duas vezes; chegada alternativa pode vencer pelo futuro; caminhada/overhead/serviço continuam conciliáveis. Onde um motor não oferecer o perfil, devolver incompatibilidade explícita.

Esta onda alcança XG pela contagem dos arquivos mantidos. A mudança é coesa: tipo, normalização, motor, provedor e dois avaliadores precisam concordar sobre o mesmo perfil. Executar em dois passos internos (contrato/normalização e depois motor/avaliação), com integração e prova conjunta, conforme a exceção fundamentada da ADR-012; não declarar o contrato entregue enquanto os consumidores ainda o ignorarem.

### Onda 3 — Candidatas operacionais e pool diverso

| Arquivo | Mudança planejada |
|---|---|
| `algorithms/operationalAnchors.ts` e `.test.ts` — novos | Classificar áreas proibidas/incertas, gerar posições admissíveis nos segmentos e registrar origem/confiança |
| `algorithms/jointRouteCandidates.ts` e `.test.ts` — novos | Grupo/âncora separados da ordem pedestre; geração incremental e diversidade antes dos cortes |
| `algorithms/jointRouteModel.ts` e `.test.ts` — novos | Contratos locais compartilhados, cache de circuitos e avaliação completa delegada ao avaliador canônico |

Contexto geográfico gerado/conferido: áreas de cruzamento do snapshot, independentes das soluções. Reutilizar gerador do aplicativo sem alterá-lo. A mesma política deve checar referências e candidatas; um conflito entre aproximação geométrica e local humano precisa de inspeção, sem invalidar automaticamente o humano pela aproximação.

**Aceite:** singleton pode usar rua adjacente; trio e pares sobrevivem à presença de grupos maiores; andar não atravessa quadra; âncora proibida não volta por semente/refinamento; truncagem é rastreável por tamanho/rua/fase.

### Onda 4 — Receita com Portfólio e movimentos conjuntos

| Arquivo | Mudança planejada |
|---|---|
| `algorithms/jointRouteSearchV2.ts` e `.test.ts` — novos | Sementes, conservação do incumbente, famílias de movimentos intercaladas e realocação+âncora |
| `core/runner.ts` e `.test.ts` | Despachar nova estratégia, perfil comum, grafo/contexto e diagnóstico; reforçar isolamento da referência |
| `core/registry.ts` e `.test.ts` | Registrar variante Portfólio com parâmetros serializáveis e restrição de motor explícita |

**Aceite:** saída nunca pior que a melhor semente válida avaliada; uma família não ocupa silenciosamente todas as vagas; movimentos não restauram a ordem importada; mudar/remover a referência não altera a solução. Os resultados de D com referências diferentes devem coincidir para o mesmo problema operacional.

### Onda 5 — Receita com Continuação

| Arquivo | Mudança planejada |
|---|---|
| `algorithms/jointRouteLookahead.ts` e `.test.ts` — novos | Busca em feixe com múltiplas combinações grupo/âncora/futuro e sem dominância incorreta |
| `core/runner.ts` e `.test.ts` | Encaminhar o segundo modo para o mesmo modelo/perfil e orçamento |
| `core/registry.ts` e `.test.ts` | Registrar a variante Continuação, incluindo largura/antecipação no snapshot |

**Aceite:** caso pequeno em que a melhor primeira decisão perde no roteiro completo; chegada/saída distintas não são fundidas; solução completa preservada ao interromper; comparação justa com a outra variante.

### Onda 6 — Comparação dos novos A–E e diagnóstico da lacuna restante

Reutilizar o harness da onda 1 para controles: tudo fixo; só âncoras; só ordem; ordem+âncoras; tudo livre. Executar as duas variantes em orçamento igual, com refinamento final, sem códigos especiais para ruas/IDs destes casos. Comparar erro de geração, modelo, poda e busca separadamente.

Se ainda houver divergência sem explicação, detalhar uma referência discreta pequena junto a `node/oracles.ts`/`.test.ts`, que já existem: enumeração independente/limites inferiores para os casos sintéticos mínimos. Esses oráculos existentes evitam chamar o avaliador/busca de produção; preservar essa independência. Uma enumeração de soluções que reutilize o custo canônico deverá ser identificada como referência apenas combinatória, em módulo separado, sem alegar prova independente do motor. Para A–E completos, só declarar ótimo se for possível esgotar o conjunto definido; limite ou timeout preserva o rótulo de melhor encontrado. Adaptar CP-SAT é alternativa a avaliar nessa etapa, sem nova dependência automática.

Esta onda também produz roteiro de conferência humana: abrir cada referência e candidata no laboratório, inspecionar ponto de parada e caminho a pé, conferir tempo físico e voltar aos controles B/D/E. Produzir relatório por caso e versão. Exportação para o aplicativo, se necessária à conferência, reutiliza o formato vigente e requer seu teste de contrato; não muda o significado de campos de âncora.

## 9. Critérios de aceite da família

| Critério | Evidência prevista |
|---|---|
| Configuração e isolamento corretos | `node/benchmarkHumanRoutes.test.ts` + `core/runner.test.ts`; alterar a referência não muda a candidata |
| Cobertura/viabilidade e entrada fixa do endereço | `algorithms/jointRouteCandidates.test.ts`, `jointRouteModel.test.ts` e `core/evaluateGrouped.test.ts` |
| Parada fora do cruzamento | `algorithms/operationalAnchors.test.ts` e inspeção dos contornos/âncoras finais nos seis registros |
| Conversão e restrição preservadas entre pernas | `providers/timeAwareAStar.test.ts` e `timeAwareRoadProvider.test.ts`, com contraprova ao remover o histórico |
| Busca mantém alternativas e pode mudar grupo/ordem/âncora juntos | `jointRouteSearchV2.test.ts` e `jointRouteLookahead.test.ts`, com casos pequenos que distinguem escolha imediata de conclusão |
| Não regressão frente às sementes | `jointRouteSearchV2.test.ts`; comparação dos valores reavaliados sob a mesma política |
| Meta da rodada humana | Para cada cenário A–E, solução operacional com `J ≤ J da melhor referência válida + ε numérico`, ou relatório explícito de que a meta ainda não foi alcançada |
| Reprodutibilidade e orçamento | Mesmo snapshot/seed/configuração reproduz resultado; tempo de parede, fases, avaliações e truncagens registrados; custo de sementes incluído |

`ε numérico` existe apenas para erro de ponto flutuante/precisão declarada; não será uma margem percentual para aceitar piora real. Se a discretização impedir o alvo, refinar/expandir ou registrar a falha. Mesmo número de paradas, proximidade à coordenada humana ou menor distância veicular não substituem o critério de tempo e viabilidade.

Como medida adicional, comparar com um oráculo simples em grafos sintéticos reduzidos que preserve o estado necessário. O oráculo combinatório pode reutilizar o custo canônico, mas não comprova a correção desse custo: a camada de trânsito precisa de suas próprias provas independentes de transição.

## 10. Alternativas profissionais e custo de oportunidade

O problema é uma roteirização conjunta veículo-pedestre com localização de paradas e cobertura de entregas; ordenar pontos fixos resolve apenas uma parte. Foram consideradas ferramentas existentes antes de propor nova lógica no laboratório.

| Alternativa | Reuso/benefício | O que restaria e decisão proposta |
|---|---|---|
| OR-Tools, Apache-2.0 | Já integrado; oferece estratégias de construção, busca local e limites configuráveis. [Documentação](https://developers.google.com/optimization/routing/routing_options), [licença](https://github.com/google/or-tools/blob/stable/LICENSE) | Adaptar cobertura de grupos sobrepostos, alternativas de âncora e custo por estado. Usar o adaptador atual como controle/semente quando compatível; avaliar CP-SAT para referência discreta. Não presumir que disjunções simples modelem o problema inteiro |
| VROOM, BSD-2-Clause | Solver de roteamento que aceita matriz própria. [Projeto](https://github.com/VROOM-Project/vroom), [licença](https://github.com/VROOM-Project/vroom/blob/master/LICENSE) | Exigiria integração nativa/serviço e camada de modelagem das decisões veículo-pedestre. Inferência: a troca não elimina as lacunas de geração/avaliação identificadas. Não adotar nesta rodada |
| PyVRP, MIT | Solver VRP com grupos de clientes entre as capacidades documentadas. [Documentação](https://pyvrp.org/), [licença](https://github.com/PyVRP/PyVRP/blob/main/LICENSE.md) | Avaliar como representar alternativas sobrepostas/circuitos e estado de manobra ainda seria trabalho do projeto; novo ambiente/adaptador. Não adotar antes de medir se o problema é realmente o backend de busca |

As limitações de adequação acima são avaliação deste desenho, não alegação de impossibilidade das bibliotecas. Economia de esforço estimada, com baixa confiança: para uma ordenação VRP convencional do zero, usar solver existente pouparia da ordem de semanas; nesta rodada, em que ordenadores já existem, a economia adicional demonstrada é **zero semanas**. Não há medição para uma estimativa mais precisa. A proposta evita refazer um VRP geral e concentra o trabalho nas decisões que os vídeos exigem.

Recomendação diferente de simplesmente “tunar a receita”: alinhar custo/viabilidade e corrigir cobertura da busca, depois comparar dois modos. Preocupação principal: obter um acerto por orçamento maior, usar âncora inválida ou ajustar a régua para fazer a referência vencer. Os controles e a separação da referência impedem usar isso como evidência de sucesso.

## 11. Impacto, decisões e proporcionalidade

**Alcance:** módulos do laboratório e documentos da tarefa. Contratos opcionais de avaliação/provedor afetarão runner e referência no novo perfil. Nenhuma nova dependência é necessária para as ondas 1–5. Não ampliar Valhalla nesta rodada: seu suporte a novas âncoras/grafo permanece uma investigação própria e ele pode continuar como controle separado.

**Reversibilidade:** novos IDs de receita, estratégia e perfil permitem retirar as variantes sem migração de dados do aplicativo. Comparativos antigos permanecem ligados ao perfil em que foram produzidos. Snapshots/relatórios novos não sobrescrevem as fontes humanas.

**Decisões propostas:** uma base de custos/viabilidade compartilhada, duas buscas comparáveis, extensão opcional de continuidade e isolamento de dados humanos. Se aceitas como contrato durável do laboratório, registrar a decisão arquitetural pelo fluxo do Mentor, com ID gerado; não inventar ID de ADR. A ADR-012 fundamenta a divisão em ondas e a avaliação conjunta final. Não foi encontrada outra diretriz estruturada aceita na skill de consistência.

**Proporcionalidade:** pediu-se planejar como obter os resultados/raciocínio A–E; propõe-se corrigir as lacunas observadas e comparar duas buscas reutilizando o laboratório. As duas variantes são do tamanho do pedido porque permitem distinguir a melhora de geração/sementes da necessidade de comparar futuros. Não se propõe um motor de mapas novo, um VRP geral ou interface nova. O trabalho XG será executado por ondas com saídas verificáveis, e não como uma alteração indivisível.

**Reuso:** avaliador agrupado, custos A* por tempo, gerador de âncoras, construtores individuais, operações de grupo, runner, presets, snapshots e oráculos. Novos módulos se justificam por responsabilidades que faltam: contexto operacional, pool sem explosão por permutação, duas buscas e harness desta rodada. Novas fixtures são dados de domínio; não são novas regras do produto.

**Habilidades:** `planejamento` para escopo/ondas; `analisar-raciocinio-de-roteirizacao` para rastrear decisões; `roteirizacao-geoespacial` e `avaliacao-algoritmos-de-rota` para grafo, custo e oráculos; `test-design` para contraprovas; `consistencia-do-projeto` para decisões vigentes. Reutilizar os padrões locais de tsx/Vitest; não criar outra habilidade.

**Avaliação:** planejamento G, complexidade alta (incerteza alta, raciocínio alto, acoplamento alto, validação alta), perfil avançado/effort alto. Implementação total XG, com maior incerteza na continuidade/contorno de cruzamentos; ondas 1/3/4/5 estimadas G, onda 2 XG por volume e raciocínio muito alto, com divisão interna fundamentada acima, e onda 6 condicionada aos resultados. Esforço humano de inspeção M; implementação/revisão IA XG. Esses valores são estimativas de carga, não prazo prometido.

**Riscos restantes:** aproximação do contorno físico, dados OSM incompletos, explosão combinatória, menor ganho fora destes cinco cenários e custo de avaliação contínua. Não haverá alegação de parada verificada quando a geometria for apenas estimada. Se o custo de continuidade for alto, medir caches e fronteiras antes de trocar por avaliação menos fiel.

## 12. Verificação planejada e limites desta entrega

Durante a implementação, caracterizar o perfil legado onde necessário e escrever os testes discriminatórios antes da correção. Começar pelas suítes dos módulos da onda; expandir pelos contratos compartilhados alterados. Medir qualidade, tempo de execução e custo operacional separadamente; nenhum limite de relógio frágil como prova funcional.

Gates declarados a executar pelo Mentor no checkout da tarefa, quando houver implementação revisável:

```sh
node mentor.mjs task gate TASK-BG-081 tipos
node mentor.mjs task gate TASK-BG-081 lint
node mentor.mjs task gate TASK-BG-081 testes
node mentor.mjs task gate TASK-BG-081 build
```

Os comandos subjacentes são `npm run typecheck`, `npm run lint`, `npm run test` e `npm run build`, conforme contexto. Uma suíte focada não equivale ao gate completo. Dependências de integração ausentes devem ser registradas como falha/limitação real, sem falso verde.

A validação manual terá roteiro com as seis referências e candidatas, começando por B, D e E. Conferir direção, acesso, posição de estacionamento, circuito fechado e parcelas de tempo, além de capacidade de repetir a execução.

**Estado de execução:** implementação em andamento; gates completos e validação manual ainda pendentes. A TASK-BG-081 permanece aberta, sem autorização de fechamento, commit, integração ou publicação.

Achados obrigatórios registrados: ausência de comprovação operacional de âncoras no cruzamento; perda potencial de transição nas fronteiras de pernas; replay serializado que pode perder restrições; orçamento que pode impedir reordenação; premissas de caminhada/score desalinhadas. Nenhum novo achado de segurança, dado pessoal exposto ou gate vazio foi identificado nesta inspeção limitada.

<!-- task-bg081:plano-a-e-proposto:fim -->

## Aditivo autorizado — exportação separada do snapshot do grafo

O pacote de experimento `experimento-lab-E-distancia.json` registra o `roadGraphFingerprint`, mas não contém as arestas nem as restrições da malha. O usuário confirmou que não existe ação de download do snapshot e autorizou acrescentá-la à tarefa.

O laboratório passa a oferecer uma ação separada para baixar o grafo da rodada, com coordenadas, adjacências dirigidas, restrições de conversão, IDs e origem dos semáforos, premissas do motor, custos temporais e fingerprint. O arquivo não contém cenário, entregas ou endereços. A ação só fica disponível quando a malha ainda carregada corresponde ao fingerprint da rodada e os metadados necessários do A* por tempo foram registrados; rodadas Valhalla e malhas divergentes ficam indisponíveis com motivo visível.

Arquivos envolvidos: `core/roadGraphSnapshot.ts` e seu teste para compor, serializar e verificar o artefato; `core/manifest.ts`, `browser/lab.worker.ts` e `node/run.ts` para preservar os sinais usados; `browser/LaboratoryPage.tsx`, `browser/components/ExperimentHeader.tsx`, `browser/labels.ts` e o teste do cabeçalho para disponibilizar o download; `node/snapshotAdapter.ts` e seu teste para reabrir o arquivo e manter as restrições. Esta ampliação altera a UI do laboratório e a exportação; não altera as telas do produto de roteirização nem a persistência do romaneio.

Critério adicional: o snapshot exportado deve recarregar com o mesmo fingerprint, manter as restrições e o perfil registrados, e não conter cenário ou endereços. A validação manual confere que o botão baixa um JSON separado e que seu hash corresponde ao `roadGraphFingerprint` do pacote da rodada (desconsiderando o sufixo `:time`).

Verificação: testes focados de `roadGraphSnapshot`, `snapshotAdapter` e `ExperimentHeader` passaram (3 arquivos, 6 testes); gates oficiais de tipos, lint e build passaram após corrigir o contrato do objeto `timeCosts` e formatar os arquivos. A suíte completa mais recente teve 2.061 testes aprovados, 3 ignorados e 7 falhas nos testes do bridge/spike OR-Tools, que reportaram biblioteca Google OR-Tools ausente no Python instalado. A validação manual do botão no navegador segue pendente.

## Evidência manual recebida — Teste A, rodada `run_2026-10-15T06-57-29-515Z`

O dossiê e o snapshot anexados correspondem à mesma execução: o fingerprint do snapshot `55a83e9e02d7f3a42dbd8c43f3fb15533cf37fd6929a590a34b8ba661b5fd8f7` coincide com o dossiê após remover `:time`. O adaptador real do laboratório reabriu o arquivo e recalculou esse mesmo fingerprint. O snapshot contém 855 nós, 1.204 arestas dirigidas, 7 regras via nó, 4 via way, custos A* e 205 IDs de semáforo; 130 desses IDs aparecem entre os nós do grafo. A exportação preservou as restrições e não incluiu o cenário.

O resultado do Teste A tem cobertura completa de 6/6 endereços. Pela métrica acordada (`J = tempo veicular A* + overhead das paradas + caminhada`), a referência humana totaliza aproximadamente 355,4 s; a receita Agrupamento Dinâmico, 339,4 s; e a Busca Conjunta v1, 610,7 s. A busca conjunta escolheu uma única parada e 723 m de caminhada (521 s), contra quatro paradas e 88 m de caminhada (63 s) na receita dinâmica. Portanto, sua solução válida ficou cerca de 255 s (71,8%) acima da referência e 271 s (79,9%) acima da dinâmica nessa métrica.

O relatório também mostra score `preset-balanced-time`, que dá peso 1,5 à caminhada e soma 720 s de atendimento. Esse score é útil como saída do protocolo daquela rodada, mas não deve substituir J para decidir o vencedor da nova família. A diferença da Busca Conjunta reportada como +42,7% é relativa a esse score ponderado, não ao objetivo solicitado. Hipótese a verificar no trace: a busca v1 não começou de uma solução agrupada completa competitiva nem preservou essa solução como incumbente; o resultado isolado não prova a causa. Isso reforça o critério aprovado para o Portfólio: avaliar sementes diversas e conservar a melhor solução completa válida.

Naquele momento, snapshot e dossiê não forneciam o objeto de cenário completo para replay. O pacote de experimento correspondente ao mesmo `runId` foi anexado depois e permitiu executar a comparação abaixo.

## Replay posterior — Teste A com pacote de experimento e snapshot

O pacote `experimento-run_2026-10-15T06-57-29-515Z.json` e a malha `malha-run_2026-10-15T06-57-29-515Z.json` foram carregados pelo adaptador do laboratório. O cenário e o fingerprint coincidem com a rodada exportada (`dc41ef2c…062d805` e `55a83e9e…b5fd8f7:time`); os 205 IDs de semáforo vieram do perfil do snapshot, sem consultar novamente a Overpass. Referência e receitas foram avaliadas juntas no mesmo grafo e perfil.

No replay após as correções atuais, `J = veículo A* + overhead de paradas + caminhada` resultou em: referência humana 355,4 s; Agrupamento Dinâmico v1 338,4 s; Busca Conjunta v1 540,4 s. A dinâmica manteve os quatro grupos e a ordem 3/6 → 4/5 → 1 → 2, com caminhada de 62 s, ficando 17 s abaixo da referência. A busca conjunta v1 terminou com duas paradas, uma delas reunindo cinco endereços, e 324 s de caminhada; ficou aproximadamente 185 s (52%) acima da referência. Não atingiu a meta de reprodução neste caso.

O pacote histórico registrava a busca conjunta com uma parada, 59,7 s de veículo e 521 s de caminhada; o replay atual, com fingerprint e cenário idênticos, produziu duas paradas e 324 s de caminhada, e a caminhada da receita dinâmica mudou de 63 s para 62 s. Fiz controles offline temporários: a versão original de `match.ts` reproduziu exatamente os scores e métricas exportados para as três receitas e a referência humana; aplicar apenas a correção dos IDs sintéticos também reproduziu os números históricos; aplicar apenas o reaproveitamento dos nós nos endpoints produziu o novo resultado de duas paradas/324 s. Portanto, a divergência de A está especificamente ligada ao tratamento de projeções nos endpoints, não à entrada, snapshot, perfil ou IDs sintéticos. O conserto do endpoint corresponde à falha comprovada de transformar o cruzamento numa ponta isolada. Os controles foram feitos em `/tmp`; o `match.ts` corrigido foi restaurado. O impacto desse comportamento nos testes B–E ainda precisa ser medido no replay dos respectivos pacotes.

Falha de grafo encontrada ao tornar a busca contínua: `matchToGraph` criava nó sintético mesmo quando a projeção caía exatamente num cruzamento, isolando-o das demais ruas; além disso, reutilizava o mesmo ID para pontos diferentes na mesma aresta. A correção reaproveita o nó real quando a projeção está num endpoint e identifica cada projeção interna pela posição. Os testes discriminatórios confirmam cruzamento conectado, dois pontos na mesma aresta distintos e cobrança da conversão ao sair da parada intermediária. Testes focados de `match.test.ts` e `timeAwareRoadProvider.test.ts` passaram (27/27).

## Evidência de produto ainda pendente

O teste A demonstra que a receita dinâmica já encontra uma solução melhor que a referência sob J, mas a Busca Conjunta atual não a conserva nem a supera. Os pacotes de experimento locais de B, C, D e E têm fingerprints diferentes do snapshot A; B e D compartilham outro fingerprint, e C e E têm os seus próprios. Não encontrei snapshots correspondentes nos diretórios locais disponíveis. Assim, B–E não podem ser recalculados fielmente sem esses artefatos, e não se deve substituir essa falta por novas consultas OSM durante o erro 500 relatado pelo operador. A comparação das duas buscas planejadas e a família A–E continuam pendentes; nenhum resultado parcial deve ser apresentado como sucesso da família inteira.
