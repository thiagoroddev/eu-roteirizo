# TASK-DOC-015 · Documentar o produto combinado A* por tempo e Âncoras na Rota do Operador

## Pedido e autorização

O mantenedor pediu documentação em nível suficiente para estudar e recriar do zero em outras linguagens. Explicitou que motor e receita funcionam em conjunto e que o produto é a junção dos dois. Aprovou o escopo abaixo no chat e solicitou isolamento por worktree porque há outras IAs trabalhando em paralelo.

## Escopo aprovado para execução futura

Produzir uma especificação do comportamento implementado, tomando código e testes como fontes primárias. Motor A* por tempo e receita “Âncoras na Rota do Operador” devem formar uma única explicação de ponta a ponta, com as responsabilidades e a integração de ambos explícitas.

- Explicar objetivo, terminologia, papel de cada parte e como sua combinação produz o resultado.
- Especificar entradas, saídas, estruturas de dados, coordenadas, unidades, fórmulas, parâmetros e valores padrão, incluindo preparação do grafo e dependências necessárias para reprodução.
- Descrever o fluxo completo em pseudocódigo independente de linguagem: preparação, receita, chamadas ao motor, construção e avaliação do resultado; incluir heurísticas, desempates, restrições, falhas, limites e casos extremos que existirem no código.
- Explicar decisões e invariantes que afetam correção e eficiência, incluindo caches ou otimizações relevantes quando presentes; distinguir tempo de viagem usado como custo de tempo computacional e verificar o significado de “tempo” no motor atual.
- Fornecer exemplos reproduzíveis com entradas e saídas esperadas e critérios de equivalência para uma implementação em outra linguagem, incluindo precisão numérica, ordenação e desempates. Não prometer igualdade bit a bit sem sustentação.
- Documentar limitações e condições de eficiência, distinguindo resultados medidos de expectativas; explicar o que depende da combinação e o que pertence a cada parte.
- Fixar a revisão de código de referência e rastrear as regras aos arquivos, símbolos e testes correspondentes, sem depender exclusivamente desses links para entender ou reproduzir o algoritmo.

## Critérios de aceite a detalhar no planejamento

1. Um leitor consegue reconstruir o fluxo combinado sem consultar esta conversa e sem depender de detalhes implícitos do TypeScript.
2. Toda regra necessária à reprodução possui definição operacional, incluindo unidades, limites, parâmetros e comportamento de falha.
3. Exemplos permitem conferir resultados intermediários e finais e diagnosticar divergências de uma implementação independente.
4. A especificação distingue comportamento atual, justificativas e limitações; alegações de eficiência têm evidência ou identificação explícita de hipótese.
5. O texto permanece consistente com a revisão de código declarada e cobre a integração entre motor e receita como produto único.

## Limites e próximos passos

Tarefa criada na reserva; documentação ainda não executada. Antes de executar, inspecionar implementação, testes e documentação existente; aplicar as skills de planejamento, consistência do projeto e solvers de roteirização, complementando com competências geoespaciais e avaliação de algoritmos conforme necessário. Definir arquivos, reuso e validação proporcional no plano individual. Não alterar algoritmos, ranking, parâmetros ou comportamento do produto. Não implementar uma segunda linguagem neste escopo.

Proporcionalidade: pediram uma tarefa documental do conjunto; propõe-se uma única tarefa com especificação e exemplos de conformidade, sem ampliar para refatoração, benchmark novo ou portabilidade executada.

## Achados no cadastro

O cadastro administrativo não avaliou o código do produto. A instalação do worktree reportou vulnerabilidades de dependências, registradas abaixo; a auditoria npm não conseguiu acessar o serviço, então os pacotes afetados permanecem desconhecidos. O doctor também apontou revisão geral pendente e ressalvas históricas de qualidade.

## Abertura autorizada

O mantenedor autorizou a abertura no chat. A tarefa foi puxada para o ciclo e iniciada no worktree exclusivo `codex/TASK-DOC-015`, com posse registrada pelo Mentor. O escopo continua documental; o plano técnico individual ainda será preparado antes da execução.

`npm ci` concluiu a instalação de 770 pacotes e informou 9 vulnerabilidades (1 baixa, 3 moderadas e 5 altas). Trata-se do resumo da instalação, ainda sem investigação dos pacotes e caminhos afetados; nenhuma correção de dependência foi aplicada. A instalação também avisou sobre scripts de esbuild e puppeteer ainda sem cobertura em allowScripts.

