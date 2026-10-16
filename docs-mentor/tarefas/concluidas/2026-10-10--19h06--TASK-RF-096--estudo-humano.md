# TASK-RF-096 · Configuração compartilhada de execução

## Decisões tomadas
Continuidade C autorizada por “mergeado. prossiga” após PR #80. C foi dividida: C1 resolve seleção/configuração entre worker e CLI; C2 prepara provedores e captura eventos/matriz/HTTP. Resolver puro reutiliza LabRegistry e cloneRecipe. Sem novas dependências, sem mudança na política de agrupamento ou motor.

## Testes de descoberta
Na base, 11 asserções falharam e oito controles existentes passaram: ID desconhecido ignorado, fórmula desconhecida trocada por default, números inválidos aceitos, variante não selecionada executada e revisão perdida. Três mutações separadas reproduziram seleção ignorada, revisão perdida e fallback de fórmula; todas detectadas por AssertionError. Fonte restaurada exatamente.

## Aprendizados e limites
Resolver configuração não certifica cada parâmetro/fórmula no algoritmo. C2/D ainda devem instrumentar preparação, compatibilidade, HTTP, matriz e fingerprint. Replay Node usa os adaptadores reais, sem DOM; não é validação física ou OSM live. Agrupamento de cinco pacotes em três pontos permanece normal.

## Validação sugerida
Na bancada, selecionar uma variante e conferir revisão/fórmula; na CLI, passar IDs válidos com --recipes e seed. Um ID errado deve produzir erro, sem rodada parcial. Não houve smoke em aparelho.

## Desfecho e Validação Real
Replay Node confirmou equivalência de snapshot, extremos, sequência e métricas e conservou 3 pontos/5 pacotes. Testes focados passaram e os três controles de sensibilidade detectaram defeitos injetados. Uma tentativa inicial da suíte completa passou 1969 testes e falhou em duas asserções administrativas porque a narrativa ainda continha marcador de preenchimento; o registro foi corrigido. Depois, a inspeção do fluxo da bancada mostrou que o seletor de motor e as premissas persistidas são estados separados: o teste de costing Valhalla agora preserva a premissa anterior “local” e confirma que a seleção explícita Valhalla prevalece. Na árvore final, os quatro gates passaram (tipos, lint, testes e build); a suíte fechou com 171 arquivos e 1.982 testes aprovados. Uma tentativa intermediária no checkout gravável falhou por Node 26 sem `tsx` local e subprocessos bloqueados; preservamos o log e repetimos com Node 25.9 e subprocessos liberados, quando todos os gates passaram. As três mutações finais foram detectadas por asserções e a fonte foi restaurada byte a byte. A revisão leve encontrou e corrigiu uma lacuna adicional: chaves desconhecidas na raiz podiam ser ignoradas e remover o seed efetivo; o resolver, o CLI e o protocolo do worker agora rejeitam nomes extras, com contraprovas por fronteira. O primeiro typecheck desse ajuste mostrou narrowing `never`, corrigido antes dos gates finais. A primeira edição do parser tinha referência indevida a config e o replay acessou a camada errada do envelope; ambas foram corrigidas com os registros preservados. C2 continua necessária para instrumentar provedores, matriz, HTTP e eventos incrementais.
