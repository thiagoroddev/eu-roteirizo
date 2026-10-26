# TASK-DOC-006 · Aplicar correcoes de custo e backend do plano de infraestrutura

## Decisoes tomadas
Portão 1 aprovado pelo mantenedor; a análise é documental e mantém backend como cenário de custo, sem alterar ADR, contexto ou código/arquitetura implementada do produto. Durante a execução, foram corrigidos no registro dois caminhos que não existiam para os arquivos funcionais reais (`docs/requisitos/nao-funcionais.md` e `docs/dominios/divida-tecnica.md`). Ao encerrar, o Mentor revelou que `meio_de_validacao.casos` estava como lista, embora o contrato espere um caminho textual de catálogo; corrigi o campo para `null` e movi os cenários para o roteiro. A discordância também parecia completa, mas a terceira chave foi escrita como `o_que_existe_pronto_80_por_cento`, em vez da chave contratual `o_que_existe_pronto_80_porcento`; corrigi o registro e melhorei a validação para nomear cada chave ausente, inclusive se a seção inteira faltar.

## O que nao foi feito, e por que
Nenhum código do produto, infraestrutura ou decisão arquitetural foi alterado porque o pedido é analisar custos e impactos. Houve apenas a correção defensiva do Mentor descrita no Desfecho e registrada em `docs-mentor/melhorias-do-pacote.md`. O relatório usa hipóteses explícitas, pois ainda não há benchmark do motor completo no servidor nem confirmação contratual de franquia de tráfego do plano HostUS.

## Testes de descoberta
Não foram feitos testes do produto. Foi feita conferência numérica independente em Python para as nove escalas, e o resultado reproduziu os valores de capacidade, R2, Worker e totais publicados. Também foi revisada a página oficial dos preços para a data da análise.

## Aprendizados
Na consulta de 25/10/2026, a página pública da HostUS anuncia até 30 TB/mês de tráfego incluso, mas não vincula claramente a franquia contratual ao plano BR-16G da tabela. O relatório modela o tráfego e mantém essa confirmação como condição antes de assumir egress sem custo adicional. A tentativa anterior de `npm ci` falhou por `EAI_AGAIN registry.npmjs.org`; a análise não exige instalar dependências do produto, e o CLI Mentor continuou executando localmente.

## Roteiro Sugerido de Validacao Manual (Usuario)
Não se aplica ao app: o trabalho alterou apenas documentos financeiros, requisitos e dívida técnica, sem mudança executável. Para conferir o resultado documental, revisar os cenários de custo, a hipótese de CPU por cálculo, o caminho de tiles escolhido para comparar, as fontes datadas e as condições de tráfego antes de usar os números como orçamento.

## Desfecho e Validacao Real
### Comportamento observado

Nenhum comportamento do app foi alterado ou testado: esta entrega é documental. A análise calcula 1 VPS para até 1.000 MAU e 50 VPS para 50.000 MAU sob a hipótese de 60 CPU-s por cálculo em uma janela de 3 horas. No cenário de 50.000 MAU, o total estimado é R$ 11.249,66/mês com R2 direto, R$ 11.498,52 com R2 + Worker, ou R$ 10.995 com tiles na VPS se a quota contratual permitir. Os números mudam bastante com CPU e janela de pico; não são benchmark nem promessa de SLA.

### Armadilhas e achados

- A página da HostUS publica “até 30 TB/mês”, mas ainda é necessário confirmar a franquia e a regra de excedente do plano BR-16G. A hipótese usa 6 TB de tiles em 50 mil MAU e 12 TB em 100 mil.
- CPU e RAM do solver completo, simultaneidade, requests por usuário e cache de PMTiles não foram medidos. A taxa de 60 CPU-s por cálculo e 1 ms de CPU por Worker são hipóteses; a sensibilidade registra o impacto.
- Se o motor for para backend, endereços e coordenadas de entrega passam a sair do dispositivo; documentei minimização, TLS, logs sem payload, retenção e proteção contra abuso. Não foi encontrada vulnerabilidade nova porque não houve mudança de código; a exposição é risco de implementação futura.
- O Worker de tiles existe hoje, mas o endpoint privado do motor não. Corrigi o RNF-02 para explicitar essa fronteira e registrei DT-009 para benchmark, operação e privacidade. A divergência de redação ADR-007 × ADR-010 segue aberta; esta análise não decidiu MapLibre/PMTiles.
- Na finalização, `meio_de_validacao.casos` continha uma lista e o `path.resolve` lançava erro de tipo; o campo foi corrigido para `null` e D006-1/D006-2 cobrem tipo inválido e caminho válido. A mesma tentativa revelou a chave incorreta `o_que_existe_pronto_80_por_cento`; corrigi para `o_que_existe_pronto_80_porcento`, tornei a seção obrigatória para perfis completos e o diagnóstico agora lista os campos ausentes. D006-3/D006-5 cobrem campos válidos, a variante incorreta, a seção omitida e o perfil compacto.
- As cifras de eCPM de 2024 no documento comercial foram marcadas como referência histórica não validada; não entram na soma de custo nem como receita comprovada.