<!-- mentor:plano:inicio -->
# Plano de implementação (Portão 1)

## Entender e recomendação

Pedido original: “crie uma tarefa para documentar como funciona o motor A* tempo e a receita ‘Ancoras na Rota do Operador’ em um nível que seja possível ser estudado e recriado do zero perfeitamente em outras linguagens. Os dois funcionam em conjunto, o resultando eficiente depende da combinação dos dois, então o produto é a junção dos dois.”

Problema canônico: caminho mais rápido em grafo dirigido com custos de conversão e restrições dependentes do caminho, modelado por expansão do estado de A*, combinado com uma heurística de localização de paradas/âncoras e ordenação de tour com caminhadas (*covering tour / park-and-walk*). Esta nomenclatura caracteriza a decomposição; não significa que a receita atual prove ótimo global.

Recomendação: evoluir `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.md` para especificação operacional canônica do conjunto, e inserir link no catálogo em `__utilidades-back-office__/routing-lab/README.md`. O documento atual cobre muito da receita, enquanto os detalhes do A* e do contrato do provedor ainda estão no código, em testes e em referências espalhadas. Consolidar dentro do documento existente mantém a união que o mantenedor pediu e reduz risco de divergência entre duas páginas. A implementação atual continua como fonte primária.

## Alternativas profissionais consideradas

1. **Especificação canônica integrada (recomendada):** contratos, unidades, pseudocódigo, exemplos, bordas e mapa de rastreabilidade num único documento, com capítulos por componente. Resolve o pedido completo, mas demanda revisão detalhada contra fontes diversas.
2. **Duas especificações modulares com contratos e links:** facilita estudo isolado do motor e da receita, mas duplica manutenção e pode deixar a interação implícita. Não atende tão diretamente à solicitação de tratar o conjunto como produto.
3. **Pseudocódigo executável ou segunda implementação com testes de paridade:** oferece evidência forte de portabilidade, mas acrescenta outra implementação, ambiente e manutenção sem linguagem-alvo escolhida. É trabalho independente, além da documentação pedida.

Ferramentas existentes resolvem partes: OSRM inspira o modelo de custos de conversão e o laboratório já tem Valhalla como provedor alternativo; nenhum substitui a receita específica de paradas, âncoras e circuitos a pé. O código, os testes e o documento atual são o reuso adequado; não proponho dependência ou motor novo.

## Arquivos e conteúdo

- `[MODIFY] __utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.md`: manter a proveniência e o conhecimento existente que continua correto; ampliar com objetivo e contrato do produto, fluxo integrado, semântica do motor, pseudocódigo independente de linguagem, parâmetros, unidades, exemplos sintéticos e esperados, matriz de rastreabilidade para código/testes, precisão/desempates, limitações, evidências de qualidade e eficiência e revisão-base do código.
- `[MODIFY] __utilidades-back-office__/routing-lab/README.md`: incluir link para a especificação no índice/catálogo do laboratório para o leitor encontrá-la.
- `docs-mentor/tarefas/abertas/TASK-DOC-015.json` e `docs-mentor/tarefas/abertas/TASK-DOC-015.md`: registros desta tarefa e preservação integral deste plano; não são novos artefatos de produto.

A especificação deverá explicar, pelo menos:

