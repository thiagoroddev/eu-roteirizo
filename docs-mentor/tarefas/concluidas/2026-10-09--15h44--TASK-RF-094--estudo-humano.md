# TASK-RF-094 · Auditoria offline do laboratório

## Aprovação e escopo

O mantenedor aprovou a fatia A da TASK-BG-075 no chat. Implementação autorizada; fechamento, commit da implementação e push permanecem separados. Agrupar rua+número em um ponto é preservado; perdas de pacote são conferidas por identidade/multiconjunto.

## Plano integral herdado

<!-- mentor:plano:inicio -->


### Objetivo e proporcionalidade

Transformar o laboratório em um executor de campanhas reproduzíveis, acessível à IA e ao mantenedor, que cria/importa cenários, executa configurações efetivas de todas as receitas e motores, captura evidências durante o cálculo e aponta automaticamente contraexemplos, problemas de eficiência e lacunas de evidência.

Problema canônico: testes baseados em propriedades, testes diferenciais e metamórficos, injeção de falhas, oráculos independentes e experimentação de otimização combinatória. Logs são observações; só um contrato verificável permite classificá-los como normalidade, defeito ou resultado inconclusivo.

Proporcionalidade: pediram detecção automática em todo o processo; proponho evoluir o núcleo e os comandos já existentes, com verificador independente e cenários compartilhados. O tamanho é XG porque envolve fronteiras de execução, dados e algoritmos; será dividido antes da implementação. Nenhum serviço novo, algoritmo de produção substituto ou plataforma de observabilidade é necessário. O objetivo não é executar indiscriminadamente todas as combinações nem prometer ausência universal de bugs.

TASK-BG-075 passa a iniciativa guarda-chuva, aberta na reserva. As fatias abaixo são propostas, sem IDs inventados ou cadastro automático nesta etapa. A direção e a primeira fatia são aprovadas antes de criar/iniciar trabalho em worktrees. Fatias distantes exigem refinamento antes de executar.

### Alternativas profissionais e decisão proposta

1. **Reusar `executeLabRun`, Vitest, manifestos e CLI; acrescentar auditoria externa ao resultado.** Preserva a equivalência com a tela, evita segunda implementação do produto e detecta contratos quebrados. É a direção recomendada. Custos: contratos efetivos, oráculos independentes, casos de regressão e manutenção de snapshots.
2. **Automatizar primeiro toda a interface.** Exercita cliques, importação e worker reais, mas é mais lento e sensível a rede/estado/DOM; não resolve sozinho a falta de oráculo. Reservar integração de navegador para fronteiras, exportações e diferenças de tela/CLI, após estabilizar o comando de campanha.
3. **Property testing com fast-check.** Geradores com seed e redução automática de contraexemplos são adequados à cobertura combinatória. Recomendada numa fatia posterior; avaliar versão e custo antes da instalação. Não construir um framework próprio de fuzzing/shrinking. Fonte primária: https://fast-check.dev/docs/core-blocks/.
4. **Solvers/exaustão como verdade de ordenação.** Enumeração independente para poucos pontos; limites inferior/superior para casos maiores. OR-Tools é participante, não oráculo único da própria ponte que tem defeitos. Heurísticas têm orçamento finito; gap positivo não significa erro de correção.

Regularizar `tsx` como dependência de desenvolvimento travada no lockfile na fatia de execução. Os scripts já o usam; npx não deve baixar runtime implícito numa campanha. Alternativa esbuild existente funcionou nesta investigação, mas um launcher de bundles adicionaria infraestrutura de manutenção. Type stripping nativo não é adotado sem resolver imports e compatibilidade da stack atual. Fonte primária do runtime: https://github.com/privatenumber/tsx. Instalação continua pendente de aprovação; não foi feita nesta sessão.

### Reuso, decisões e competências

