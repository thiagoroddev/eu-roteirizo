# TASK-BG-079 · Validar conjunto completo de pernas na integridade e elegibilidade de rotas

## Evidência reproduzida

A injeção científica B07 usa quatro entregas em sequência, com três arcos esperados: D1→D2, D2→D3 e D3→D4. O artefato mutado remove D2→D3, mas conserva a sequência, as métricas, `validity: valid`, `validityErrors: []` e `eligibility.isEligible: true`. O auditor Node já implementa uma verificação independente `leg-sequence-mismatch`; o núcleo de integridade examina apenas as pernas existentes, e a elegibilidade não recompõe a cadeia a partir da sequência.

O caso trata de quatro IDs sintéticos de entrega. Não pressupõe um marcador por pacote: endereço, parada/marcador, pacote e perna são unidades distintas.

## Plano técnico aprovado · Portão 1

Objetivo: fechar B07 nas fronteiras que produzem validade e vencedor. A hipótese foi confirmada no código: `validateRouteIntegrity` não comparava a sequência de pares esperados com a lista recebida; `evaluateAttemptEligibility` aceitava os rótulos serializados e conferia evidência de cada perna presente, mas não comprovava que todos os arcos consecutivos estivessem lá.

O núcleo agora compara a lista ordenada de `(fromDeliveryId,toDeliveryId)` esperada com a lista fornecida, incluindo `null→primeira` para início externo e `última→null` para destino externo ou retorno. Quando `legs` não é passado, o validador continua atendendo chamadas que só pedem cobertura; quando a lista é passada explicitamente vazia, falha se há arcos esperados. A elegibilidade recompõe a invariável usando sequência, paradas, políticas efetivas de extremos e pernas gravadas. O `ComparisonContext` novo registra extremos efetivos. Tentativas históricas sem essa configuração não provam completude no ranking estrito e continuam legíveis sem reescrita. No perfil aproximado, quando extremos históricos são desconhecidos, apenas uma perna externa exata que toca a primeira ou a última entrega pode ser ignorada; a cadeia interna continua exigindo correspondência exata.

Arquivos previstos:

- `__utilidades-back-office__/routing-lab/core/validation.ts`: verificar pares completos e ordenados quando a evidência de pernas foi fornecida.
- `__utilidades-back-office__/routing-lab/core/validation.test.ts`: reprodução B07 e controles de ausência, excesso, ordem, extremos, lista vazia e rota sem arco obrigatório.
- `__utilidades-back-office__/routing-lab/core/manifest.ts` e `core/runner.ts`: registrar extremos efetivos no contexto comparável de cada tentativa.
- `__utilidades-back-office__/routing-lab/core/eligibility.ts`: recomputar completude da cadeia para ranking individual e grouped.
- `__utilidades-back-office__/routing-lab/core/eligibility.test.ts`: testar mutação, inelegibilidade, ausência de vencedor e controle grouped com pacotes múltiplos.
- `__utilidades-back-office__/routing-lab/core/runner.test.ts`: verificar a captura determinística dos extremos.
- Fixtures consumidores de elegibilidade e relatório foram normalizadas para conter cadeias de pernas coerentes; o histórico visual de referência usa extremos livres quando a rota veicular não inclui a origem humana exibida.

Não serão alterados ordenação das receitas, motores, matrizes, custos, geometrias ou regras de agrupamento. O auditor Node permanece independente como contraprova; nenhuma dependência nova será introduzida.

## Critérios de aceitação

1. Perna ausente, extra, duplicada ou reordenada invalida uma rota quando a lista de pernas foi fornecida; controles válidos de extremos e de rota sem arco obrigatório passam.
2. Remover uma perna intermediária mantendo rótulos e métricas originais deixa a tentativa inelegível e sem vencedor.
3. Tentativas novas registram extremos efetivos. Uma rota grouped íntegra com vários pacotes na mesma parada continua elegível sem exigir um marcador ou uma perna por pacote.
4. Tentativa histórica sem extremos explícitos não é certificada como completa no ranking estrito; seu registro histórico permanece intacto.

## Estratégia de teste e validação humana

TDD: primeiro criar testes de validação e elegibilidade que falhem com a implementação atual e registrar a saída vermelha; depois corrigir o código. A verificação focada prova os novos contratos, e a suíte `routing-lab`, typecheck, lint, suíte completa e build serão executados conforme os gates declarados.

