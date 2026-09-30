# TASK-BG-031 · Exportar no JSON do roteiro os tempos de entrega ativos da preferência global

## Pedido

O mantenedor quer que o laboratório carregue automaticamente, do JSON exportado pelo app normal, os parâmetros usados no roteiro, e pediu que o JSON passe a trazer o que o app configura e ainda não vai no arquivo. "O laboratório não pode ser limitado pelo app": parâmetros só do laboratório continuam do laboratório.

## Diagnóstico baseado no código

- O app deixa o usuário configurar só dois parâmetros, na engrenagem global (RF-007.2): tempo base de entrega e tempo por pacote adicional (`src/services/deliverySettings.ts`, `DeliverySettings = Pick<RoutingConfig, "deliveryBaseSeconds" | "deliveryPerPackageSeconds">`). Velocidades de caminhada e de veículo e o raio automático são padrões do código (`DEFAULT_ROUTING_CONFIG`, `src/types/routing.ts`).
- A tela estima com `estimateConfig = { ...builderState.config, ...deliverySettings }` (`src/pages/MapPage.tsx:183`).
- A exportação grava `toPlannedRoute(builderState)` (`MapPage.tsx:1223`), cuja `config` é a do roteiro, **sem** a preferência global. Se o usuário mudou a engrenagem, o JSON leva os valores antigos ou os padrões.
- Os seis JSONs do corpus (`__utilidades-back-office__/romaneios/**`) trazem exatamente os padrões do código; pelo arquivo não é possível saber se a engrenagem estava diferente.
- Contraria o critério do RF-36: "Exportar gera JSON versionado com dados suficientes para reconstruir o roteiro".
- Registrado como achado classe 4 na TASK-BG-030.

## Plano

- `[MODIFY] src/services/routeExport.ts`: helper puro que devolve um novo `PlannedRoute` de exportação com `deliveryBaseSeconds` e `deliveryPerPackageSeconds` da preferência global sobrepostos à `config` (mesma regra da tela), sem mutar `builderState`, a rota armazenada ou os demais parâmetros. `createRouteExportPayload` e o schema v1 continuam iguais.
- `[MODIFY] src/types/routeExport.ts`: campo opcional `configSource?: "active-settings"` em `ExportedRouteMeta`, para o laboratório distinguir exportação nova (tempos ativos comprovados) de arquivo antigo (config do roteiro, possivelmente desatualizada).
- `[MODIFY] src/pages/MapPage.tsx`: `handleExportRoute` usa o helper com `deliverySettings`, inclui `deliverySettings` nas dependências do callback e grava o marcador no `meta`, mesmo quando `manifestMeta` está ausente.
- `[MODIFY] src/__tests__/services/routeExport.test.ts`: primeiro reproduzir em vermelho o descompasso entre configuração do roteiro e preferência global; depois provar sobreposição apenas dos dois tempos, imutabilidade da entrada, marcador preservado com e sem metadados do manifesto, payload antigo sem marcador válido em `parseAndValidateRouteJson` e round-trip de importação sem alterar roteiro.

Os três critérios verificáveis, riscos e proporcionalidade estão no JSON da tarefa. A validação de integração usa o parser compartilhado pelo laboratório; não exige novo componente nem geração de JSON pelo laboratório. O teste manual sugerido é alterar os dois tempos na engrenagem, exportar, conferir os dois números e o marcador, reimportar no app e abrir no laboratório para conferir que os valores carregados são os do arquivo novo. A estimativa mostrada no app após reimportar ainda respeita a preferência atual do aparelho.

### Alternativas e mérito