Reusar `core/scenario.ts`, `core/runner.ts`, `core/manifest.ts`, `core/trace.ts`, `core/timeAudit.ts`, `core/eligibility.ts`, `core/validation.ts`, `core/objective.ts`, `providers/matrix.ts`, os três provedores atuais, `node/run.ts`, `node/explain.ts`, `node/benchmarkOrtools.ts`, fábrica sintética e fixtures existentes. Cada módulo novo abaixo cobre responsabilidade ausente: geração acessível, execução de campanha ou oráculo de auditoria; não duplicar avaliador operacional para conduzir a busca.

Decisões aplicáveis: grafo dirigido e ausência de contramão como invariante (ADR-002 legada); isolamento experimental do laboratório; dimensionamento/divisão (ADR-012); código/comentários em inglês e interface em português. A skill `consistencia-do-projeto` não declara diretrizes estruturadas aceitas para esta mudança. Propor ADR curta para contrato compartilhado de execução/evidência, com núcleo puro e adaptadores de I/O; registrar a decisão depois da aprovação, não como já aceita.

Habilidades selecionadas: `planejamento` (ondas e mérito), `spike-e-investigacao` (hipóteses e reproduções), `avaliacao-algoritmos-de-rota` (qualidade e custo), `roteirizacao-geoespacial` (grafo, matching e restrições), `test-design` (oráculos/controles/mutações), `contratos-de-api` (fronteiras dinâmicas) e `revisao` (parecer conforme processo). Padrões de TypeScript, Vitest e python-ortools já consultados; padrão de tsx deverá ser acrescentado quando adotado. Sem lacuna que justifique nova skill.

### Fatia A · Auditoria independente de artefatos · próxima entrega detalhada

Responsabilidade: ler cenário, manifesto e evidências já disponíveis; produzir achados estruturados e separar evidência insuficiente de conformidade. Deve executar sem solver ou rede. Não corrigir receitas para fazer a auditoria passar.

Arquivos sob `__utilidades-back-office__/routing-lab/`, salvo indicação:

- Novo `node/audit.ts`: entrada validada, classificação de achados, comparação de cobertura de entregas/pacotes, sequência versus pernas, extremos, partição, unidades, parcelas e proveniência; `findings.json` e relatório curto. Ler pacote `{scenario, manifest}` ou arquivos explícitos; rejeitar formato errado e opções desconhecidas. Distinguir contrato violado, baixa qualidade, limite de medição, problema ambiental e evidência ausente.
- Novo `node/audit.test.ts`: os contraexemplos mínimos desta campanha, controles válidos, cenário ausente, formato incompatível, pernas invertidas/omitidas, pacote perdido, valores não finitos e diferenças esperadas de matriz/traçado. Testes de defeitos verificam que o auditor os detecta; não aceitam resultado corrompido como comportamento correto.
- Novo `node/oracles.ts`: soma independente dos arcos esperados, incluindo origem externa/destino externo/retorno sem duplicar serviço; enumeração exata limitada e Dijkstra expandido com estado de via/manobra quando a fixture exigir. Não chamar A*, avaliador ou adaptador de solver como oráculo da camada examinada. Se faltam dados para conferir métrica, emitir inconclusivo.
- Novo `node/oracles.test.ts`: caminhos/custos escritos a partir de grafos pequenos conhecidos; custo zero, assimetria, conversão proibida, inalcançável e políticas de extremos. Exaustão se limita a até oito entregas e caso acima do limite não é rotulado ótimo.
- `package.json` e `package-lock.json`: dependência de desenvolvimento tsx travada; comandos locais para auditoria e os runners existentes. Sem dependência de runtime adicional no PWA.
- Novo `docs-mentor/padroes-de-stack/tsx.md`: uso local fixado e distinção entre executar TypeScript e fazer typecheck.
- `README.md` do laboratório: exemplos conferidos de arquivos e IDs reais; corrigir referência a `manifest.json` se a saída efetiva se chama `summary.json`; explicar execução/auditoria e limites.

