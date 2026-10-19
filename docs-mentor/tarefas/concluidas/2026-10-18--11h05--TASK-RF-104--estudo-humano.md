# TASK-RF-104 · Comparar previsões do Laboratório com tempos observados

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-18--calibracao-de-tempos-referencia-no-laboratorio/fatias/c-comparacao-de-calibracao.md
<!-- mentor:plano:inicio sha256="f62793c13d1a95cfbe4d01be5ccd2373ab4218d65183e00d151c623f2d66921b" -->

# Fatia C — Comparar previsões com tempos observados

## Estado

A e B foram implementadas e validadas. Este plano individual está pronto para revisão no Portão 1; C ainda não começou. A tarefa será vinculada a RF-74 e depende tecnicamente de TASK-RF-103, que entregou o contrato de observações.

## Problema e resultado

O Lab persiste medições por caminho dirigido e exibe previsão por trecho, mas ainda não calcula a diferença entre elas. A tela deve comparar a perna inspecionada e resumir tentativas concluídas. O dossiê deve guardar os mesmos valores para repetição e auditoria. Os indicadores são descritivos; não provam precisão geral.

## Evidência após B

- `Scenario.observedTravelPaths` guarda fingerprint, origem/destino e amostras com duração, data, perfil e condições.
- `fingerprintObservedTravelPath`, `getObservedTravelSamples` e `isObservedTravelLegEligible` já implementam identidade e elegibilidade conservadoras.
- `RouteLeg.vehicleDurationSeconds` é a previsão; `LabRunAttempt.legs` guarda as pernas de cada tentativa.
- `LegInspector` já lista observações; `ComparisonTable` contém o ranking operacional, que deve ficar separado.
- `generateFullLabReport` prefere o cenário do manifesto. Em histórico, observações atuais podem ser posteriores ao snapshot; passá-las explicitamente para a seção de calibração preserva o resto do histórico.

## Contrato de comparação

1. Comparar somente pernas conectadas e comprovadas pela rede, com fingerprint geométrico dirigido e IDs de origem/destino iguais aos da observação. Caminho reverso, extremos iguais com geometria diferente, perna não comprovada e geometria inválida não casam.
2. Separar amostras por perfil e condições declaradas; remover só espaços externos. Campos ausentes e textos diferentes formam coortes diferentes. Igualdade de texto não prova igualdade física.
3. Para caminho/coorte, exibir quantidade, mínimo, mediana e máximo. Uma amostra permite comparação do trecho marcada n=1, mas não agregado.
4. Erro assinado = estimado - mediana observada; erro percentual = erro / mediana observada × 100. Mostrar também módulos; erro negativo indica previsão abaixo da medição.
5. Por tentativa/coorte, calcular MAE e MAPE com peso igual por geometria distinta, somente com ao menos duas geometrias correspondentes. Abaixo disso, explicar insuficiência e omitir agregado.
6. Exibir cobertura e fingerprints. Não ordenar indicadores de erro: tentativas podem cobrir geometrias diferentes, e a tabela operacional segue sendo o único ranking.
7. Mostrar datas/contexto e dizer que os metadados são anotações humanas; o registro não comprova GPS.
8. Não reexecutar solver nem alterar previsão, custo, fingerprint operacional, score, elegibilidade, ranking, rota, persistência ou snapshot histórico. Sem ajuste automático dos custos.

## Interface e relatório

- No `LegInspector`, mostrar previsão, mediana observada, diferença assinada/absoluta, percentual, n e faixa min–máx; preservar lista e cadastro das amostras.
- Sob a tabela operacional, adicionar cartão read-only de calibração por tentativa concluída de solver, com cobertura, MAE/MAPE quando sustentados, contexto e geometrias cobertas. Referência humana segue fora desse resumo.
- Estados do cartão: sem observações; observações sem geometria compatível; comparação individual sem amostra para agregado; dados suficientes. Cálculo síncrono, sem rede ou carregamento.
- Adicionar seção de calibração ao dossiê. Em relatório de histórico, passar as observações atuais em parâmetro explícito, identificá-las como atuais e não substituir o snapshot do manifesto.
- Não alterar conteúdo ou ordenação da tabela de ranking.

## Alternativas e mérito

As contas são pequenas e cabem em funções puras TypeScript. Avaliei:

| Alternativa | Licença/capacidade | Descarte |
|---|---|---|
| [d3-array](https://github.com/d3/d3-array) | ISC; mediana, quantis e agrupamento genérico. | Não conhece caminhos, contexto ou procedência; dependência nova por poucas funções. |
| [simple-statistics](https://github.com/simple-statistics/simple-statistics) | ISC; estatística descritiva, regressão e inferência. | Mais ampla que o necessário; matching e integração seguem específicos. |
| [mathjs](https://github.com/josdejong/mathjs) | Apache-2.0; matemática ampla para JS/Node. | Não resolve o domínio geográfico; excessiva para estas contas. |

Uma biblioteca pouparia menos de 0,1 semana; matching, coortes, cobertura, UI e histórico ainda exigiriam código próprio. Não adicionar dependências.

## Reuso, impacto e limites

Reutilizar tipos e regras em `core/types.ts`, `core/observedTravelTime.ts`, `core/manifest.ts`; formato de duração; `LegInspector`, `ComparisonTable`, `LaboratoryPage`, labels e `core/exportReport.ts`. Criar apenas o comparador puro e cartão read-only. Escopo só no routing-lab, sem motor físico, simulador, serviço, tela ou armazenamento novos.

Matching estrito pode deixar cobertura baixa quando receitas escolhem vias diferentes. Medianas/MAPE com poucas amostras são descritivos. Não inferir dinâmica física de moto nem generalizar de um piloto ou rodada. A evidência posterior decidirá se os custos atuais bastam ou se cabe estudo separado de simulador.

## Critérios verificáveis

- Matching exige fingerprint dirigido, extremos, conectividade e prova da rede; cobrir inversão e caminho diferente.
- Conferir n, min, mediana, max, coortes, erros com sinal e absolutos.
- Uma geometria dá comparação individual; duas distintas na mesma coorte habilitam MAE/MAPE.
- UI exibe cobertura em área separada; presença/ausência de observações não altera matriz, score ou ranking.
- Dossiê usa observações atuais explicitamente em histórico e preserva manifesto.
- Cobrir estados vazios e sem correspondência; testes sem rede externa conforme ADR-013.
- Validação manual: trecho persistido com conta conhecida, depois segunda geometria na coorte, cobertura e ranking inalterado.

## Decisões e competências

- ADR-012: 11 arquivos mantidos (seis fontes, cinco testes), tamanho G abaixo de XG; manter a fatia coesa porque cálculo, cartão e relatório compartilham o contrato.
- ADR-013: testes automatizados sem serviços externos.
- `.mentor/skills/ui-design`: estados, acessibilidade e reuso.
- `.mentor/skills/test-design`: fronteiras e testes discriminatórios.
- `docs-mentor/skills/solvers-de-roteirizacao`: separar previsão, referência e ranking.
- `avaliacao-algoritmos-de-rota` não se aplica: nenhuma busca/grafo/heurística será alterada.

## Portão 1

Este plano individual está pronto para revisão. A aprovação autoriza puxar/iniciar a tarefa pelo fluxo Mentor; não inicia código por si só.

<!-- mentor:plano:fim -->

## Desfecho e validação real

A Fatia C foi implementada no routing-lab. O inspetor compara a previsão do motor com a mediana das medições manuais para o mesmo caminho dirigido, com extremos iguais e prova de rede. O cartão abaixo do ranking resume cobertura e MAE/MAPE por tentativa concluída quando há pelo menos duas geometrias distintas na mesma coorte. O dossiê inclui a calibração e identifica observações atuais em relatórios históricos. A comparação não altera o solver, custos, score ou ranking.

Validação manual aprovada pelo usuário. Na interface do Lab conferida, há uma medição manual de 60 s para uma geometria e previsão de 28,64 s: diferença assinada de −31,36 s (−52,26%). O cartão mostra uma geometria e explica corretamente que ainda não há amostras suficientes para MAE/MAPE; perfil e condições aparecem como não informados. Os testes automatizados confirmam que adicionar observações não muda o ranking.

Gates finais: tipos, lint e build aprovados; suíte completa aprovada com 2.279 testes em 189 arquivos usando o ambiente Python existente do repositório com OR-Tools e pyosmium; revisão leve registrada sem achados; `mentor verificar` aprovado. A primeira execução da suíte falhou porque o Python padrão não tinha essas dependências; a segunda execução usou o ambiente instalado e passou.

Limite observado: caminhos alternativos entre os mesmos pontos não correspondem automaticamente, pois o pareamento exige a geometria dirigida exata. As métricas descrevem as medições registradas e não comprovam precisão física geral nem substituem um simulador.


```json mentor:memoria
{
  "resultado": "Comparação empírica de tempos por caminho/coorte, cobertura e métricas descritivas na UI e no dossiê, validada pelo usuário.",
  "aprendizados": [
    "A identidade dirigida do caminho evita comparar trajetos diferentes entre os mesmos pontos.",
    "A suíte requer o ambiente Python existente com OR-Tools e pyosmium.",
    "O plano revisado D tem registro próprio para preservar o hash histórico de A."
  ],
  "limites_conhecidos": [
    "Amostras manuais e poucas geometrias não demonstram precisão física geral.",
    "C não calcula aceleração/frenagem; esse escopo está autorizado para D."
  ]
}
```
