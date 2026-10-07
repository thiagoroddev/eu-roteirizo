# Execução por fatias e validação

Este é um roteiro de implementação futura. Os critérios abaixo destinam-se às tarefas que vierem a ser aprovadas; não constituem gates executados deste rascunho. Esforço global estimado: G/XG, pela combinação de motor, isolamento, dados e UI. Não tentar entregar tudo em uma única alteração.

## Preparação pela IA executora

1. Ler `.mentor/nucleo.md`, contexto e processos vigentes; conferir branch/status, pois esta análise foi feita na main e consultou o spike por `git show`.
2. Obter autorização de implementação deste plano ou de uma fatia. Criar tarefas e ADR conforme o Mentor; gerar IDs pelo CLI, sem inventar IDs neste documento.
3. Usar ramo/worktree próprio a partir da base atual. Não mesclar integralmente `wip/spike-003`: ele contém estado antigo do projeto. Recuperar apenas fontes experimentais necessárias, com proveniência e comparação.
4. Manter o relatório original, snapshots e saídas privadas intocados. Não executar comandos históricos que atualizam snapshots sem necessidade explícita.
5. Se instruções, versões ou contratos mudaram, registrar a diferença e ajustar o plano antes de expandir o escopo.

## Fatias propostas

### A — Referência recuperada e cenário individual caracterizado

Depende apenas da autorização do escopo. Esforço M.

Criar `references/spike003/{manifest.json,individualReference.ts,individualReference.test.ts}` na raiz nova. Recuperar dependências puras necessárias em subpasta versionada dessa referência; registrar lista exata de arquivos/hashes antes da extração. Se os hashes da rodada não forem recuperáveis, rotular a revisão disponível e preservar o resultado histórico separadamente.

Criar `core/{types.ts,scenario.ts,scenario.test.ts}` e `node/legacyReportImport.ts`. Usar o corpus existente como entrada por adaptador, sem alterar seu inventário. Definir fixtures sintéticas pequenas e pontos individualizados com ordem/pacotes preservados.

Aceite: mesma entrada e implementação recuperada produzem mesma sequência/métricas dentro de tolerância numérica declarada; diferença explicada é nova versão. Uma execução individual não executa agrupamento escondido nem altera arquivos históricos. A ausência de código histórico não impede abrir relatórios como referência somente de leitura.

### B — Avaliação comum, malha e endpoints

Depende de A. Esforço G.

Criar `core/{endpoints.ts,evaluate.ts,validation.ts}`, `providers/{localRoadProvider.ts,matrix.ts,cache.ts}` e testes correspondentes. Implementar contrato estrito de caminho ausente e aproximação, snapshot serializável e regras de início/fim do documento 03.

Caracterizar o custo atual do A* sem modificá-lo. A variante adaptada pode usar código experimental próprio. Incluir diagnóstico de fronteira da malha e projeção; consulta a nova malha é preparação explícita, não fallback durante medição.

Aceite: métricas/validade não dependem do algoritmo que propôs a ordem; cenário desconectado não ganha por distância curta; todos os modos de extremos funcionam em exemplos dirigidos; geometria exibível é a mesma avaliada. Comparação direta só em coorte compatível.

### C — Registro, receitas e fórmulas

Depende de B. Esforço G.

Criar `core/{registry.ts,recipe.ts,capabilities.ts}`, `formulas/{definition.ts,validate.ts,evaluate.ts,presets.ts}` e `algorithms/{importedOrder.ts,nearestNeighbor.ts,cheapestInsertion.ts,relocate.ts,twoOptDirected.ts}` com testes por contrato. Adicionar adaptador `spikeIndividualLab.ts`, versionado separadamente da referência.

Implementar objetivo editável na aceitação de movimentos; não somente na tabela. Incluir orçamento, parâmetros tipados, sementes e políticas de desempate. Os enums/campos de agrupamento futuro entram agora, com capacidade explicitamente ausente.

Aceite: ao menos referência + duas receitas novas selecionáveis; adicionar uma receita não exige alterar avaliador ou mapa; formulação em tempo e distância não mistura unidades; mudar custo constante de parada no individual não altera o ranking por causa desse termo. Todas as limitações de capacidade aparecem antes da execução.

### D — Executor repetível, persistência e CLI

Depende de C. Esforço G.

Criar `core/{runner.ts,budget.ts,manifest.ts}`, `browser/{lab.worker.ts,workerProtocol.ts,storage.ts,importExport.ts}` e `node/{run.ts,corpusAdapter.ts,snapshotAdapter.ts}`; testes de runner, cancelamento, cache, formato e bancos isolados.