1. **Produto e fronteira:** cenário, grafo dirigido, projeção/map-matching de pontos, semáforos, provedores de rua e caminhada, configuração efetiva da rodada, matriz e saída da receita; a combinação específica requer `TimeAwareRoadProvider`/`local-time`, embora a receita consuma o contrato genérico de provedor viário.
2. **Significado de “tempo”:** custos estáticos configuráveis de duração de viagem estimada por classe OSM, com custos de conversão e esperas médias; não é previsão de tráfego variável por hora. Explicar que saída pode conter estimativa de fallback não provada pela rede quando essa opção é habilitada, e como isso é identificado.
3. **Motor:** unidade segundos/metres/km/h/graus; custo de deslocamento; ângulo e sigmoides de conversão; conversão à esquerda cruzando fluxo, rotatórias, retorno e semáforo agrupado; restrições de conversão e via OSM; proteções de busca por curva fechada e `no_motor_vehicle` que alteram a escolha mas não entram na duração reportada; estado (nó, nó anterior, cluster de semáforo, rotatória de entrada e restrição via-way pendente); chave/identidade do estado; heurística admissível; A* par-a-par, Dijkstra um-para-muitos e programação dinâmica de `timeAwareSequence` com múltiplas chegadas por direção, sem caminho, reinício de cadeia e resultados de parcelas/eventos.
4. **Provedor:** preparação do contexto de cruzamentos e sinais; map-matching sobre cópia progressiva do grafo; cache coordenado a 7 casas decimais; preparação de pontos (N buscas um-para-muitos em vez de N² buscas par-a-par), `profileId`, comportamento de pontos coincidentes e sem rota, e efeitos de fallback.
5. **Receita:** origem das regras do operador; formação da rede pedestre e conexões de canteiro; frente do endereço; Dijkstra de caminhadas e contagem de cruzamentos; amostragem, validação e ordenação das âncoras; grupos válidos; caminho e matriz dirigida de veículo; custo total de tempo de viagem + circuito pedestre/velocidade de caminhada + overhead por parada; dois inícios; inserção inicial; movimentos (mudar âncora/posição, mover membro, separar, Or-opt e 2-opt dirigido), melhora estrita, perturbações com seed, caches, limites internos e orçamento externo.
6. **Execução e saída:** registro/capacidades da receita, modo individual com `formsOwnStops`, pressupostos e fórmula objetivo, retorno das paradas, conservação da âncora unitária, avaliador e ranking comuns, diagnósticos e incompatibilidade sem OSM; separar custo que a receita minimiza da fórmula usada para classificar a rodada se diferirem.
7. **Portabilidade e demonstração:** pseudocódigo em termos matemáticos e contratos abstratos; exemplo pequeno sem dados pessoais ou rede com grafo, arestas dirigidas, conversões/sinais, entregas, âncoras e saída esperada em cada etapa; casos representativos existentes A/E; declarar comparação por validade, custo, unidades e tolerâncias. Determinismo requer mesma seed, comparadores e orçamento; igualdade textual/bit a bit só se estiver estabelecida no contrato.
8. **Limites e evidência:** ausência de garantia de ótimo global, custo estático/estimado, dependência de completude OSM, restrições e semáforos mapeados, caminhada aproximada na geometria, fallback e pernas independentes; localizar a medição de 60 entregas e os resultados A/E como evidência histórica com instância e limite, não garantia generalizável.

## Critérios de aceite e verificação

1. Fluxo e fronteiras permitem implementar os contratos sem importar conceitos específicos do TypeScript. Verificação: revisão cruzada com `timeAwareRoadProvider.ts`, `operatorRouteAnchors.ts` e `core/registry.ts`.
2. Cada custo, variável de estado, transição, critério de parada, falha e parcela do motor está definido e consistente com o código. Verificação: mapa regra-fonte-teste contra `timeAwareAStar.ts`, `timeCostSettings.ts` e casos de `timeAwareAStar.test.ts` (A* vs Dijkstra, restrições OSM, sinais, proteções, continuidade, ausência de caminho).
3. A receita e seu acoplamento ao motor têm algoritmo completo, parâmetros com unidade/padrão, custos de solução, condições de elegibilidade e saída explicada. Verificação: `operatorRouteAnchors.ts`, `operatorRouteAnchors.test.ts`, provedor e registro; casos de cruzamento, transversal, canteiro central, agrupamento por tempo, A/E e determinismo/orçamento.
4. Exemplos são reproduzíveis por entrada declarada e saídas esperadas, baseados em fixtures determinísticas offline; critérios de paridade não confundem custo de busca com distância/duração reportada e definem como tratar ponto flutuante e empates. Verificação: cada valor no exemplo deve ser rastreável a fixture/teste existente ou a cálculo manual explicitado.
5. Alegações de eficiência indicam se são propriedades algorítmicas, contadores ou medições e limitam as medições à instância/ambiente de origem. Revisão-base e fontes estão identificadas. README aponta para a especificação. Verificação documental final por `node mentor.mjs verificar` e revisão manual dos links e da cobertura fonte-regra-teste.

Não haverá teste novo nem rodada de benchmark para uma alteração documental. A checagem do Mentor verifica links e integridade formal; a fidelidade algorítmica será examinada contra implementação e fixtures, conforme `processos/teste.md` para documentação.

## Impacto, riscos e limites

