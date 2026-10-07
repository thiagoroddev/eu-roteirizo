# B2 — Resultado imutável e reconciliação dos relatórios

Tipo BG; Standard; esforço humano M / IA G. Depende de B1b. CA15–16; parte de CA18.

## Resultado e fronteira

UI, itinerário e dossiê usam o mesmo snapshot executado. Tempo total soma todas as parcelas. Alterar formulário depois da execução não altera seu passado. A discrepância de distâncias dos dossiês reais deve ser reproduzida antes de atribuir causa.

## Arquivos

- `core/exportReport.ts` e teste: totais, estados, snapshot e identificação das pernas.
- `browser/LaboratoryPage.tsx` e teste: separar configuração em edição e resultado em foco.
- `browser/components/ComparisonTable.tsx` e [novo se ausente] teste.
- `browser/components/RouteDetailsList.tsx` e teste.
- `browser/components/StepNavigator.tsx` e teste.

## Implementação

1. Criar teste com métricas conhecidas: condução 100 s, caminhada 20 s, serviço 300 s, parada 60 s, espera explícita 0; total 480 s.
2. Fazer exportador receber os dados efetivos do manifesto/tentativa, não mesclar endpoints/fórmula atuais da página com resultados antigos.
3. Distinguir avaliações posteriores da execução original. Se legado não preservou insumo, declarar ausência, nunca preencher com o formulário atual.
4. Montar itinerário por relações de origem/destino/eventos, incluindo início externo e retorno. Soma deve cobrir todas as pernas uma vez; não consumir por índice com deslocamento implícito.
5. Reproduzir inconsitência de circuito aberto/fechado numa fixture e conferir o caso real local. Hipótese de mistura de estado não vira causa declarada sem teste.
6. Aplicar elegibilidade B1b e baseline de identidade explícita. Falha de baseline não escolhe arbitrariamente a primeira concluída.
7. Explicação reconstruída a partir da ordem final recebe rótulo distinto de decisões capturadas durante busca. Não atribuir candidatos imaginados ao algoritmo.

## Aceites

- `exportReport.test.ts > duração total inclui todas as parcelas`.
- `LaboratoryPage.test.tsx > edição de origem não reescreve rodada exportada`.
- `RouteDetailsList.test.tsx > soma cada perna uma vez com origem externa e retorno`.
- `ComparisonTable.test.tsx > baseline ausente não é substituída pela primeira tentativa`.
- `StepNavigator.test.tsx > distingue sequência explicada de decisão observada`.

Manual: executar rota aberta/circular, comparar tabela/itinerário/dossiê, editar origem e fórmula sem executar novamente e exportar o resultado antigo. Inspecionar a discrepância dos dossiês de novembro sem copiar seus dados para testes versionados.

Risco: dados históricos insuficientes; apresentar limitação em vez de recalcular como se observados. Sem migração em lote. Sem dependências novas. Proporcionalidade: correção cobre os consumidores divergentes do mesmo resultado; mapa agrupado continua em G.
