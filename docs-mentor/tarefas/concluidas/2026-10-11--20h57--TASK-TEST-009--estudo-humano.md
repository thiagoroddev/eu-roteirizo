# TASK-TEST-009 · Campanhas geradas de legalidade topológica das rotas

> **Portão 1 autorizado pelo mantenedor em 11/10/2026** com “autorizado a iniciar a próxima”, após a proposta E2 de campanhas geradas de legalidade topológica. O plano abaixo limita a fatia a testes offline e evidências; não altera o algoritmo de produção.

<!-- mentor:plano:inicio -->
## Plano de implementação (Portão 1)

### Problema e decisão

E1/TASK-TEST-008 já fornece fast-check, Vitest, CLI offline, Pino, seeds, replay, shrinking e relatórios. A frente E ainda precisa testar sistematicamente a legalidade topológica de caminhos no grafo viário. Os exemplos determinísticos atuais cobrem casos conhecidos, mas não variam em campanha as direções das arestas, os pesos e as regras de conversão.

E2 estende a campanha com grafos pequenos e dirigidos. O A* de produção será confrontado com o Dijkstra independente de `node/oracles.ts` para alcançabilidade. Um verificador independente conferirá cada transição do caminho efetivamente retornado: aresta no sentido existente e restrições no-turn/via-way respeitadas. A propriedade metamórfica removerá arestas e verificará que essa transformação não cria alcançabilidade. O escopo não compara a distância física do A* com o ótimo do Dijkstra: o A* aplica penalidades de busca a hairpins e vias fechadas, enquanto o Dijkstra calcula comprimento físico.

A proposta mantém o stack já aprovado em E1: fast-check@4.10.0 e Vitest. Não há dependência nova, rede real, dados pessoais nem alteração no A*, no grafo de produção, em ranking, agrupamento, seleção, sequência ou custos. Se uma reprodução apontar discrepância, só será chamada de defeito demonstrado depois de replay, controle discriminatório e oráculo independente; cenário esperado ou normal permanece assim, e evidência insuficiente fica inconclusiva.

### Alternativas e estado da arte

- **fast-check@4.10.0 (MIT), selecionado:** roda no TypeScript existente, gera entradas, fixa seed, reduz contraexemplos e integra com Vitest. Está instalado por E1 e evita criar RNG/replay/shrinking próprios.
- **Enumeração exaustiva de grafos muito pequenos:** cobre completamente um limite minúsculo e servirá de controle pontual. O número de topologias cresce exponencialmente; sozinha não oferece a variedade nem o shrinking desejados.
- **JSVerify (MIT):** atende a property testing, mas exigiria um segundo padrão sem vantagem de integração sobre fast-check.
- **Hypothesis (MPL-2.0):** oferece geração e shrinking maduros em Python, mas demandaria duplicar os cenários ou criar uma ponte para chamar TypeScript.

O que resta construir é específico do domínio: gerador limitado, verificador de caminho, controles de restrições, metamorfismo de remoção e classificação. Reusar fast-check substitui a construção de RNG e redutor próprios, estimada em 2–4 semanas no estudo de E1; isso não substitui o trabalho de criar oráculos de roteirização.

### Contratos e componentes por arquivo

- `node/campaignCases.ts`: adicionar construtores/arbitrários de grafos sintéticos pequenos, com pesos positivos, arestas dirigidas e combinações limitadas de regras no/via-way. Os casos terão forma serializável para replay.
- `node/oracles.ts`: reutilizar `shortestPath` para Dijkstra turn-aware e acrescentar verificação independente de caminho. O verificador examinará as arestas e transições da lista recebida; não chama A* nem o avaliador de produção.
- `node/campaignProperties.ts`: registrar propriedades geradas para alcance, legalidade do caminho e remoção de arestas. O resultado preservará seed, caminho de shrinking, contraexemplo e limite de estados do oráculo; divergências sem prova suficiente serão inconclusivas.
- `node/campaignProperties.test.ts`: rodar seeds fixas e poucos casos no ciclo rápido, mais controles de sentido único, no/only por nó e no/only via-way. Os controles sem restrição devem liberar o atalho correspondente.
- `node/oracles.test.ts`: comprovar os controles pequenos e verificáveis do oráculo/verificador, inclusive aresta reversa ausente e caminho que viola uma restrição.
- `node/campaign.ts`: acrescentar a família E2 ao relatório e ao fingerprint dos insumos efetivamente usados; aceitar replay da família com seed e caminho; gravar manifestos em `.mentor-saidas/routing-lab/TASK-TEST-009/campaign-e2-topology/`.
- `node/campaign.test.ts`: provar execução CLI E2, replay, fingerprint, stdout JSON e eventos Pino em stderr.
- `routing-lab/README.md`: explicar E2, os limites da comparação entre os algoritmos, os comandos e como interpretar defeito demonstrado, comportamento normal e inconclusivo.
- Registros do Mentor e diretório de saída: preservar plano, vínculo ao épico e evidências sintéticas reproduzíveis. Relatórios não contêm nome ou CPF. Endereço e número sem dado que identifique pessoa não são ocultados.