Aceite: auditor acusa a perna ausente da injeção B07; reconcilia cinco pacotes na fonte e três na exportação quando ambas forem fornecidas; detecta destino omitido e arco de retorno sem custo; informa parcelas ausentes B08; casos íntegros não recebem esses achados. Prova por mutação de cada detector de integridade e controles negativos correspondentes. Falta de grafo, matriz bruta ou tile id impede certificar aspectos que exigem esses dados. Saída CLI usa códigos distintos: 0 sem violação no escopo aferido, 1 contrato violado, 2 configuração/ambiente impedindo execução; estes códigos não significam ausência de todo bug.

Validação: testes Vitest dos novos módulos; depois tipos/lint/testes/build pelos comandos declarados, registrados por `node mentor.mjs task gate <ID-da-fatia> <gate>`. A suíte completa é justificada nesta fatia por entrada externa e novo comando compartilhado, não por uma contagem decorativa de checks. Reproduzir offline sobre os artefatos persistidos; não usar a soma de parcelas do mesmo avaliador como única confirmação da fórmula.

Tamanho da fatia A: G, oito arquivos de produto/tooling/padrão. Esforço humano P para revisar contratos e saídas; esforço IA G. Não altera UI nem persistência do navegador. O ramo de trabalho usa `codex/` e worktree isolada; main recebe apenas registros/reserva conforme o fluxo do projeto.

### Fatias seguintes · resultados e fronteiras, a refinar por onda

**B · Gerador compartilhado de romaneios.** Extrair do callback da tela a criação a partir de pontos para módulo puro, mantendo I/O e cliques no adaptador. Reusar a fábrica canônica e regras de âncora. CLI cria cenários por coordenadas, layouts e seed, com controles de quantidade de endereços/pacotes, coincidência, acesso, extremos e grafos dirigidos. Preservar comportamento e mensagens da tela. Exportar JSON importável e XLSX de pacote por linha; corrigir B04 com round trip de identidade dos pacotes e preservar metadados pertinentes. Manter a regra de um ponto por rua + número: vários pacotes ou complementos no mesmo endereço não exigem vários marcadores. Menos pontos que pacotes é controle de normalidade, nunca critério isolado de defeito. A entrada precisa declarar unidades e formato, sem coerção silenciosa de coordenadas inválidas. Não inventar geocodificação ou rede real para uma fixture sintética. Expor comando de geração ao término desta fatia.

**C · Configuração equivalente e execução com evidências ao vivo.** Um contrato tipado efetivo de entrada para worker e Node, com validação nas fronteiras: cenário, extremos externos/fixos/livres, receita/variante e fórmula completa, agrupamento/partição, premissas, seed, orçamento, motor e snapshot. IDs desconhecidos falham; nenhum fallback de motor/fórmula sem declaração de efetivo e evidência. Reusar preparação de âncoras, matrizes e enriquecimento Valhalla; fixtures verificam equivalência dos campos de cálculo da UI/CLI. Eventos NDJSON por fase, progresso de matriz, início/fim de tentativa, melhora disponível, cancelamento e erro; gravar incrementalmente e terminar com marcador completo ou parcial. Disponibilizar o que cada motor realmente instrumenta; não prometer todas as decisões internas do OR-Tools. Capturar pedido/resposta HTTP, matriz original e normalizada, regras/sinais/configuração, versão de solver/motor/tiles, SHA do código, hashes dos dados e duração por fase. PII minimizada; nunca nome/CPF de destinatário nos artefatos.

