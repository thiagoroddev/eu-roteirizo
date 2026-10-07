# Épico: Receita OR-Tools para comparação de sequenciamento

Status: rascunho de planejamento. A autorização desta sessão cobre a elaboração, o registro, o commit e a publicação deste plano; não autoriza executar suas fatias nem alterar o produto.

## Problema e resultado esperado

O laboratório já compara receitas simples sobre uma matriz viária comum, mas ainda não tem uma referência de busca combinatória mais forte para sequenciar um conjunto fixo de paradas. O objetivo é adicionar OR-Tools como mais uma receita experimental e medir quando ela melhora distância, tempo operacional modelado e demais métricas comuns, sem confundir uma solução melhor com prova de ótimo global.

O primeiro recorte é o problema de sequenciamento de veículo único (TSP aberto ou fechado conforme os endpoints da tentativa), com paradas e âncoras já preparadas. Valhalla continua responsável por produzir tempos e distâncias direcionados da rede; OR-Tools escolhe uma ordem usando a matriz fornecida. O avaliador físico atual reconstrói e valida a solução para que OR-Tools e receitas existentes sejam comparados sob a mesma régua.

O ganho esperado é uma referência comparativa de qualidade: quantificar em quais cenários a busca do OR-Tools vence as construções heurísticas simples e qual orçamento de tempo/custo computacional isso exige. Não se promete superioridade em todos os casos, ótimo global, redução de tempo de atendimento ou mudança da roteirização do app.

## Evidências e reuso

- `__utilidades-back-office__/routing-lab/core/recipe.ts`: uma receita hoje recebe cenário, matriz dirigida, fórmula, endpoints e orçamento, e `execute` retorna resultado síncrono.
- `__utilidades-back-office__/routing-lab/core/runner.ts`: constrói matrizes para entregas/paradas, prepara agrupamentos fixos, executa receitas e passa a sequência ao avaliador físico comum.
- `__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts`: obtém tempos e distâncias da matriz Valhalla (`sources_to_targets`). A nova receita não deve recalcular estrada nem copiar o motor de roteamento.
- `__utilidades-back-office__/routing-lab/core/objective.ts`: fornece objetivo efetivo da receita, separado da avaliação física final.
- O protótipo externo `../valhalla-teste/ortools_solver.py` demonstra uma função Python que consome matrizes e resolve sequenciamento aberto; pode orientar a prova de conceito. Seu endpoint, obtenção de grafo/rotas e formatos de importação/exportação não são contratos do laboratório e não devem ser copiados sem revisão.
- O protótipo classifica qualquer solução encontrada como `OPTIMAL`, inclusive sem evidência de prova de otimalidade. A fatia de investigação deve corrigir essa interpretação: reportar status real do solver, limite atingido e qualidade da solução separadamente.
- O protótipo contém conjuntos de dados pessoais rastreados. Não copiar valores, arquivos ou fixtures; usar casos sintéticos e dados anonimizados e minimizados.

## Alternativas profissionais e recomendação

| Alternativa | Vantagens | Custos / limites |
|---|---|---|
| Manter apenas construtores e refinadores TypeScript existentes | Já executam no Worker e no CLI, simples de distribuir e depurar | Não cria referência externa mais forte; o plano não mede ganho comparativo de outro solver |
| Reusar o núcleo Python do protótipo por uma ponte local | OR-Tools oferece busca de roteamento madura; recebe a matriz existente e evita reconstruir os custos de rua | O contrato de receita atual é síncrono; ponte, empacotamento Python, versionamento, cancelamento e paridade Browser Worker/CLI precisam ser provados |
| Executar Python apenas como subprocesso do CLI | Ponte inicial pequena e fácil de depurar | Browser Worker não pode lançar subprocesso; comparação na UI não teria paridade sem outro executor |
| Reimplementar solver em TypeScript ou WASM | Poderia manter execução no Worker | Reimplementa/introduz runtime de otimização, aumenta escopo e não reutiliza a biblioteca consolidada |

Recomendação: investigar primeiro a fronteira do executor. Manter a receita como participante do catálogo comum e usar o solver Python/OR-Tools como adaptador local, caso uma ponte segura e testável sirva ao laboratório e ao CLI. Não decidir silenciosamente entre serviço local e subprocesso: a primeira fatia deve comparar as opções e apresentar consequências. Se a UI precisar do mesmo solver, subprocesso somente no CLI não é solução completa.

## Contratos comuns e limites de escopo