### Gates e validação

- `node mentor.mjs verificar`: **APROVADO**. A ferramenta reconheceu cinco famílias de regras e aprovou marcadores, tetos, integridade referencial, carregamento e diretrizes arquiteturais.
- `git diff --check`: **APROVADO**, sem erros de whitespace.
- `npm run test:mentor` não iniciou porque o worktree não tinha `node_modules` (`vitest: not found`). A suíte foi executada pelo `vitest` já instalado no checkout principal, com dependências ligadas temporariamente ao worktree; **12/12 testes passaram**, incluindo D006-1 a D006-5. O link temporário foi removido após a execução.
- `tsc -p tsconfig.mentor.json`: **APROVADO** usando a mesma instalação local de dependências. `node mentor.mjs patch conferir` reconheceu os cinco patches locais e `node mentor.mjs verificar` foi **APROVADO**.
- O gate oficial `npm run test` foi executado. A versão mutante sem a guarda falhou e registrou o vermelho TDD; restaurada a guarda, D006-1/D006-2 e os demais testes do Mentor passaram, mas a suíte completa falhou em 13 testes do laboratório por falta dos módulos Python `osmium` e OR-Tools. O gate foi marcado **INVÁLIDO como gate** para esta alteração de documentação/Mentor, com a limitação registrada; não está sendo apresentado como aprovado.
- Conferência independente em Python: reproduziu os números das nove escalas, incluindo VPS e os totais R2/Worker.
- Gates de tipo, lint e build do produto não foram executados porque nenhum código do produto ou infraestrutura foi alterado. A validação específica do Mentor foi feita por teste e typecheck. Validação manual do app não se aplica à tarefa DOC, conforme `.mentor/processos/tarefa.md`.
- A validação manual foi registrada como dispensada pelo CLI: tarefa documental sem impacto executável; cálculos e fontes tiveram conferência local.

A análise não autoriza migrar a arquitetura. Para recalibrar os degraus de capacidade, faltam medir CPU/RAM do solver em servidor sob carga representativa e confirmar a franquia e o excedente de tráfego do plano HostUS.

```json mentor:memoria
{
  "resultado": "Análise de custo por MAU documentada como cenário condicionado, documentos relacionados atualizados e bug de tipo no fechamento do Mentor corrigido com regressão local.",
  "aprendizados": [
    "A capacidade por MAU depende de CPU-segundos por cálculo e distribuição do pico; MAU sozinho não determina quantas VPS são necessárias.",
    "O campo meio_de_validacao.casos é caminho textual para catálogo; listas de cenários pertencem ao roteiro.",
    "A instalação local de dependências no worktree não estava disponível; a suíte Mentor pôde usar temporariamente o node_modules do checkout principal sem alterar esse checkout."
  ],
  "limites_conhecidos": [
    "CPU/RAM do solver em servidor e franquia/excedente contratual do plano HostUS ainda precisam de medição/confirmação.",
    "A análise é financeira e não decide migrar o cálculo ao backend, escolher PMTiles/R2 nem substituir ADR-002.",
    "O gate completo de testes do produto depende dos módulos Python opcionais osmium e OR-Tools; a regressão específica do Mentor passou e o gate foi marcado inválido para este escopo."
  ]
}
```

## Plano técnico (Portão 1)

<!-- mentor:plano:inicio -->
### Problema e decisão de escopo

A estimativa de custo de 20/07/26 assume o cálculo de rota no dispositivo. O mantenedor agora prefere avaliar o motor e a receita executados no backend para evitar distribuir o pacote ao cliente, e pediu custo unitário e mensal em escalas de MAU. O problema canônico é unit economics com capacidade por demanda de pico (FinOps): compute fixo em degraus, operações/armazenamento de mapa por uso e transferência de dados.

A preferência por backend é uma premissa desta análise, não uma decisão arquitetural já aplicada. A ADR-002 e o contexto vigente continuam descrevendo cálculo local no produto atual. Este trabalho não modifica ADR, contexto nem código.

### Alternativas profissionais consideradas

