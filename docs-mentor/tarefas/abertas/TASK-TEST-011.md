<!-- mentor:plano:inicio -->
# TASK-TEST-011 — Plano do Portão 1

**Título:** Avaliar qualidade e eficiência das receitas com baselines reproduzíveis  
**Iniciativa:** TASK-BG-075 · Frente F · **Estado:** proposta, aguardando aprovação do Portão 1  
**Ambiente de trabalho:** branch da tarefa em worktree no SSD.

## Pedido e problema

Prosseguir à próxima frente pendente da TASK-BG-075. A frente F precisa comparar qualidade e eficiência com baselines e medições comparáveis. O relatório OR-Tools existente documenta uma execução única e não permite estimar p95 ou dispersão. Além disso, o campo chamado `matrixBuildMs` recebe `commonPreparationMs`, que inclui outras fases preparatórias.

O problema canônico é a avaliação comparativa de receitas do VRP/TSP operacional. A entrega será F1: uma série serial e auditável que reusa `benchmarkOrtools.ts`, eventos de matriz, manifestos, `auditArtifact` e `enumerateMinimum`. Não muda os algoritmos ou os custos de produção.

## Decisão proposta e alternativas

A proposta é repetir cada cenário 30 vezes por padrão, mantendo configuração, matriz, fórmula, endpoints e orçamento constantes. Os modos individual e agrupado formam coortes separadas. Cada amostra conserva tentativa, manifesto, linhas da matriz, fingerprints, status e ambiente. O relatório apresenta os valores brutos, p50, p95 nearest-rank, mínimo, máximo e tamanho da amostra para score, distância e tempo físicos, operações, execução, solver e matrizes. As falhas permanecem visíveis no denominador.