**D · Correções discriminatórias dos defeitos demonstrados.** Subdividir por fronteira: ponte OR-Tools (B01–B03, status/versionamento, unidades e R02); snapshot/matching (B05–B06, sem suprimir restrição para tornar a rota acessível); integridade/ranking e matriz assíncrona (B07–B08). Primeiro reproduções vermelhas com controle, depois correção e teste da fronteira real. Serviço depende das premissas efetivas, não default oculto. Fórmula com termos constantes e peso veicular positivo pode reduzir ao objetivo veicular, com prova registrada; fórmula não suportada deve ser declarada incompatível em vez de fingir suporte. Não alterar agrupamento para explicar uma permutação. Contadores OR-Tools são contadores reais disponíveis ou indisponíveis; tempo de parede é outra unidade. Cancelamento, teto de requisição e CORS local têm contrato explícito, preservando o uso autorizado do laboratório. Nenhuma correção oportunista fora de fatia autorizada.

**E · Campanhas de propriedades e redução de contraexemplos.** Adotar fast-check após avaliação/instalação aprovada e registrar seed, caminho de replay e menor caso que mantém a falha. Famílias: mãos únicas, no/only turn e via-way, acessos proibidos, lados de via/canteiro, desconexão, colisão de coordenadas/IDs/chaves, caches entre configurações, cache frio/quente, construção sync/async, partições e capacidade, muitos pacotes por endereço, parâmetros/fórmulas conflitantes, início/fim externos/fixos/livres/retorno, zero/uma entrega e limites/cancelamento/rede inválida. Respeitar exceções de domínio existentes para endereço único sem divisão. Metamorfismos têm precondições: renomear IDs não muda custo físico; alterar cache não muda resultado; remover possibilidade de trajeto não cria caminho legal; mudar velocidade não reduz tempo de deslocamento de forma contraditória. Não exigir simetria ou triângulo em custos com contexto de manobras/endpoints. Gerar testemunha e relatório de cobertura por classe; ausência de teste nunca vira aprovado. Contraprovas congeladas de Valhalla podem rodar offline; teste live separado identifica mudanças de tile/configuração/versão.

**F · Qualidade e eficiência, integração ao uso cotidiano.** Medir qualidade separada de validade: custo operacional, fórmula experimental, limites inferior/superior, gap para ótimo somente quando comprovado, baseline humana e partição comparável. Comparações entre partições só usam a mesma régua operacional e limitações declaradas; scores/fórmulas diferentes não formam um ranking único. Para desempenho, medir fases, tamanho, memória, cache frio/quente, orçamento e qualidade alcançada; várias repetições pareadas com configuração fixa, mediana/p95 e dispersão, sem transformar tempo em operações. Fixar ambiente e reduzir interferência de outras sessões; limites pré-declarados para regressão material. Agregar resumo de achados na tela e permitir abrir o contraexemplo/log da própria execução. Uma campanha reproduzível de regressão pode integrar CI; agenda contínua ou serviço de monitoramento exige pedido específico, não será criado por inferência.

Dependências propostas: A → B/C; C → campanhas live de E/F; A e reproduções → D; D/E → avaliação final F. As correções localizadas podem ser antecipadas depois de aprovadas suas próprias fatias. Execução sequencial inicialmente; não delegar/agendar tarefas automaticamente. Sem sobreposição de arquivos concorrentes se houver paralelização autorizada posteriormente.

### Réguas científicas e critérios de conclusão da iniciativa