Após a implementação, o roteiro humano é rodar no laboratório uma receita/motor já conhecido com pelo menos quatro endereços e conferir que cada perna da sequência aparece uma vez, a tentativa íntegra continua elegível e um endereço com vários pacotes permanece um ponto com todos os pacotes. A mutação deliberada é exercitada pelo teste automatizado, pois a UI não oferece edição deliberada de pernas.

A reprodução original está em `.mentor-saidas/routing-lab/TASK-BG-075/scientific_2026-10-09T07-22-15-103Z/missing-leg-injection.json`. O recorte é Standard compacto, esforço humano P/IA M, sem dependências novas. Portão 1 aprovado pelo mantenedor; implementação e revisão leve concluídas.

## Desfecho e Validação Real

### Resultado da implementação

A rota agora é verificada pelas arestas ordenadas implícitas na sequência, e a elegibilidade não confia em `validity` ou `eligibility` serializados. A tentativa B07 com quatro entregas e o arco intermediário removido fica inválida, inelegível e sem vencedor. Em modo grouped, a sequência usa uma entrega representante por parada, preservando o caso de cinco pacotes em três endereços como três pontos e dois arcos. O contexto de novas tentativas registra as políticas efetivas de extremos. Para históricos sem essa política, o perfil estrito não certifica completude; o aproximado admite apenas as bordas externas exatas desconhecidas, continuando a reprovar qualquer omissão interna.

Além dos casos originalmente previstos, a revisão encontrou e corrigiu a rejeição indevida de cadeias históricas completas com uma perna externa de início/fim. O teste de regressão confirma que essa tolerância não mascara arco interno faltante. As fixtures existentes de comparação, categorização, relatório e referência visual foram alinhadas à invariante nova; isso evita que mocks legados estruturalmente impossíveis causem falsos positivos.

### Evidência automatizada

- TDD B07: teste vermelho com a perna `D2→D3` removida mantendo os rótulos antigos; verde após a recomposição da cadeia.
- Testes focados de validação, elegibilidade, runner, categorização, exportação e tabela: 6 arquivos, 133 testes aprovados.
- `npm run typecheck`, `npm run lint`, `npm run build` e `git diff --check`: aprovados.
- A suíte completa passou: 173 arquivos e 2.061 testes aprovados, sem testes ignorados. Para isso, usei Python 3.14.4 e OR-Tools 9.15.6755 conforme `requirements-ortools.txt`, em ambiente virtual temporário `/tmp/bg079-ortools`; `pip check` confirmou dependências consistentes. O gate `testes` está aprovado com esse ambiente explícito.
- A revisão leve final foi registrada sem achados. Veredito: aprovado.

### Validação manual

O usuário confirmou que está tudo validado no Lab. A conferência da planilha usada anteriormente mostrou 83 linhas/pacotes normalizadas para 48 endereços canônicos, 48 pontos localizados e zero pendências; isso corresponde à regra de identidade rua+número e à cobertura 48/48 descrita no dossiê. A contagem de endereços da importação não é o sinal desta tarefa: a mudança cobre integridade da cadeia de pernas e elegibilidade. A confirmação do usuário libera o fechamento da tarefa.

```json mentor:memoria
{
  "resultado": "Validação de integridade agora detecta pernas de rota ausentes, extras, duplicadas ou fora de ordem antes de marcar uma tentativa válida ou elegível; o usuário confirmou a validação manual no Lab.",
  "aprendizados": [
    "A sequência de entregas define uma cadeia de arcos esperados; examinar somente as pernas presentes não prova que a rota está completa.",
    "Pacotes agrupados permanecem representados pela parada/endereço da rota, então pernas são contadas entre paradas, não por pacote.",
    "O total de 48 endereços importados neste romaneio é compatível com 83 linhas/pacotes após agrupamento por rua e número e não mede a integridade das pernas."
  ],
  "limites_conhecidos": [
    "Tentativas históricas sem configuração explícita de extremos não podem provar a completude das pernas externas no ranking estrito; o modo aproximado tolera apenas bordas externas exatas desconhecidas e continua exigindo toda a cadeia interna."
  ]
}
```
