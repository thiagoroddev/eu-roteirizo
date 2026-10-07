# J1 · Limite de entregas no lugar dos cenários sintéticos — TASK-BG-034

Fora do épico TASK-RF-059, por decisão do mantenedor em 30/09/26: é ferramenta do laboratório, não resposta à pergunta do épico. Pode ser feita antes do fechamento dele. Registro de planejamento; não autoriza execução. Plano técnico e Portão 1 próprios quando priorizada.

## Problema observado

O card 1 ("Cenários Sintéticos Rápidos") gera 5, 15 ou 30 pontos em torno de uma coordenada fixa em Copacabana/Lagoa, com deslocamentos senoidais de até cerca de 3 km (`__utilidades-back-office__/routing-lab/browser/syntheticScenarios.ts`). O gerador não conhece ruas nem litoral, e parte dos pontos cai no mar. O cenário médio sintético também é o estado inicial da página (`browser/LaboratoryPage.tsx:59` e `:254`).

Defeitos vizinhos, na mesma tela:

- O seletor procura `scenario-synthetic-tiny|medium|large` (`browser/components/ScenarioEditor.tsx`), mas o gerador cria `synthetic_<n>pts_<timestamp>`: o preset nunca aparece selecionado.
- A opção do romaneio importado repete a contagem: "Roteiro: Minha rota (66 entregas) (66 entregas)".
- `browser/components/ComparisonScopeControls.tsx:81-82` exibe "29 entregas" e "43 entregas" fixos no texto, errados para qualquer outro romaneio.

## Decisão do mantenedor

- O card deixa de inventar pontos e passa a limitar a quantidade de entregas do JSON ou romaneio bruto carregado: com 90 entregas, escolher 15 e calcular só 15.
- Escolha livre de qualquer quantidade entre 1 e o total do romaneio, com atalhos 5, 10, 15 e 30. Campo numérico, não select.
- As N entregas são as primeiras **na ordem em que vierem** do arquivo carregado: ordem do JSON ou do bruto.

## Reuso obrigatório

A fatia H1 (TASK-RF-062) criou `core/comparisonScope.ts`, que deriva recorte por conjunto de IDs sem mutar o universo nem a referência, com validação de subconjunto e de extremos. O limite de entregas deve produzir um escopo por esse contrato, não um cenário novo montado à mão.

## Pontos a decidir no Portão 1

- Estado inicial da página sem romaneio carregado: tela vazia pedindo importação ou última sessão salva. O sintético sai da interface; `node/corpusAdapter.ts > createSyntheticScenario` continua para CLI e testes, se ainda tiver consumidor.
- JSON com referência humana: se o corte das N primeiras separar membros de uma parada humana, a referência deixa de ser comparável no recorte. A H1 manda estudar o conjunto completo de membros das paradas selecionadas. Opções: arredondar o corte para parada inteira, ou marcar a referência como fora do recorte.
- Extremo fixo em entrega que ficou fora do limite: a H1 exige decisão explícita, nunca troca silenciosa por "livre".

## Aceites a detalhar

- Limitar a N entrega exatamente as N primeiras da ordem do arquivo, sem mudar pacotes, IDs nem o universo salvo.
- Mudar N e voltar ao total restaura o cenário original.
- Nenhum ponto é gerado fora do romaneio carregado.
- Textos da tela usam as contagens reais; preset e rótulo sem duplicação.

Validação sugerida ao mantenedor: carregar o romaneio de 29/09, limitar a 5, 10 e 15, executar duas receitas e conferir no mapa que só aparecem as primeiras entregas da planilha.