1. **Helper puro na fronteira de exportação (recomendado):** centraliza a sobreposição dos dois tempos e permite testar que a rota em memória não mudou. É uma correção local de quatro arquivos, sem dependência nem migração.
2. **Sobrepor inline no `handleExportRoute`:** resolveria o arquivo exportado com menos código imediato, mas espalharia a regra que a estimativa já usa e dificultaria testar imutabilidade e exportação sem `manifestMeta`.
3. **Persistir cada mudança da engrenagem na configuração de todos os roteiros:** poderia igualar exportação e estimativa, mas mudaria a semântica da preferência global e exigiria atualização de roteiros armazenados; é desproporcional a esta lacuna.

Nome do problema: divergência entre configuração efetiva e snapshot exportado. Não há biblioteca externa que substitua a sobreposição de dois campos de um contrato TypeScript existente. Foi pedido que o JSON contenha os parâmetros usados no app; os dois tempos globais são a lacuna comprovada, e quatro arquivos com um helper puro são proporcionais a ela.

## O que não entra

- Nenhuma mudança de schema (`schema`/`version` continuam v1), de banco ou de cálculo no app.
- Não se exporta resultado de estimativa do app: o laboratório reavalia o roteiro com o motor dele (decisão de 28/09 na TASK-BG-028).
- O mapeamento desses parâmetros para a bancada do laboratório pertence às filhas da TASK-BG-028.

## Desfecho e Validação Real

A exportação do app agora grava uma cópia do roteiro com os dois tempos ativos da engrenagem, sem alterar o roteiro persistido nem velocidades/raio. O callback da tela sempre inclui `meta.configSource: "active-settings"`, inclusive quando o romaneio não oferece metadados de arquivo. O parser v1 aceita tanto o formato novo quanto o antigo; o teste de reimportação preservou paradas e os tempos do arquivo. O laboratório já mapeia `route.config` para sua bancada pela TASK-BG-032/033; arquivos antigos permanecem sem comprovação da preferência global usada na data da exportação.

O teste novo falhou antes do código com `withActiveDeliverySettings is not a function`, registrado pelo gate vermelho em `docs-mentor/.evidencias/logs/TASK-BG-031-testes-1790711702845.log`. Após a implementação, tipos, lint, suíte e build ficaram verdes no CLI Mentor; a suíte final passou em 140 arquivos e 1.513 testes (`TASK-BG-031-testes-1790712415000.log`). Os três critérios têm execução direcionada registrada no JSON da tarefa. `mentor verificar` e `git diff --check` passaram. A falha intermediária de lint foi somente a formatação da importação no teste; corrigida e revalidada.

Validação manual do mantenedor: **aprovada para a exportação/importação de configurações**. O operador exportou um JSON no app normal, importou no laboratório e confirmou que as configurações foram carregadas corretamente; o CLI registrou essa observação no gate `validacao_manual`. O exemplo enviado tinha 120 s de base e 35 s adicionais, não os valores hipotéticos de 180/45 s do roteiro sugerido anteriormente. A diferença de tempo total permanece como achado separado, detalhado abaixo. Reimportar no app normal e mudar a engrenagem depois não foram confirmados manualmente nesta rodada; os testes de regressão cobrem a reimportação e a tela continua aplicando a preferência atual na estimativa.

Varredura obrigatória: a divergência anterior entre configuração efetiva e JSON era requisito contradito pelo código, registrado no diagnóstico desta tarefa e corrigido. Nenhum novo achado de segurança, dado pessoal, performance ou gate vazio foi identificado nesta alteração.

### Retorno do teste manual em 29/09/26 e achado fora do plano aprovado

O mantenedor confirmou que o laboratório importou corretamente a configuração do JSON novo. No arquivo da rodada, o marcador `configSource` está presente, com 66 pontos, 89 pacotes, 28 paradas, 5 âncoras marcadas `vehicleStopIsDefault: false`, caminhada de 5 km/h, veículo de 25 km/h, entrega base de 120 s e adicional de 35 s. Arquivos de romaneio que o operador moveu ou removeu na árvore local não pertencem a esta tarefa e devem ser preservados fora do commit.