1. **Modelo de unit economics por capacidade de pico e custo variável de mapa (escolhido):** separa CPU, leituras, armazenamento, Worker e transferência; revela degraus e sensibilidades. Custo: relatório com premissas, fórmulas e cenários.
2. **Custo médio simples por MAU:** é fácil de ler, mas mascara o degrau quando precisa subir de uma VPS para várias e não mostra pico, egress ou cache.
3. **Calculadora mantida em planilha:** facilitaria recalcular após obter medições, mas criaria outro artefato e fórmulas para manter antes de existir benchmark real. Fica para depois de estabilizar os dados.

### Arquivos planejados

- **Novo:** docs-mentor/rascunhos/analises/2026-10-25--custos-backend-e-tiles-por-escala.md. Análise por 100, 500, 1.000, 2.500, 5.000, 10.000, 25.000, 50.000 e 100.000 MAU. Deve separar total mensal, R$/MAU, VPS, R2, Worker e tráfego. Premissas iniciais para modelar e testar por sensibilidade: 22 execuções mensais por MAU; 60 CPU-segundos por execução como hipótese não medida; pico de 3 horas; 70% de utilização alvo; VPS brasileira de 8 vCPU/16 GB; 20 GB de PMTiles; 3.000 leituras/MAU/mês e 40 KB por leitura. Incluir sensibilidades de CPU (5, 10, 30, 60 e 120 CPU-s), janelas de carga e cache. Não chamar essa hipótese de benchmark.
- **Modificar:** docs/rascunhos/plano-infraestrutura-e-custos.md. Adicionar aviso e link datados para a nova análise; manter intactas as contas e decisões de 20/07/26 como histórico, indicando que não representam a hipótese de compute no backend.
- **Modificar:** docs/rascunhos/analise-comercial-2.0.md. Corrigir ou apontar as afirmações de que roteirização não tem custo e tiles são o único custo, distinguindo compute local atual, compute remoto hipotético e custo de entregar os dados.
- **Modificar:** docs/requisitos/nao-funcionais.md. Precisar que o Worker de tiles já existe, enquanto backend de cálculo ainda não existe; a análise não troca a ADR-002.
- **Modificar:** docs/dominios/divida-tecnica.md. Registrar como questões abertas o benchmark CPU/memória, a quota contratual de tráfego do provedor, o desenho de privacidade/abuso do backend e a discrepância textual ADR-007 × ADR-010. Não tratar eCPM de anúncios como receita comprovada; manter a lacuna aberta se não houver fonte atual.
- **Modificar:** docs-mentor/tarefas/abertas/TASK-DOC-006.json e esta narrativa para registrar plano, fontes, critérios e desfecho. Índices e contexto derivados continuam sob geração do Mentor.
- **Modificar (correção Mentor descoberta ao fechar):** `.mentor/scripts/cmd-tarefa.ts` deve validar o tipo de `meio_de_validacao.casos` antes de chamar `path.resolve`, e exigir as três chaves canônicas de `discordancia` nos perfis completos, listando as ausentes mesmo quando a seção foi omitida; cobrir tipos e caminhos de catálogo, chaves canônicas e variante incorreta, seção ausente e dispensa do perfil compacto em `docs-mentor/melhorias-do-pacote.test.ts`, registrar o caso em `docs-mentor/melhorias-do-pacote.md` e o digest local em `docs-mentor/patches-do-pacote.json`.

### Modelo de custo a documentar

- **Compute:** VPS = max(1, ceil(MAU × execuções por dia por MAU × CPU-s por execução / (vCPU × 3.600 × janela de pico em horas × utilização alvo))). Com uma execução diária por MAU ativo em 22 dias úteis, o numerador diário é MAU × CPU-s; separar esse pico de uma hipótese distribuída em 8 horas. Custo VPS = quantidade × preço mensal observado. Não supor que MAU equivale a simultaneidade garantida.
- **MapLibre/PMTiles no R2:** assumir 20 GB compartilhados, 3.000 range/GET requests por MAU/mês e 40 KB médios (120 MB/MAU/mês). Calcular Standard storage e Class B após os free tiers. Separar acesso direto ao R2 de uma passagem por Worker. Para o Worker, usar o plano Free quando a carga diária couber em 100 mil requests/dia; no Standard, considerar US$ 5 base, 10 milhões de requests e 30 milhões de CPU-ms incluídos, mais excedentes. Declarar CPU do Worker como não medida.
- **Tiles servidos pela VPS:** calcular volume mensal transferido. A HostUS publica até 30 TB/mês, mas a franquia contratual do BR-16G ainda precisa ser confirmada; não zerar egress sem essa condição. Usar AWS Lightsail em São Paulo apenas como referência de sensibilidade, não como cotação equivalente ao HostUS.
- **Moeda e fontes:** datar preços oficiais consultados até 25/10/26 e câmbio de venda PTAX de 23/10/26 (R$ 5,0377/USD). Declarar que impostos/IOF não estão incluídos.
- **Custos fora da soma-base:** balanceador, redundância/HA, banco persistente e backup de dados, autenticação/billing, geocoding, impostos, mão de obra operacional e custo de desenvolvimento. Explicar se são inexistentes, opcionais ou ainda sem preço.
- **Privacidade e proteção:** endereços/coordenadas do romaneio são dados pessoais que passariam pelo backend; prever TLS, validação de tamanho/formato, processamento sem persistência no cenário-base, logs sem payload, retenção mínima, controle de abuso e monitoramento. Esclarecer que código não enviado ao cliente fica menos exposto, mas consultas black-box ainda permitem inferir o comportamento.

