# E2b — Orçamento, progresso e cancelamento real

Tipo RF; Strict; esforço humano M / IA G. Depende de E2a. CA10, CA19, CA21.

## Resultado

Interromper uma rodada durante preparação ou busca, preservar tentativas completas já recebidas e permitir nova execução. O clique em Cancelar não pode depender do término de um laço síncrono no Worker.

## Arquivos

- `core/budget.ts` e teste: contagem por fase e pontos de cooperação.
- `core/runner.ts` e teste: checkpoints completos e estado terminal.
- `providers/matrix.ts` e teste: preparação em blocos.
- `grouping/preRouting.ts` e teste: preparação em blocos.
- `browser/lab.worker.ts` e teste: cooperação e mensagens terminais.
- `browser/hooks/useLabRunner.ts` e teste: encerramento forçado e preservação dos resultados.

## Sequência

1. Reproduzir CPU ocupada num Worker real. Chamar o handler diretamente com AbortSignal previamente cancelado não prova que a mensagem de cancelamento será processada durante cálculo.
2. Contabilizar projeção/circuitos, agrupamento, matriz, busca e avaliação. Definir operação lógica por versão; os mesmos dados e orçamento por operações devem dar comportamento determinístico.
3. Em preparação, executar blocos com cessão real ao event loop, permitindo macrotarefas. Somente await Promise.resolve() não garante processamento de mensagens.
4. Dentro de cada bloco, verificar orçamento/tempo. D1/D2 e provedor de C2 já devem aceitar contador/sinal nos loops; não inserir novo limite operacional para disfarçar limite computacional.
5. Para legado ou chamada síncrona longa que não coopere, o host encerra o Worker da rodada com terminate após prazo curto de cancelamento. Guardar snapshot inicial e tentativas completas no host para construir estado cancelado; a tentativa interrompida fica cancelada/incompleta, nunca “concluída”.
6. Prazo inicial proposto para fallback: 250 ms após solicitação, ajustável como parâmetro técnico; medir em navegador real. Não depender de SharedArrayBuffer, isolamento de origem ou bibliotecas adicionais.
7. Resultado completo emitido antes do cancelamento é preservado. Mensagem tardia de Worker anterior não altera nova rodada. Limpar timers/listeners e criar Worker novo.
8. Checkpoints não devem permitir sucesso parcial da rodada. Estado cancelado é independente de validade das tentativas já completas. Cache interrompido não ganha assinatura de preparação concluída.

## Aceites

- `useLabRunner.test.ts > encerra Worker sem resposta e preserva tentativas completas`.
- `useLabRunner.test.ts > mensagem tardia não substitui rodada nova`.
- `runner.test.ts > orçamento na preparação não cria vencedor parcial`.
- `matrix.test.ts > preparação interrompida não publica cache completo`.
- `preRouting.test.ts > bloco cancelado não publica partição incompleta como válida`.
- Em navegador real: iniciar carga suficiente, cancelar durante matriz e agrupamento/busca, medir latência e executar de novo. Teste automatizado de Worker real se o harness existente permitir; caso contrário, registrar este teste de integração manual, sem equiparar mock a evidência real.

Refinamento do plano inicial: cancelamento cooperativo continua preferido na preparação, com término do Worker como garantia para trechos síncronos. Isso evita exigir reescrita simultânea de todos os algoritmos históricos.

Risco: perder estado ainda não emitido; a garantia cobre somente tentativas completas recebidas, com último checkpoint identificado. Sem dependências novas. Proporcionalidade: a preparação mais cara do agrupamento exige cancelamento utilizável, não apenas botão funcional em teste síncrono.