A diferença de tempo total relatada não é apenas arredondamento: o app normal calcula 9.150 s de atendimento; o laboratório calcula 8.725 s. A perda de `deliveryUnitKey` na adaptação do JSON faz o laboratório contar somente uma unidade por endereço, enquanto quatro endereços comerciais do app somam cinco unidades adicionais. Isso reduz indevidamente o atendimento em 425 s (7 min 05 s). Em sentido contrário, a bancada soma 28 × 60 s = 1.680 s de manobra por parada, parcela que o app normal não modela. O saldo é +1.255 s (20 min 55 s) no laboratório, coerente com as capturas de ~3h39 e ~3h60. A formatação `3h 60min` no card é um defeito adicional de apresentação por arredondar minutos sem carregar para a hora. Distâncias e velocidades das capturas concordam após conversão de 1,389 m/s para 5 km/h.

Este achado de paridade do modelo de serviço e os pedidos novos de unidade, velocidade veicular padrão e classificação de âncora editada não integravam o plano inicial de quatro arquivos da BG-031. O mantenedor esclareceu que o app é a referência correta, pediu a correção no laboratório e autorizou finalização e commit em 29/09. O resultado manual anterior confirma a exportação e importação dos parâmetros, mas ainda não testa a correção posterior de unidades comerciais.

## Revisão do plano técnico aprovada em 29/09/26

Problema: o adaptador da importação descartava a chave de unidade de atendimento que o motor do laboratório já aceitava. Assim, cada endereço comercial recebia somente uma base de tempo, mesmo com complementos distintos. O conserto reutiliza a regra do app; não altera agrupamentos humanos, universo executável, nem o modelo `app_profile` do avaliador. O contraste de tempos que restar será explicado pelas premissas próprias da bancada, sobretudo os 60 s por parada do exemplo do usuário.

- `[MODIFY] src/utils/routing/estimates.ts`: exportar a função pura de chave de unidade, única regra do app para comercial por complemento e residencial/indefinido por endereço.
- `[MODIFY] __utilidades-back-office__/routing-lab/browser/scenarioImport.ts`: transportar `deliveryUnitKey` em cada pacote normalizado, tanto no JSON quanto no romaneio bruto; preservar pacote, endereço e tipo originais.
- `[MODIFY] __utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts`: cenário sintético com dois complementos comerciais e dois residenciais deve manter quatro pacotes, duas unidades comerciais, uma residencial e tempos de 240 s e 155 s com base 120 s e adicional 35 s.
- `[MODIFY] src/types/routing.ts`: mudar somente o padrão de velocidade veicular para 45 km/h; valor explícito salvo ou importado continua valendo, inclusive 25 km/h.
- `[MODIFY] src/types/routeExport.ts`: acrescentar `meta.hasEditedAnchors?: boolean` ao JSON v1; campo opcional preserva arquivos legados.
- `[MODIFY] src/services/routeExport.ts`: emitir `true` se alguma parada atual tem `vehicleStopIsDefault === false`, senão `false`, inclusive em exportações sem outros metadados. O campo descreve o estado atual das âncoras, não o histórico de todas as operações manuais.
- `[MODIFY] __utilidades-back-office__/routing-lab/core/referenceEvaluation.ts`: derivar a mesma classificação das paradas importadas, inclusive arquivos legados sem o booleano novo. Mantém a referência fora das receitas e do ranking.
- `[MODIFY] __utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx`: apresentar velocidade a pé em km/h sem trocar a unidade física interna em m/s, indicar âncoras ajustadas e carregar minutos arredondados para a hora quando necessário.
- `[MODIFY] __utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx`: testar 5 km/h, indicação de âncoras e `4h 0min` em vez de `3h 60min`.
- `[MODIFY] src/__tests__/services/routeExport.test.ts`: testar booleano nos dois estados, aceitação de JSON antigo e velocidade padrão com preservação explícita de 25 km/h.
- `[MODIFY] src/pages/MapPage.tsx`: conservar a sobreposição dos tempos ativos e o marcador de proveniência já implementados no plano inicial; nenhum novo ajuste nesse arquivo.