Registrar scripts dedicados no `package.json` (nomes propostos: `lab:run`, `test:lab`, `dev:lab`, `build:lab`). Escolher runner TS compatível com o runtime instalado, preferindo infraestrutura atual; não pressupor que Node executa TypeScript sem configuração. Não instalar backend de contas ou serviço remoto.

Primeiro executor sequencial, reaproveitando preparação comum de forma documentada. Persistir tentativas concluídas incrementalmente. Retomada cria continuação vinculada ao mesmo manifesto e só reutiliza tentativas cujos hashes/configurações batem; não reivindicar continuação exata no meio de um algoritmo sem checkpoint próprio.

Aceite: CLI e worker devolvem mesmas soluções para execução determinística com orçamento por operações; cancelamento não congela a UI nem aprova rodada parcial; reload permite consultar resultado salvo; falta de quota não apaga histórico; pacote completo pode ser reimportado sem acessar armazenamento do produto.

### E — Aba e bancada visual

Depende de D. Esforço G.

Criar `browser/{entry.tsx,LaboratoryPage.tsx,labels.ts}` e componentes mapeados no documento 04. Acrescentar contrato neutro e entrada vazia em `src/components/shell/optionalFeatures.ts` e `emptyOptionalFeatures.ts`; integrar slots no `src/App.tsx` e `BottomNav.tsx`. Resolver o alias no `vite.config.ts`; ajustar tipagem conforme necessário. Os nomes finais podem seguir convenção local, mantendo essa fronteira.

Criar cenários de UI para seleção múltipla, fórmula, extremos, execução, cancelamento, histórico e inspeção de trecho. Usar mapa independente que recebe geometrias prontas e primitivas existentes. Não refatorar `RouteMap.tsx` do produto só para aproveitar sua tela inteira.

Aceite: fluxo de ponta a ponta descrito no README; selecionar várias versões, editar coeficientes e escolher início/fim pelo mapa/lista; agrupamento futuro visível e explicitamente não executável; build público sem aba/rota/código experimental; nenhum dado privado no pacote.

### F — Rodada de caracterização e entrega

Depende de E. Esforço M/G, conforme corpus e orçamento aprovados.

Preparar matriz reduzida nos casos 1 e 2: referência individual, receitas novas, início livre enumerado e extremos fixos escolhidos; executar e guardar relatório novo. Não exigir ganho para aprovar a ferramenta. Investigar divergências com geometria e métricas do mesmo snapshot. Casos 3 e 6 sugeridos pelo relatório ficam reservados para avaliação posterior/generalização, sem ajuste antecipado neles.

Criar documentação operacional em `routing-lab/README.md` e protocolo de adição de algoritmo/receita/fórmula. Entregar comando reproduzível, cenário sintético, evidência de isolamento e resultados honestos, inclusive falhas e regressões.

Aceite: outra IA consegue reproduzir uma experiência, acrescentar variante sem tocar no motor padrão e explicar de onde vieram as métricas. Usuário faz validação manual da bancada antes do fechamento.

## Arquivos existentes: impacto permitido

| Arquivo/área | Alteração prevista |
|---|---|
| `src/App.tsx` | Consumir registro opcional neutro de rotas; cálculo e telas atuais preservados |
| `src/components/shell/BottomNav.tsx` | Consumir metadados opcionais de aba, ausentes na entrada padrão |
| `vite.config.ts` | Resolver entrada por modo, saída separada e política sem SW no laboratório |
| `package.json` | Scripts de laboratório; defaults públicos preservados |
| `tsconfig.app.json` / tipagens Vite | Incluir alias/tipos de worker e ambiente sem contaminar imports do núcleo |
| `eslint.config.js` | Regra de dependência e exceção estreita da entrada neutra, após confirmar nome/configuração atual |
| `docs-mentor/contexto.json` | Declarar chave, caminhos/saídas e gates novos aprovados; não copiar estados antigos de tarefa |
| `.gitignore` | Só se necessária uma saída ainda não coberta; `.mentor-saidas/**` já está ignorada |
| `src/__tests__/components/shell/AppShell.test.tsx` e testes de navegação | Caracterizar ausência do laboratório no app normal e integração do modo específico |
| `__utilidades-back-office__/auto-roteirizacao/**` | Leitura/reuso controlado; preservar experimentos e resultados históricos |
| `src/utils/routing/**`, reducers, serviços de persistência | Sem mudanças funcionais para atender experiências; eventual promoção exige tarefa distinta |

