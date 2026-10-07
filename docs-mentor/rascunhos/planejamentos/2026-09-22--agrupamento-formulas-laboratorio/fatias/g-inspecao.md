# G — Inspeção de grupos e dossiê reconciliado

Tipo RF; Standard; esforço humano M / IA G. Revisão aprovada: depende de F1/TASK-RF-075 (que depende de F) e B2. CA06–07, CA15–17, CA22.

## Resultado

Explicar visualmente onde o veículo para, quais entregas pertencem a cada parada e qual caminhada foi modelada. UI, JSON e Markdown descrevem a mesma solução e configuração.

Revisão `../09-caminhada-obrigatoria-e-adaptacao.md`: mostrar caminhada no individual e no agrupado, separando rede/acesso/total sem duplicação. Exibir composição nativa/adaptada, modo solicitado/efetivo e duração operacional completa separada de score experimental. Custo pedestre desconhecido não vira zero, nem card sem caminhada vira candidato operacional. Testar soma das parcelas por parada e identidade dos totais na UI, manifesto e dossiê.

## Arquivos

- `browser/components/LaboratoryMap.tsx` e teste: âncoras, membros e camadas.
- `browser/components/RouteDetailsList.tsx` e teste: paradas expansíveis e parcelas.
- `browser/components/LegInspector.tsx` e [novo] teste: veículo/circuito/acesso e qualidade.
- `browser/components/ComparisonTable.tsx` e teste: métricas agrupadas.
- `core/exportReport.ts` e teste: dossiê e exportação técnica.
- `README.md`: reprodução e interpretação das limitações.

## Sequência

Aplicar `../08-receitas-formulas-e-avaliacao.md`: exibir objetivo próprio da receita e avaliação comum em campos distintos. Ranking utiliza a régua comum e sua elegibilidade; custo do objetivo próprio é diagnóstico da busca, sem comparação numérica direta entre fórmulas distintas. Dossiê inclui ambos os snapshots e perfis efetivos.

1. **Seleção canônica e modelo multimodal unificado**: Seleção por stopId/memberId, não índice de entrega aplicado a lista de paradas. Grupo unitário e múltiplo usam o mesmo modelo.
2. **Visualização Espacial de Paradas e Membros no Mapa (`LaboratoryMap.tsx`)**:
   - Em receitas com agrupamento, exibir os marcadores com badges de contagem de pacotes/entregas e âncoras viárias no mesmo padrão visual do aplicativo principal (`eu-roteirizo`) ou com nível superior de detalhe analítico.
   - Traçado de circuitos pedestres e conexões entre a âncora e os membros individuais.
   - Permitir inspecionar e navegar entre as entregas individuais (membros) pertencentes a cada parada.
   - Foco automático: a navegação pelas setas `<` e `>` do navegador de passos (`StepNavigator`) deve acionar pan/auto-foco automático no mapa para centralizar a perna/parada ativa.
3. **Card de Resultados da Rodada e Tabela Comparativa (`ComparisonTable.tsx`)**:
   - **Categorização explícita de receitas**: Agrupar e destacar visualmente as receitas por categoria operacional (ex.: *Paradas / Multimodal*, *Individuais Ponto a Ponto*, *Linhas de Base / Referência Humana*).
   - **Ordenação por categoria**: Dentro de cada categoria, manter as receitas ordenadas do melhor para o pior segundo a métrica selecionada (pontuação da fórmula comum, distância veicular ou tempo total).
   - **Variáveis comparáveis completas**: Exibir explicitamente colunas/campos de distância de caminhada, tempo de caminhada, contagem de paradas veiculares vs entregas físicas, etc.
   - **Botão "Detalhes" por receita**: Adicionar botão/ação em cada linha da tabela para abrir modal/painel detalhado com todas as variáveis comparáveis, decomposição completa de custos, termos da fórmula e parâmetros de busca, sem sobrecarregar a largura da tabela principal.
4. **Alinhamento e Altura Congruente dos Cards (`RouteDetailsList.tsx` / `LaboratoryPage.tsx`)**:
   - Ajustar o container de "Sequência Completa de Paradas" para ter altura total congruente (`h-full` / mesma altura útil) ao card vizinho "Explicabilidade Algorítmica Passo a Passo", eliminando o espaço vazio interno e proporcionando rolagem vertical fluida.
5. **Dossiê reconciliado e exportação técnica (`core/exportReport.ts`)**:
   - Dossiê usa exclusivamente snapshot/avaliação escolhidos. Reconciliar somas de pernas/parcelas e diferenciar ordem humana, derivação, trace observado e explicação reconstruída.
   - Exportação completa permanece opção local explícita. Exportação técnica remove endereços, rastreios, observações e coordenadas, inclusive em IDs/geometrias/extremos/trace e textos livres. Usar identificadores opacos remapeados e somente diagnósticos estruturados permitidos.
   - Pacote técnico preserva contagens, vínculos remapeados, parâmetros e métricas para análise; sem geometria não é pacote de reprodução viária. Informar essa limitação. Não chamar remoção apenas de nomes de anonimização completa nem prometer impossibilidade de reidentificação por métricas.
6. **Diagnósticos completos**:
   - Exibir parcela da parada e acumulado ao inspecionar sequência/referência parcial, sem chamá-los de total do romaneio. Diagnósticos incluem métricas calculadas mesmo se desativadas no score. Novos termos registrados usam rótulo/unidade do catálogo no detalhamento e relatório, sem alteração obrigatória de toda tabela para cada métrica.

## Aceites

- `ComparisonTable.test.tsx > score próprio menor não vence tempo comum maior`.
- `ComparisonTable.test.tsx > categoriza receitas e ordena do melhor para o pior dentro de cada grupo`.
- `ComparisonTable.test.tsx > botão detalhes exibe decomposição analítica completa de variáveis`.
- `exportReport.test.ts > distingue fórmula de busca da receita e avaliação comum sem renomear histórico`.
- `LaboratoryMap.test.tsx > seleciona parada e membro sem usar índice da sequência individual`.
- `LaboratoryMap.test.tsx > exibe âncoras e membros agrupados com foco automático na navegação de passos`.
- `LegInspector.test.tsx > distingue circuito de rede de acesso estimado`.
- `RouteDetailsList.test.tsx > preenche altura útil congruente com explicabilidade sem espaço vazio`.
- `exportReport.test.ts > métricas reconciliam com parcelas e snapshot`.
- `exportReport.test.ts > exportação técnica remove localização e texto pessoal de todos os campos`: usar marcadores sintéticos inclusive dentro de IDs/trace.
- `RouteDetailsList.test.tsx > retorno fecha caminho sem acrescentar atendimento`.

Manual: expandir grupo de cinco do caso humano, conferir âncora/circuito e exportar. Alterar campos da tela e exportar novamente a rodada anterior; metadados devem permanecer iguais. Navegar passos pelas setas `<>` e conferir auto-foco no mapa e paradas agrupadas com badges de pacotes.

Risco de vazamento por campos indiretos: exportação técnica por lista de campos permitidos, não remoção superficial por nomes. Sem dependências novas. Proporcionalidade: inspeção e dossiê são necessários para estudar e corrigir os agrupamentos, sem editor manual do produto nesta fatia.