Considerei duas ferramentas consolidadas. [Tinybench](https://github.com/tinylibs/tinybench), licença MIT, oferece medições assíncronas e estatísticas percentílicas, mas não valida manifestos, rotas, pacotes ou fingerprints. [Hyperfine](https://github.com/sharkdp/hyperfine), licença MIT ou Apache-2.0, repete comandos e exporta estatísticas, mas mede o processo inteiro e não as fases ou a qualidade da rota. Reusá-las exigiria adaptar suas amostras às evidências do laboratório; não acrescenta valor suficiente para esta tarefa nem justifica nova dependência.

## Protocolo e réguas

O protocolo compara as heurísticas locais Nearest Neighbor, Cheapest Insertion e Relocate com OR-Tools local, com configuração e orçamento fixos. Cada receita é agregada separadamente; não se escolhe só o melhor resultado depois da campanha. Não se comparam valores de matrizes, fórmulas, fingerprints ou modos diferentes.

- **Piso:** ordem de entrada e heurísticas locais catalogadas, sem seleção oportunista do vencedor.
- **Teto:** mínimo independente de tempo veicular na mesma matriz dirigida para rota individual de até oito entregas. Não é ótimo do score completo, não certifica agrupamento nem ótimo operacional.
- **Padrão de indústria:** OR-Tools com estratégia e orçamento declarados. `ROUTING_SUCCESS` significa viável; não significa ótimo.
- **Série:** 30 repetições seriais por cenário. Abaixo de 20, p95 é marcado como insuficiente para comparação. Medir o tempo de cada matriz pelos eventos `matrix.started/completed`; conservar `commonPreparationMs` como fase total separada.

O cenário de oito entregas é sintético e versionado. O controle já produzido por TASK-RF-095 contém três endereços e cinco pacotes e será reutilizado como comportamento normal. Sua agregação não representa perda: o auditor conserva o multiconjunto de pacotes sem exigir um marcador por pacote. Sem rota humana histórica, não se declara baseline humana real; desempenho e qualidade de campo permanecem inconclusivos.

## Escopo por arquivo

- `node/benchmarkOrtools.ts`: capturar eventos e matriz por rodada, preservar manifesto e fingerprints, expor provedor efetivo e separar tempo real de matriz do tempo comum de preparação.
- `node/benchmarkOrtools.test.ts`: testar captura de matriz, provedor e fases.
- `node/benchmarkSeries.ts`: orquestrar rodadas seriais, calcular estatísticas por receita/coorte, auditar e escrever JSON/Markdown e dados brutos replayáveis.
- `node/benchmarkSeries.test.ts`: testar CLI, pareamento, estatísticas, falhas, fingerprints, auditoria e controles.
- `node/__fixtures__/benchmark-quality-8.json`: fixture sintética estática de oito entregas.
- `package.json`: adicionar script CLI sem nova dependência.
- `routing-lab/README.md`: documentar protocolo, comando, métricas e limites.
- `.mentor-saidas/routing-lab/TASK-TEST-011/baseline-series/`: relatórios e evidências da execução final.

As alterações de `contexto.json`, índice e reserva são saídas do registro Mentor e também entram na reconciliação. Não alterar `src/`, algoritmos, ranking, fórmula de produção, UI, persistência ou dados de destinatários.

## Critérios de aceite e validação

1. Série serial de IDs únicos com configuração e fingerprints estáveis; coortes incompatíveis não se misturam. Teste: `benchmarkSeries.test.ts`.
2. Manifesto e matriz dirigida bruta por rodada; tempo da matriz separado do total de preparação, execução e solver. Testes: `benchmarkOrtools.test.ts` e `audit.test.ts`.
3. p50/p95 nearest-rank, mínimo, máximo, n, amostras e falhas preservadas; amostra insuficiente explicitada. Teste: `benchmarkSeries.test.ts`.
4. Controle 3 endereços/5 pacotes classificado como normal, com cobertura integral do multiconjunto de pacotes. Testes: `benchmarkSeries.test.ts` e `audit.test.ts`.
5. Oráculo limitado a oito entregas certifica apenas tempo veicular individual na matriz observada; agrupamento e rua real permanecem sem essa prova. Testes: `benchmarkSeries.test.ts`.
6. JSON, Markdown e configuração permitem repetir a entrada e auditar artefatos offline; conclusões distinguem defeito, comportamento normal e inconclusivo. Teste: `benchmarkSeries.test.ts`.
7. Após implementação, executar a série ao vivo com 30 repetições e timeout de 1 s usando a fixture de oito entregas e o controle RF-095; preservar resultados por rodada. O comando planejado está registrado no critério de aceite do JSON. Se o serviço OR-Tools estiver indisponível, registrar gate inconclusivo em vez de declarar campanha aprovada.

Testes unitários usarão respostas simuladas e não dependem de rede. A medição real depende do serviço OR-Tools local, conforme padrão de stack já registrado. Registrar Node, plataforma, arquitetura, CPU e versão do solver. Os tempos de execução existentes têm granularidade de milissegundos; diferenças abaixo dessa resolução não demonstram ganho. Memória de pico, baseline humana histórica, efeito em OSM real e integração à UI cotidiana ficam fora desta fatia.

## Arquitetura, domínio e composição

ADR-002 mantém grafo dirigido, perfil e proveniência; uma matriz capturada descreve o insumo do benchmark, não valida por si só a rua real. ADR-012 mantém a tarefa coesa e limita o esforço a G. A skill `avaliacao-algoritmos-de-rota` separa custo, distância, validade e desempenho; `test-design` orienta controles e provas discriminatórias; `contratos-de-api` cobre CLI/artefatos; `revisao` cobre a revisão Standard.

A direção do épico se mantém: C, D e E1/E2/E3 já estão concluídas. Esta fatia cria a base estatística e auditável de F, sem reabrir correções validadas. Referência humana histórica, memória e integração diária continuam sendo refinamentos posteriores da frente F.

## Limites de conclusão

Uma divergência de score ou rota é uma diferença medida, não um defeito automaticamente. Só classificar defeito com contraprova e auditoria; classificar agregação 3/5 como normal; classificar serviço ausente, amostra inadequada, divergência de fingerprint ou extrapolação para mapa real como inconclusivo. A ordem de entrada sintética não será apresentada como rota humana real. Endereço e número sem dado identificador pessoal permanecem visíveis.

**Portão 1:** implementação não começa enquanto este plano não for aprovado.
<!-- mentor:plano:fim -->