Impacto: melhora manutenibilidade e portabilidade de conhecimento no laboratório, sem alterar runtime, custo, ranking, seleção, agrupamento, motor ou comportamento do produto. Nenhuma dependência nova. ADR-002 orienta a descrição do grafo OSM local e ADR-013 mantém os exemplos/fixtures offline; nenhuma decisão arquitetural é proposta nem a restrição de não alterar motores é reavaliada.

Riscos e mitigação: (a) deriva documental — citar commit-base e relacionar regra, implementação e teste; (b) confundir “tempo” estático com tráfego ao vivo — afirmar que são estimativas configuráveis; (c) omitir penalidades exclusivamente de busca — separar custo g e duração; (d) prometer sequência idêntica entre linguagens — descrever comparadores, RNG, epsilon e paridade por invariantes onde ordenação não for garantida; (e) generalizar medições — registrar instância e ambiente.

Achado transversal já observado: `npm ci` informou nove vulnerabilidades (uma baixa, três moderadas e cinco altas), sem identificar no resumo os pacotes/caminhos. Os scripts de instalação de esbuild e puppeteer também foram reportados sem cobertura de `allowScripts`. Não atribuir uma vulnerabilidade específica nem alterar dependências nesta tarefa sem triagem separada.

## Reuso, habilidades e avaliação

Reuso: aproveitar o atual `operatorRouteAnchors.md`; `timeAwareAStar.ts`/teste; `timeAwareRoadProvider.ts`; `timeCostSettings.ts`; `operatorRouteAnchors.ts`/teste; contratos do `core/registry.ts`, `recipe.ts`, `runner.ts`, `formulas/presets.ts`; e `routing-lab/README.md`. Artefatos novos: nenhum; o documento existente será ampliado e o índice existente atualizado.

Habilidades de planejamento: `planejamento`, `consistencia-do-projeto`, `solvers-de-roteirizacao`, `avaliacao-algoritmos-de-rota`, `roteirizacao-geoespacial`. Habilidades de execução: `solvers-de-roteirizacao`, `avaliacao-algoritmos-de-rota`, `roteirizacao-geoespacial`, pelos motivos registrados no JSON da tarefa.

Avaliação: tamanho M para humano e IA (dois documentos mantidos, com a maior parte do conteúdo da receita já disponível); complexidade alta por profundidade de raciocínio e necessidade de distinguir custo/tempo/estado/invariantes e garantias. Perfil avançado, effort alto para planejamento e execução documental.

Proporcionalidade: pediram documentação combinada; propõe-se evoluir uma especificação que já existe e adicionar um link num README existente. São dois arquivos de produto porque é preciso consolidar o conteúdo e torná-lo encontrável. Sem implementação em outra linguagem, pacote, algoritmo, teste ou benchmark novo, pois isso ampliaria o pedido para execução de portabilidade.
<!-- mentor:plano:fim -->


A tentativa de `npm audit --json` não conseguiu consultar `registry.npmjs.org` por falha de resolução DNS (`EAI_AGAIN`). Portanto, a lista de nove vulnerabilidades informada durante `npm ci` segue sem pacote, advisory ou caminho afetado identificado; nenhuma dependência foi alterada. O registro deste achado permanece aberto para decisão de triagem fora do escopo documental.

## Desfecho e Validação Real

### Entrega e comportamento observado

A especificação conjunta foi consolidada em `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.md`, e o catálogo em `__utilidades-back-office__/routing-lab/README.md` agora aponta para ela. Os dois documentos de produto são rastreados pelo Git no worktree `codex/TASK-DOC-015`. Na primeira tentativa de encerramento, o Mentor criou um commit de segurança `wip(TASK-DOC-015)` e integrou `origin/main` no ramo antes de bloquear o fechamento por metadados de validação incompletos; os dois impedimentos foram corrigidos antes da retomada do encerramento autorizado.

A leitura cruzada mostrou uma divergência preexistente no quadro da regra R2: o documento dizia que não se atravessa cruzamento na mesma rua, mas o código permite um cruzamento quando a caminhada não passa de 40 m. Corrigi o quadro e detalhei o limite de 40 m. Também explicitei que o custo interno da receita usa trechos `findRoute` da matriz, enquanto a avaliação física final pode usar `findSequence`; por isso o custo da busca não é necessariamente igual ao score comum do runner.