### Critérios verificáveis

1. Em grafos dirigidos sintéticos limitados, a alcançabilidade de A* coincide com o Dijkstra independente e todo caminho A* usa arestas orientadas existentes e respeita as restrições configuradas. Cobertura: `campaignProperties.test.ts` e `oracles.test.ts`.
2. Controles de mão única reversa, regras no-turn/only-turn e via-way no/only distinguem a manobra proibida da alternativa legal. Retirar uma regra libera apenas a transição correspondente. Cobertura: controles fixos e `campaignProperties.test.ts`.
3. Remoção de aresta não cria alcançabilidade em A* nem no oráculo. Contraexemplo gerado conserva seed/caminho, reduz e é reproduzido pela CLI. Cobertura: propriedade metamórfica e teste de replay E2.
4. Manifesto E2 reproduzível inclui família, seed, caminho, contraexemplo e fingerprint do código de busca, contrato do grafo, geradores e oráculo; stdout continua JSON e stderr mantém eventos Pino. Cobertura: `campaign.test.ts` e inspeção do manifesto salvo.

### Validação e limites

O gate rotineiro completo do projeto permanece: `npm run typecheck`, `npm run lint`, `npm run test` e `npm run build`. Os testes focados de E2 devem primeiro demonstrar vermelho antes da implementação, conforme TDD. O resultado humano será conferido no manifesto: sentido único reverso deve ser inalcançável; as restrições devem forçar a alternativa; o controle sem restrição deve permitir o atalho; e o replay deve reproduzir o mesmo contraexemplo.

O gerador é limitado e sintético; não prova ausência de defeitos em toda a malha OSM nem qualidade de rota em dados reais. O Dijkstra otimiza comprimento físico e serve à alcançabilidade, não a uma afirmação de ótimo sob penalidades de A*. Não reabrir correções D já validadas sem evidência nova que refute seus controles. A agregação de pacotes na mesma rua canônica+número continua sendo comportamento normal quando as ocorrências são preservadas; E2 não altera nem reavalia essa regra. Nome/CPF ficam fora dos artefatos e dados operacionais de endereço/número não são mascarados.
<!-- mentor:plano:fim -->

## Decisões tomadas

E2 reaproveita a infraestrutura E1 e limita a comparação a alcançabilidade e legalidade do caminho; não compara custo físico como se o objetivo do A* fosse Dijkstra. A revisão leve encontrou duas lacunas no oráculo: não conferir os endpoints pedidos e aceitar caminhos sem arestas quando `isPedestrian` estava ativo. Ambas foram corrigidas antes da rodada final; o caminho agora exige endpoints corretos, e o modo pedestre ignora só restrições veiculares, mantendo a direção das arestas. O manifesto também passou a publicar os seis controles fixos para permitir a conferência humana prevista no plano.

## O que não foi feito, e por que

Nenhum código de produção, regra de agrupamento, ranking, custos ou motor foi alterado. E3, avaliação comparativa F e captura worker/UI não pertencem a E2. Os grafos e IDs são sintéticos; não há dados reais nem identificadores pessoais. Pacotes no mesmo endereço canônico de rua+número continuam podendo formar um marcador único, comportamento normal quando as ocorrências são preservadas. Endereço/número operacionais sem associação a pessoa não são ocultados.

## Testes de descoberta