1. **Integridade:** multiconjuntos de pacotes preservados em importação, geração, agrupamento, sequência e exportação; IDs únicos; partição cobre cada entrega exatamente uma vez. Sequência exige conjunto exato de pernas e continuidade, incluindo extremos/retorno. Ausência de dados é distinta de zero.
2. **Legalidade/modelo:** caminhos respeitam grafo, direção, regras de conversão e acesso; demonstrar com oráculo adequado ao estado do motor. Custos incluem as parcelas contratadas com unidades explícitas, premissas efetivas e tolerâncias pré-declaradas. Estimativa não vira prova de rede.
3. **Qualidade:** casos pequenos com enumeração independente dão limite exato; casos maiores reportam bounds/gap quando disponíveis. Heurística subótima é qualidade medida, não automaticamente bug. Problema comprovado é violar contrato/limite, usar régua errada, perder dados ou declarar ótimo sem prova.
4. **Sensibilidade dos detectores:** contraexemplos desta sessão e mutações intencionais devem ser detectados; controles íntegros e comportamentos normais conhecidos não devem receber falsos defeitos. Teste que passa sem detectar mutação não comprova o detector.
5. **Reprodutibilidade:** replay offline recupera entradas, configurações e custos; live registra explicitamente fonte e versões. Resultados parciais não se confundem com completos. A tela e a IA consumem o mesmo cálculo e artefato canônico.
6. **Entrega observável:** criar romaneio por comando, executar todas as receitas compatíveis em motores escolhidos, obter eventos/artefatos automaticamente, listar contraexemplos com menor reprodução e classificar o que falta aferir, sem copiar manualmente logs para iniciar a investigação.

Precisão não é só número de testes. Relatório final deverá ter matriz de cobertura: classe/camada, oráculo, casos/replays, mutações detectadas, controles, versões e evidência pendente. Não certificar nenhum componente pela ausência de achados ou por repetir o mesmo cálculo em outro arquivo.

### Impacto, riscos e avaliação

Alcance: laboratório inteiro e utilitários de roteamento em `src` somente nas fatias que comprovem defeito do núcleo compartilhado. PWA, armazenamento persistente, formatos de importação e compatibilidade de históricos exigem testes de fronteira nas fatias que os toquem. Versão nova de artefato não deve apagar ou reinterpretar silenciosamente históricos; auditor classifica formato legado não aferível quando faltarem campos.

Reversibilidade: comandos e verificadores podem ser removidos sem migrar dados do usuário; correções e contratos devem ser commits separados autorizados. Snapshots, baselines e decisões permanecem rastreáveis. Nenhum push, publicação ou fechamento incluído no Portão 1.

Riscos: o avaliador compartilhar o mesmo erro com o teste; falsa conclusão por ótimo não comprovado; explosão combinatória; map matching alterar estado relevante; diferenças de tiles e arredondamento; pressupor equivalência UI/CLI; benchmarks contaminados por concorrência; logs grandes; defaults/fallbacks ocultos; cancelamento do cliente não interromper busca nativa. Mitigar com oráculos separados, limites explícitos, controles, hashes, eventos incrementais e campanhas diferenciadas. Realidade de campo, qualidade/incompletude do OSM e tempos efetivos de atendimento continuam exigindo calibração humana; código correto não prova mapa real correto.

Avaliação de planejamento: esforço G; incerteza alta, profundidade alta, acoplamento alto e validação discriminatória muito alta. Execução agregada: XG, divisão obrigatória; perfil avançado, effort alto, dominante validação discriminatória. Fatia A: G/alta, perfil geral de alta capacidade ou avançado, effort alto. Refinar os demais tamanhos por arquivo antes de iniciar cada onda; não assumir execução de XG numa única tarefa.

Portão 1 solicitado apenas depois de apresentar a campanha e este plano. Portão 2 permanece separado. Validação manual consultiva no protótipo: importar os cenários sintéticos, selecionar receita/motor/configuração iguais ao replay, conferir totais de pacote, extremo final e retorno; exportar/reimportar cinco pacotes; abrir restrição e destino no mapa; comparar UI e saída Node. A campanha já existente pode ser revisada agora; as funcionalidades propostas ainda não estão implementadas.


<!-- mentor:plano:fim -->

## Delimitação desta execução

Somente fatia A. Entrada de arquivos validada, oráculos limitados e independentes, auditoria de cobertura/pernas/custos e relatório com classificações. Falta de evidência resulta inconclusivo; falha/cancelamento declarado não é inferido como bug só pelo texto do erro. Matriz de entrega não prova custo de âncora agrupada arbitrária. Registros e saídas geradas seguem no plano.

