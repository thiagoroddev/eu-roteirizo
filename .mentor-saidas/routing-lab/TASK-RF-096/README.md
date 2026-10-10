# TASK-RF-096 · Configuração compartilhada entre worker e CLI

C1 da iniciativa TASK-BG-075, autorizada pela continuidade após integração de PR #80. Implementação em branch codex/lab-execution, worktree reutilizada e limpa na base 2064e8d. Sem alteração de motores ou política de agrupamento.

## Evidência e controles

- red-boundary.txt: adaptadores originais, 11 asserções falharam e oito controles existentes passaram. A falha original inclui execução de variante não selecionada, revisão perdida, fallback de fórmula, IDs ignorados e flags/números inválidos.
- focused.txt: testes de configuração e dos dois adaptadores. Valores zero são controles válidos; null/NaN/infinito, campos desconhecidos e configurações conflitantes são recusados nos campos aferidos.
- mutations.py e sensitivity.json: três defeitos injetados individualmente e detectados por AssertionError. Não contar falha de import/setup como positivo. A fonte foi restaurada exatamente; script herda Node do PATH e requer execução isolada, sem gates concorrentes.
- verify.ts, parity.json e parity.txt: processo Node chama runLabCli e handler real do worker, com mesmos insumos; comparação de snapshot/revisão, seleção, extremos, métricas e sequência. Controle tem três endereços e cinco pacotes, uma variante selecionada na revisão 7. Não é smoke da UI em navegador.
- cli-boundary.json, unknown-*.txt, cli-control.txt e cli-summary.json: CLI real em subprocessos Node; motor/fórmula/receita desconhecidos têm saída 2. Controle válido recebe --recipes e --seed e conserva três pontos/cinco pacotes.
- source-digests.json: base Git, ambiente e SHA-256 das fontes aferidas. Não substituir a futura proveniência de execução completa por esse inventário.

## Limites

Transportar parâmetro e fórmula não comprova uso pelo algoritmo ou compatibilidade do solver. Cenário/grafo importados, provedores, enriquecimento Valhalla, preparação dos pares e sinais, fingerprint do grafo, matrizes/HTTP e eventos incrementais ainda precisam do contrato/captura C2 e das correções D. C1 não certifica ótimo, qualidade, OSM real ou ausência global de bugs. Extremidades e agrupamento mantêm sua validação operacional canônica. Captura de trilha tem default falso equivalente; captura explícita usa apenas instrumentação realmente disponível.

## Replay

Depois de npm ci, use Node 25 e `node node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.app.json .mentor-saidas/routing-lab/TASK-RF-096/verify.ts`. Para sensibilidade, `python3 .mentor-saidas/routing-lab/TASK-RF-096/mutations.py`, somente na worktree isolada sem outra execução concorrente. Testes focados: `npm test -- __utilidades-back-office__/routing-lab/core/executionConfiguration.test.ts __utilidades-back-office__/routing-lab/node/run.test.ts __utilidades-back-office__/routing-lab/browser/lab.worker.test.ts __utilidades-back-office__/routing-lab/browser/workerProtocol.test.ts`.

## Tentativas preservadas

first-focused.txt preserva uma referência indevida a config no parser, detectada pelo teste existente e corrigida. initial-type-errors.txt conserva a primeira tipagem dos validadores, corrigida. parity-setup-failure.txt preserva acesso errado à camada do envelope gerado, corrigido antes da comparação. first-full-suite.txt preserva duas falhas administrativas pela narrativa inicial ainda contendo marcador de preenchimento; os 1969 demais testes passaram nessa tentativa. A primeira suíte completa aprovada foi seguida de mudança na precedência do motor para preservar o estado real da UI. Os gates completos estão sendo repetidos sobre essa árvore final; esta tentativa não é apresentada como aprovação da árvore atual.


## Execução final da árvore C1

- Em `codex/lab-execution-final`, os quatro gates foram aprovados em 10/10/26: tipos, lint, testes e build. A suíte fechou com 171 arquivos e 1.982 testes aprovados. Os quatro logs completos foram copiados para `final-*.txt`; `source-digests.json` registra seus SHA-256 e os SHA-256 das sete fontes alteradas.
- O primeiro gate na cópia gravável usou Node 26 sem o pacote local `tsx` e sem permissão para subprocessos Python/Node; a tentativa falhou por ambiente. `environment-root-npm-test-failed.txt` preserva o resultado. Repetimos com Node 25.9, `tsx` já instalado e execução liberada para subprocessos; os quatro gates passaram.
- `sensitivity.json` foi atualizado após a execução final das três mutações; todas foram detectadas por falha de asserção e a fonte foi restaurada byte a byte. A tentativa anterior no worktree somente leitura, antes de qualquer mutação, está registrada em `mutation-readonly-attempt.txt`.

- A revisão leve encontrou uma lacuna real: chaves extras na raiz podiam ser ignoradas. Foi corrigida antes desta execução final; o resolver agora valida o próprio objeto, o CLI rejeita opção desconhecida e o worker rejeita campo extra no payload. Testes cobrem erro de nome de seed em cada fronteira. O primeiro typecheck dessa correção falhou por narrowing do tipo `never`; `review-fix-first-types-failure.txt` preserva a tentativa e o ajuste subsequente passou nos quatro gates.

- O replay final de CLI/worker terminou com `checksPassed=true`. A tentativa sem escalonamento foi bloqueada pelo pipe IPC local do TSX antes de executar o script e está preservada em `verify-sandbox-failure.txt`; a execução liberada foi local e usou somente o cenário sintético.