Critérios: paridade de unidades de serviço sem perda de pacotes; apresentação coerente das velocidades e durações; padrão veicular 45 km/h restrito a novas configurações; JSON explícito sobre âncoras ajustadas, com importação legada válida. Os critérios e testes ficam vinculados no JSON da tarefa. Riscos: arquivos históricos não provam preferências globais da data de exportação; `false` em `vehicleStopIsDefault` só registra âncora fora do padrão atual; tempo total do laboratório continua incluindo premissas que o app não usa. Não há dependência, migração, mudança de schema ou novo algoritmo.

Alternativas avaliadas: copiar o classificador comercial no laboratório criaria duas regras sujeitas a divergência; reavaliar o JSON como resultado congelado do app impediria medir a referência sob premissas comuns às receitas. Reusar a chave já calculável no app resolve o defeito comprovado na fronteira de importação com menor risco. O problema é paridade de modelo de domínio entre dois componentes próprios; nenhum pacote externo substitui esta pequena regra específica. O padrão de mercado relevante aqui é contrato de dados explícito entre produtor e avaliador, com testes de fronteira. O custo de oportunidade de nova biblioteca ou migração de todas as unidades internas de velocidade supera o ajuste local, estimado em menos de uma semana de trabalho. Os 11 arquivos do plano incluem quatro originais e testes; esse tamanho cobre as fronteiras envolvidas sem criar artefatos adicionais.

### Verificação da revisão

Os novos testes falharam antes da implementação nos quatro comportamentos esperados: booleano ausente, padrão ainda 25 km/h, comercial contado como uma unidade e apresentação ainda em m/s com `3h 60min`. Após a implementação, os três arquivos direcionados passaram em 48 testes. Os gates do Mentor passaram: tipos, lint, 140 arquivos/1.517 testes e build. O primeiro lint da revisão acusou apenas formatação Prettier; corrigido e novamente aprovado. Os quatro critérios acrescentados receberam evidências direcionadas com um teste executado cada. `mentor verificar` e `git diff --check` passaram.

Com o cenário sintético de regressão, dois pacotes comerciais em salas distintas geram 240 s e duas unidades, enquanto dois residenciais no mesmo endereço geram 155 s e uma unidade, com todos os quatro pacotes mantidos. O arquivo real usado pelo operador continha cinco unidades comerciais adicionais; com o transporte da chave, o laboratório deve recuperar os 425 s que faltavam no atendimento. Essa inferência deriva do código e dos testes; a tela com o romaneio real ainda não foi validada manualmente depois desta correção. Os 1.680 s de manobra (28 × 60 s) continuam premissa explícita do laboratório, por isso não se espera tempo total idêntico ao app quando esse parâmetro está ativo.

O roteiro manual recomendado no protótipo é: no app, iniciar novo roteiro e conferir 45 km/h na configuração; em um roteiro antigo salvo com 25 km/h, conferir que o valor persiste. Mover uma âncora de parada, exportar JSON e confirmar `meta.hasEditedAnchors: true` (ou `false` sem âncora ajustada); importar no laboratório e conferir a indicação na referência humana, caminhada em km/h e nenhuma duração com 60 minutos. No romaneio com pacotes comerciais em complementos diferentes, confrontar o tempo de entrega do app e da referência sob os mesmos tempos base/adicional; manter em mente o tempo extra de parada configurado na bancada. Esse ensaio posterior à correção é consultivo conforme o perfil de protótipo; a aprovação manual registrada antes desta revisão cobre a exportação/importação das configurações, não esta nova paridade comercial.

Varredura final: não surgiu achado de segurança, dado pessoal exposto, performance, requisito adicional contradito ou gate vazio. As alterações locais do operador em `__utilidades-back-office__/romaneios/` permanecem fora do escopo e do commit.