## Desfecho e Validação Real

Execução da fatia A concluída tecnicamente; a tarefa permanece aberta. Nenhum fechamento, commit de implementação, integração ou push foi executado. Plano integral preservado acima, sem antecipar as demais fatias.

### Comportamento observado

Auditor e oráculos não importam busca/validador do produto: somente contratos de tipos. Checagens independentes de universo, partição agrupada, extremos, arcos, contagens, parcelas, matriz por par e exportação. Resultados separam violação de contrato, gap de qualidade, limite de medição, ambiente e evidência insuficiente. Enumeração limitada a oito entregas individuais; referência Dijkstra pequena com estado de conversão. São quatro novos fontes/testes, documentação/lock/runtime dev, padrão tsx e registros/evidências; nenhuma receita, regra de agrupamento ou validador do produto foi corrigido.

24 testes novos passaram com controles e falhas injetadas. A prova por mutação desativou temporariamente continuidade, identidade exportada, custo por perna e retorno: 4/4 mutantes detectados por falha de asserção. Restaurados bytes e SHA-256 dos fontes. Esta é sensibilidade direcionada, não score global de mutação.

Sete subprocessos do comando real `npm run lab:audit` deram o código esperado. O XLSX atual e o controle foram processados por `parseRawSpreadsheet` real: ambos produzem três pontos; atual conserva três dos cinco pacotes, controle conserva cinco. O auditor aceitou o controle e acusou perda pelo multiconjunto dos rastreios. O agrupamento rua+número permanece comportamento correto. Perna removida e timeBreakdown perdido também foram detectados. O arquivo original de 06:31 foi auditado sem registrar nome/CPF; ficou inconclusivo para custo/qualidade por ausência de matriz, preservando a distinção entre endereços/pacotes/paradas. Saída 0 não certifica todo o pipeline.

Evidências: `.mentor-saidas/routing-lab/TASK-RF-094/replay_2026-10-09T12-02-08-287Z/summary.json`, `.mentor-saidas/routing-lab/TASK-RF-094/mutations_2026-10-09T12-02-44.554Z/summary.json`, `.mentor-saidas/routing-lab/TASK-RF-094/README.md` e índice de hashes. O input real original foi apenas lido; sua cópia não foi versionada nesta fatia.

### Gates e ambiente

- tipos: APROVADO, comando declarado e log `docs-mentor/.evidencias/logs/TASK-RF-094-tipos-1791547166678.log`.
- lint: APROVADO, comando declarado e log `docs-mentor/.evidencias/logs/TASK-RF-094-lint-1791547360305.log`.
- testes: APROVADO, comando declarado e log `docs-mentor/.evidencias/logs/TASK-RF-094-testes-1791547469573.log`.
- build: APROVADO, comando declarado e log `docs-mentor/.evidencias/logs/TASK-RF-094-build-1791547407068.log`.

A suíte final passou em 167 arquivos e 1879 testes. TDD registrou vermelho antes dos módulos, por imports ausentes. A primeira execução de lint encontrou somente cinco diferenças Prettier preexistentes em `docs-mentor/melhorias-do-pacote.test.ts`, corrigidas sem alteração semântica e declaradas no plano. Capturas brutas `.ts` da investigação anterior foram renomeadas `.ts.txt`, preservando cada hash original; documentação de reprodução e índice atualizados. Isso evita aplicar lint de módulos mantidos aos arquivos históricos sem ignorar regras. Insumos mudaram durante a primeira suíte pela formatação incidental; cache foi desabilitado pelo Mentor e uma segunda suíte integral confirmou os insumos estáveis depois dos mutantes. Node emitiu avisos experimentais de localStorage, sem falhas da suíte. Instalação de dependências terminou sem vulnerabilidades; avisos sobre scripts bloqueados não impediram ferramentas/gates.

### Revisão e lista fechada de achados