## Matriz mínima de testes

| Risco | Verificação significativa |
|---|---|
| Algoritmo omite/duplica entrega | Avaliador rejeita sequência adulterada, ainda que seu score seja pequeno |
| Matriz assimétrica | Caso com A→B diferente de B→A e inversão 2-opt que altera arcos internos |
| Extremos ignorados | Cobrir origem/destino externos, primeira/última entrega fixas, retorno, um ponto e combinações inválidas |
| Malha desconectada | Missing explícito; sem linha reta promovida a via; vencedor nulo se todas inválidas |
| Projeção | Dois pontos no mesmo segmento dirigido, ruas paralelas e projeção fora da cobertura |
| Fórmula enganosa | Unidades incompatíveis/NaN rejeitados; score decomposto; mudança real de objetivo altera a busca em fixture onde os objetivos divergem |
| Termo constante | Penalidade por parada no individual com N fixo altera score absoluto, não sua contribuição para a ordem |
| Referência alterada | Testes de caracterização antes/depois da extração; revisão/hash explícitos |
| Cache contaminado | Mudar perfil, direção, fórmula ou endpoint não reutiliza custo incompatível; dados compartilhados não são mutados |
| Reprodutibilidade | Mesmo snapshot/semente/orçamento por operações reproduz sequência/score; tolerância numérica documentada |
| Cancelamento | Worker ocupado termina com fallback; evento antigo não substitui rodada nova; tentativas concluídas preservadas |
| Persistência | Mesmo origin em teste, bancos do produto intactos antes/depois; importação inválida não causa gravação parcial |
| Build | Entrada padrão vazia, rota inacessível, módulos/worker/corpus ausentes de artefatos e precache públicos |
| Exportação | Round-trip do pacote completo preserva endpoints, receitas, hashes, geometrias e falhas; versão desconhecida não migra silenciosamente |
| Agrupamento futuro | Flags não suportadas bloqueiam execução; limites reservados persistem sem afetar resultado individual |

Para pequenas instâncias, usar enumeração exata independente da heurística como oráculo, com os mesmos extremos e matriz. Validar custo e restrições, não apenas igualdade com funções da própria implementação. A heurística pode perder para o ótimo e ainda estar correta; o teste deve detectar alegações falsas e movimentos que pioram quando se prometeu melhoria.

## Verificação manual a apresentar ao mantenedor

1. Abrir build normal: só Início e Rotas; acessar `/laboratorio` não abre ferramenta.
2. Abrir modo dedicado; importar cenário sintético e depois romaneio/snapshot privado.
3. Selecionar referência e duas receitas; executar livre/livre e inspecionar todas as entregas.
4. Fixar origem, depois destino/retorno, conferindo ordem e custos de aproximação/retorno.
5. Criar fórmula, duplicar receita e distinguir reavaliação de nova otimização.
6. Inspecionar trecho sem caminho, projeção e penalidade; confirmar ausência de falsa economia.
7. Cancelar uma rodada, alterar configuração e confirmar que resultados atrasados não entram na nova.
8. Recarregar, exportar/reimportar e conferir histórico. Verificar que roteiros do produto continuam intactos.
9. Abrir agrupamento futuro e conferir aviso/bloqueio em vez de resultado fictício.

Registrar comportamento observado e limitações na narrativa da tarefa; não preencher o resultado manual antecipadamente.

## Gates e fechamento futuro

Contexto consultado declara: tipos `npm run typecheck`, lint `npm run lint`, testes `npm run test`, build `npm run build` e validação manual. A IA deve usar os comandos do contexto vigente via `node mentor.mjs task gate <ID> <gate>` / `task gates <ID>`, conforme CLI local. Registrar também testes/build específicos do laboratório, sem substituir gates públicos por uma suíte mais estreita.

Antes do Portão 2, preencher `## Desfecho e Validação Real` com observações, peculiaridades de ambiente/cache/concorrência, evidências e resultado dos gates. Finalização/commit/push/publicação continuam dependentes das autorizações próprias. Não promover algoritmo só porque ganhou em dois romaneios.

## Depois da primeira entrega

Agrupamento inicial/final, âncora móvel, busca de inícios extremos, metaheurísticas, referência OR-Tools e calibração de tempos são experimentos separados. Cada um entra como nova receita/versão e testa uma hipótese declarada. O laboratório fica concluído para seu recorte mesmo que nenhum algoritmo novo vença o atual.