- Matriz direcionada, com assimetria preservada; custo inacessível segue representação e validação atuais, sem converter ausência em zero.
- Universo de entregas/paradas invariável: todos os IDs precisam aparecer exatamente uma vez, exceto nós de início/fim que são apenas extremos externos e não contam como entrega.
- Início/fim seguem as políticas e endpoints do cenário; sequência aberta não deve receber retorno implícito.
- Primeiro comparativo mantém partição de paradas, âncoras, circuitos a pé, perfil Valhalla, fórmula e critérios de validade constantes entre receitas.
- O resultado do solver não substitui métricas físicas. O runner existente recalcula a rota e sua validade.
- Registrar duração, orçamento, versão do OR-Tools, estratégia/parâmetros e status de busca. `FEASIBLE`/limite atingido pode ser solução válida; não afirmar `OPTIMAL` sem status de prova correspondente.
- Primeira onda não inclui otimizar agrupamento junto com ordem, mover âncoras, substituir receitas simples, integrar ao app público nem buscar estacionamento.
- Dados permanecem locais; fixtures de demonstração não carregam coordenadas ou identificadores pessoais do protótipo.

## Decisões e análise de impacto

Não há ADR consultada que imponha um executor Python ao laboratório. A escolha de executar um runtime Python persistente/serviço local atravessa Browser Worker, CLI, dependências, ciclo de vida, rede local e tratamento de dados; portanto, se confirmada, exige análise de impacto e ADR antes da implementação de integração. A decisão está aberta à conclusão da fatia A.

**Alcance:** contrato de receita/runner, execução no Worker e CLI, distribuição do runtime, validação comparativa. **Reversibilidade:** receita experimental pode ser removida sem mudar o roteador público; adicionar Python/serviço ao fluxo tem custo operacional e de instalação mais alto. **Riscos:** indisponibilidade do serviço, incompatibilidade de versões e comparação inválida por custos/endpoints diferentes. A fronteira local, fixture comum e avaliação final independente mitigam, mas não eliminam a necessidade de instalar/manter o runtime.

## Fatias candidatas e dependências

1. [A · Spike de contrato, status e ponte local](fatias/a-spike-contrato-e-ponte-local.md) — pré-requisito decisório; sem mudar produto.
2. [B · Adaptador Python e contrato JSON](fatias/b-adaptador-python-ortools.md) — depende de A; prova isolada e versionada.
3. [C · Receita assíncrona no laboratório](fatias/c-receita-async-no-laboratorio.md) — depende da decisão e do contrato de B; integra seletor, Worker/CLI e runner.
4. [D · Benchmark e validação da comparação](fatias/d-benchmark-e-validacao.md) — depende de C; mede qualidade e documenta o uso manual.

## Proporcionalidade, esforço e habilidades

Pediram uma receita adicional para comparar a qualidade dos algoritmos simples. Proponho quatro fatias porque o pedido toca uma dependência consolidada de outro runtime, o contrato síncrono compartilhado e dois executores do laboratório. Uma única receita isolada esconderia a decisão de transporte e produziria comparação sem integração reproduzível. O escopo permanece restrito ao laboratório e reutiliza matriz, agrupamento e avaliação existentes.

- Planejamento: carga M, complexidade moderada, dimensão dominante `incerteza`, perfil geral, effort médio.
- Execução do épico: carga G dividido em quatro fatias; complexidade alta, dimensão dominante `acoplamento` (ponte/executor/runner), perfil avançado, effort alto. A primeira fatia é M/alta (`incerteza`), as demais devem ser refinadas após seus achados.
- Habilidades previstas: `spike-e-investigacao` para A; `contratos-de-api` e `test-design` para B/C; `ui-design` se a fatia C alterar controles ou estados de interface; `test-design` e roteiro manual para D. Recarregar as skills `.agents/skills/` vigentes ao abrir cada tarefa.
- Verificação do plano nesta sessão: inspeção dos contratos e do processo Mentor; `node mentor.mjs verificar` após a gravação. Os gates de produto e validação manual pertencem às tarefas futuras, não ao rascunho.

## Promoção e destino

Antes de executar, transformar uma fatia por vez em tarefa formal pelo Mentor, rever este plano diante dos achados da fatia A e criar ADR/análise de impacto se for confirmada uma nova fronteira de runtime. Não reservar IDs à mão nem inferir que o plano registrado autoriza implementação.

## Navegação

- [Índice das fatias](fatias/README.md)
- [A · Spike](fatias/a-spike-contrato-e-ponte-local.md)
- [B · Adaptador](fatias/b-adaptador-python-ortools.md)
- [C · Integração](fatias/c-receita-async-no-laboratorio.md)
- [D · Comparação](fatias/d-benchmark-e-validacao.md)