Também removi do histórico do teste E a alegação de “0,8% abaixo do operador”: a fonte de comparação registra 937 m para ambos. A tabela de resultados agora identifica esses números e a medição de ~12 s como históricos da instância descrita, sem afirmar que foram revalidados nesta tarefa.

A nova seção cobre o grafo e map matching, fórmulas e padrões do A* por tempo, restrições OSM, estado e heurística, buscas par/um-para-muitos/sequência, circuito pedestre, regras e parâmetros de âncoras, objetivo, inicialização, vizinhanças, seed, budget, saída, combinação no runner, fixture mínimo e oráculos A/E. A revisão-base registrada é `7f87ebe558cf12eb160f73b848daed2c000d4c32`.

### Evidências de validação

- `node mentor.mjs verificar`: APROVADO, cinco famílias documentais válidas.
- `git diff --check`: passou, sem erros de whitespace.
- Revisão manual das regras documentadas contra os arquivos de origem e fixtures referenciados no mapa 8.9; o oráculo do motor e as sequências A/E foram conferidos no código de teste.
- Não executei suíte de produto, build ou validação manual de UI: a mudança é documental, não altera comportamento executável, e o plano declara somente validação cruzada documental e `mentor verificar`.
- Os comandos da sessão imprimiram avisos de inicialização do shell (`Failed to create stream fd: Operation not permitted`), mas `mentor verificar` concluiu com código 0 e resultado APROVADO.

### Armadilhas e achados transversais

- `npm ci` instalou 770 pacotes e reportou nove vulnerabilidades (uma baixa, três moderadas e cinco altas) e scripts de `esbuild@0.28.2`/`puppeteer@25.9.0` sem cobertura de `allowScripts`. Duas tentativas de `npm audit --json` falharam com `EAI_AGAIN` ao resolver `registry.npmjs.org`; os pacotes e caminhos seguem desconhecidos. Nenhuma dependência foi alterada. O mantenedor escolheu explicitamente a opção 3 nesta conversa: aceitou o risco não triado. Registrei o destino `risco_aceito` e a decisão em `riscos_aceitos`; isso não significa que os avisos tenham sido identificados, avaliados quanto à exploração ou corrigidos.
- Segurança: o alerta acima é o único achado de segurança encontrado nesta execução; não há advisory/pacote confirmado.
- Dado pessoal exposto: nada encontrado nesta mudança documental.
- Performance com impacto de usuário: nada novo encontrado; as medições históricas do routing-lab permanecem qualificadas no documento como específicas de suas instâncias.
- Requisito/documentação contradita pelo código: divergência da regra R2 corrigida como parte da entrega.
- Gate declarado que não verifica nada: nada encontrado durante a checagem documental.

### Situação para revisão

A especificação, o índice e os registros de execução estão prontos. A primeira tentativa de fechamento confirmou que `meio_de_validacao.casos` precisa apontar para um arquivo existente e que tarefas versão 2 exigem a memória estruturada abaixo; ambos os requisitos foram registrados antes da repetição do finalizador. A aceitação explícita do achado npm foi registrada separadamente e não afirma triagem ou correção.

### Memória operacional estruturada

```json mentor:memoria
{
  "resultado": "Especificação canônica integrada do motor A* por tempo e da receita Âncoras na Rota do Operador concluída, com link no catálogo e validação documental aprovada.",
  "aprendizados": [
    "A receita converte metros de caminhada em segundos usando walkingSpeedMps das premissas; o custo do provedor é distância dividida pela velocidade configurada.",
    "A validação não automatizada exige que o campo casos aponte para um artefato existente; os demais testes de referência continuam nomeados no roteiro e critérios.",
    "O primeiro fechamento salva um snapshot wip e integra origin/main antes de validar metadados finais; se parar, a narrativa e o JSON devem ser corrigidos e o finalizador repetido."
  ],
  "limites_conhecidos": [
    "npm ci reportou nove vulnerabilidades sem identificar pacotes; npm audit falhou por EAI_AGAIN. O mantenedor aceitou explicitamente esse risco, que permanece sem triagem ou correção.",
    "A suíte de produto, build e testes de UI não foram executados, conforme o escopo documental aprovado.",
    "A receita continua sendo uma busca heurística e o A* usa tempos modelados estáticos; a especificação não promete ótimo global nem trânsito dinâmico."
  ]
}
```