O gate focado antes da implementação registrou 9 falhas esperadas da API E2 e 15 testes passando em `docs-mentor/.evidencias/logs/TASK-TEST-009-e2-focused-red.log`. Uma tentativa inicial da suíte completa sem a variável do ambiente OR-Tools teve falhas de integração não relacionadas e não foi usada como prova. Com o ambiente pinado em `/tmp/roteirizo-ortools`, a suíte final passou: 177 arquivos e 2.083 testes. O Mentor registrou tipos, lint, testes e build como APROVADOS no mesmo digest de código; logs em `docs-mentor/.evidencias/logs/TASK-TEST-009-tipos-1791762167604.log`, `docs-mentor/.evidencias/logs/TASK-TEST-009-lint-1791762191912.log`, `docs-mentor/.evidencias/logs/TASK-TEST-009-testes-1791762234886.log` e `docs-mentor/.evidencias/logs/TASK-TEST-009-build-1791762252093.log`.

## Aprendizados

A alcançabilidade precisa de Dijkstra independente; a legalidade exige verificar o caminho que o A* devolveu e seus endpoints. O modo pedestre desliga restrições de conversão veiculares, mas não torna a malha não dirigida. O fingerprint precisa abranger algoritmo, contrato do grafo, geradores e oráculos. O relatório inicial não expunha exemplos de cada controle fixo, por isso os manifestos agora carregam as seis fixtures, caminhos bloqueados, legalidade com/sem restrição e controle direto da mão única. O A* aplica penalidades de busca, então a distância física do Dijkstra não foi tratada como baseline de custo.

A pasta `/tmp/eu-roteirizo-bg079` não existia após a troca de ambiente. O estado recuperável foi reconstruído nesse caminho a partir do branch persistido `task/TASK-BG-075`, incluindo as alterações E2, evidências e dependências locais; a cópia registrada no SSD e o checkout principal não foram alterados durante a recuperação.

### 🧪 Roteiro de Validação Manual (Obrigatório)

Esta tarefa avalia algoritmo de roteamento. A validação humana é obrigatória antes da finalização.

**Passos para validação:**

1. Abra `.mentor-saidas/routing-lab/TASK-TEST-009/campaign-e2-topology/seed-750079/manifest.json` e confirme `overallClassification: normal`, 100 execuções da propriedade (`seed: 750083`) e que todas as seis `topologyFixtures` passaram.
2. Em `oneway-reverse`, confira que A* e Dijkstra dizem inalcançável e que o controle direto `s → g` é legal. Em `node-no` e `via-way-no`, confirme que o caminho bloqueado é ilegal com a restrição e legal no controle sem restrição; confira que o caminho alternativo do A* é legal. Os casos `node-only` e `via-way-only` também devem passar com a transição permitida.
3. Confira o controle injetado: seed `750084`, caminho `0:0:0:0:0:0:0:0`, sete reduções, `replayed: true` e classificação `fault-control-detected`. Abra `replay/manifest.json` e confirme o mesmo seed, caminho, contraexemplo e fingerprint; `numShrinks: 0` no replay é esperado porque o caminho já foi reduzido.
4. Confirme que a evidência não declara o A* ótimo em distância física e que a campanha não muda agregação rua+número nem mascara endereço/número operacional isolado.

O roteiro e os manifestos foram apresentados ao mantenedor, que autorizou o Portão 2. O registro comprova essa autorização após a apresentação das evidências; não afirma execução manual independente de cada passo do roteiro.

## Desfecho e Validação Real

A execução automatizada final observou 100 casos topológicos sem divergência, seis controles fixos aprovados e o controle de falha intencional detectado/reduzido/reproduzido. A execução e o replay CLI produziram classificação `normal` e fingerprint idêntico `588b4162615d1cf059bbf041b4e28426ca55de2b08c2a642a10bb48766171cec`. Os quatro gates oficiais passaram e a revisão leve atual foi registrada sem achados; os dois achados da primeira revisão foram corrigidos. Não houve mudança em comportamento de produção.

A autorização humana do Portão 2 foi registrada após a apresentação da campanha. A TASK-TEST-009 foi concluída pelo Mentor em 11/10/2026; o registro não atribui ao mantenedor uma execução manual separada de cada passo do roteiro.