Revisão leve da própria sessão, sem afirmar independência: coesão entre fronteira/relatório e cálculos de referência; reuso de tipos/framework/importador nas contraprovas; sem segunda busca/evaluator de produção no oráculo; casos de vazio, extremos, limites, dados inválidos e provas discriminatórias. ESLint não analisa JSON de evidência; parse/replay e hashes cobrem estes arquivos. RNF-21 continua pendente no projeto: módulo central pino não existe e a ferramenta emite JSON simples no console. Padronização por fase/nível fica indicada na fatia C, sem adicionar dependência/arquitetura extra agora.

Segurança: nenhuma dependência nova vulnerável constatada na instalação; limite de 64 MiB por arquivo, sem rede no auditor. O risco de CORS amplo/ausência de limite de matriz no servidor OR-Tools já consta no plano pai, sem correção nesta fatia. Dados pessoais: cenários e XLSX de contraprova usam pacotes sintéticos; não foi constatado nome/CPF em artefatos novos; relatórios do arquivo original guardam IDs/contagens/hashes permitidos pela política local. Performance: enumeração limitada; não houve benchmark de eficiência nem impacto de usuário medido. Requisito ausente: observabilidade central RNF-21 pendente e equivalência/captura ainda incompletas, indicadas no plano pai. Gate sem cobertura: nenhum declarado aprovado sem execução/evidência; a revisão leve informa JSON não coberto por ESLint.

### Validação humana e continuidade

Sugestão consultiva ao mantenedor: no worktree, rodar o exemplo da README com inputs/normal.json e sua matriz; abrir findings.json/report.md; repetir com inputs/missing-leg.json (saída 1). No controle de XLSX, conferir três pontos e cinco pacotes preservados. Não houve teste manual humano nem mudança de UI nesta fatia.

Ainda faltam gerador compartilhado, execução/configuração equivalente com matrizes/logs ao vivo, correções B01–B08, campanhas de geração/redução e medição de eficiência. Essas entregas permanecem no plano pai; esta aprovação autorizou apenas A. A próxima onda requer seu próprio plano por arquivo antes de executar. Não garantir ausência de erros a partir destas evidências.

```json mentor:memoria
{
  "resultado": "Primeira fatia A implementada e validada: auditor offline, CLI e oraculos independentes. Tarefa aberta aguardando autorizacao por ato para finalizar/commitar/integrar.",
  "aprendizados": [
    "Tres pontos/cinco pacotes e controle normal; identidade de rastreios multiconjunto detecta perda apos o importador real.",
    "Erros por perna podem se compensar na soma; comparar custos de cada par.",
    "Valhalla /route e matriz arredondada sao fontes distintas; nao exigir soma cruzada.",
    "A prova por mutacao matou quatro mutantes direcionados e restaurou SHA dos fontes.",
    "O worktree gerenciado nasceu detached; branch codex/task-rf-094-lab-audit criada sem alterar main.",
    "Gates devem registrar logs reais; primeira execucao de testes com formatacao incidental em andamento teve cache desabilitado e foi confirmada novamente."
  ],
  "limites_conhecidos": [
    "Captura completa de matriz/proveniencia e logs live dependem da fatia C; gerador compartilhado depende de B.",
    "RNF-21 esta pendente, src/utils/logger.ts/pino ainda ausentes; stdout da ferramenta usa JSON simples. Padronizacao de observabilidade continua pendente.",
    "Enumeracao nao prova objetivo operacional global nem qualidade acima de oito entregas; agrupamento sem matriz de ancoras fica inconclusivo.",
    "Referencia Dijkstra apenas em fixtures pequenas; legalidade OSM, matching e calibracao precisam de outras provas.",
    "Defeitos B01-B08 diagnosticados no plano pai continuam sem correcao nesta primeira fatia.",
    "Sem validacao humana de UI/OSM/campo nesta fatia; testes offline nao provam ausencia universal de falhas."
  ]
}
```