### Decisões aplicáveis e reuso

- **ADR-002:** o produto atual calcula localmente; comparar backend como cenário. Adotar backend exige nova autorização arquitetural.
- **ADR-007:** mantém camada de tiles e abstração; o próprio documento deixa provedor/renderização específicos em aberto. Não afirmar que escolheu MapLibre por causa desta análise.
- **ADR-010:** basemap visual e dados roteáveis são objetos separados. Não somar custo de entrega do grafo como se fosse custo do basemap.
- Reusar docs/rascunhos/plano-infraestrutura-e-custos.md, docs-mentor/rascunhos/analises/2026-09-14--ferramentas-app-mobile-roteirizacao.md, docs-mentor/rascunhos/planejamentos/2026-09-14--base-final-motor-e-app-mobile.md e as três ADRs acima. A nova análise é necessária porque os números antigos assumem outra localização do cálculo.
- Não criar planilha, script de produto, dependência, serviço ou alteração de infraestrutura nesta tarefa.

### Impacto, riscos e proporcionalidade

O trabalho altera documentação de custos, segurança, disponibilidade e manutenção, além de validações defensivas e regressões locais no Mentor; não muda código do produto, dados persistidos ou decisão arquitetural. Riscos centrais: CPU real desconhecida; simultaneidade não derivável de MAU; franquia contratual do BR-16G ainda a confirmar apesar da página HostUS anunciar até 30 TB/mês; cache e requests Range do PMTiles não medidos; custo cloud em USD sujeito a câmbio/impostos; endereços transferidos para servidor; e API passível de sondagem. O preço de eCPM não será usado para afirmar receita.

Pediriam uma análise nova de custo por usuário para backend + tiles vetoriais. Proponho um relatório datado e referências pontuais nos documentos que repetem as premissas, porque a estimativa anterior parte de A* local e cria uma conclusão incompatível com o cenário pedido. Isso tem o tamanho do pedido: sem implementação, nova dependência ou calculadora a manter.

### Critérios de aceite

1. A análise contém custo mensal e custo por MAU nas escalas de 100, 500, 1.000, 2.500, 5.000, 10.000, 25.000, 50.000 e 100.000, com compute, tiles e total separados.
2. Fórmula de capacidade, janelas de carga, CPU-segundos e quantidade de execuções são explícitos; hipóteses não medidas e sensibilidades ficam identificadas.
3. Comparação entre R2 direto, R2 via Worker e tiles servidos pela VPS inclui free tiers, egress, o anúncio público de até 30 TB/mês e a confirmação ainda necessária da franquia contratual do BR-16G.
4. Preços e conversão monetária são citados com fonte oficial e data; impostos e itens excluídos ficam listados.
5. Endereços e coordenadas no backend, logs, retenção e consultas de inferência aparecem como impactos e riscos, sem declarar conformidade legal.
6. A análise de 20/07/26 permanece preservada, recebe link/aviso de atualização e deixa de ser confundida com a nova hipótese.
7. Os documentos alterados não dizem que o backend já existe nem substituem silenciosamente ADR-002; pendências que não sejam corrigidas ficam registradas como abertas.

### Validação planejada

Conferir tabelas com cálculo independente local (sem salvar novo script), abrir fontes oficiais de VPS, R2, Workers, câmbio e transferência, executar node mentor.mjs verificar e revisar o diff limitado aos documentos listados. Não se aplica smoke manual do produto: nenhuma UI, persistência, algoritmo ou infraestrutura será implementada.

### Avaliação

- **Planejamento:** tamanho P; complexidade moderada; dimensão dominante: incerteza de carga/preços; perfil geral; effort médio.
- **Execução:** tamanho M; complexidade moderada; dimensão dominante: incerteza de CPU, simultaneidade e tráfego; perfil geral; effort médio.
- **Dependências novas:** nenhuma.
- **Estado da arte/custo de oportunidade:** não aplicável; não se constrói solver, protocolo nem serviço, e o esforço IA permanece M.

<!-- mentor:plano:fim -->
