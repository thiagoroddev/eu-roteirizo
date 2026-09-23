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

1. Seleção canônica por stopId/memberId, não índice de entrega aplicado a lista de paradas. Grupo unitário e múltiplo usam o mesmo modelo.
2. Numerar âncoras de atendimento; origem/destino externos não contam como parada. Exibir membros/pacotes e circuitos fechados com acesso distinguível por estilo e legenda.
3. Geometria ausente não vira linha de rede comprovada. Mostrar estimativa com identificação; seleção não altera solução.
4. Lista e tabela mostram pontos, pacotes, paradas, condução, caminhada, atendimento, overhead e total. Não comparar scores de unidades diferentes como números equivalentes.
5. Dossiê usa exclusivamente snapshot/avaliação escolhidos. Reconciliar somas de pernas/parcelas e diferenciar ordem humana, derivação, trace observado e explicação reconstruída.
6. Exportação completa permanece opção local explícita. Exportação técnica remove endereços, rastreios, observações e coordenadas, inclusive em IDs/geometrias/extremos/trace e textos livres. Usar identificadores opacos remapeados e somente diagnósticos estruturados permitidos.
7. Pacote técnico preserva contagens, vínculos remapeados, parâmetros e métricas para análise; sem geometria não é pacote de reprodução viária. Informar essa limitação. Não chamar remoção apenas de nomes de anonimização completa nem prometer impossibilidade de reidentificação por métricas.
8. Exibir parcela da parada e acumulado ao inspecionar sequência/referência parcial, sem chamá-los de total do romaneio. Diagnósticos incluem métricas calculadas mesmo se desativadas no score. Novos termos registrados usam rótulo/unidade do catálogo no detalhamento e relatório, sem alteração obrigatória de toda tabela para cada métrica.

## Aceites

- `ComparisonTable.test.tsx > score próprio menor não vence tempo comum maior`.
- `exportReport.test.ts > distingue fórmula de busca da receita e avaliação comum sem renomear histórico`.

- `LaboratoryMap.test.tsx > seleciona parada e membro sem usar índice da sequência individual`.
- `LegInspector.test.tsx > distingue circuito de rede de acesso estimado`.
- `exportReport.test.ts > métricas reconciliam com parcelas e snapshot`.
- `exportReport.test.ts > exportação técnica remove localização e texto pessoal de todos os campos`: usar marcadores sintéticos inclusive dentro de IDs/trace.
- `RouteDetailsList.test.tsx > retorno fecha caminho sem acrescentar atendimento`.

Manual: expandir grupo de cinco do caso humano, conferir âncora/circuito e exportar. Alterar campos da tela e exportar novamente a rodada anterior; metadados devem permanecer iguais.

Risco de vazamento por campos indiretos: exportação técnica por lista de campos permitidos, não remoção superficial por nomes. Sem dependências novas. Proporcionalidade: inspeção e dossiê são necessários para estudar e corrigir os agrupamentos, sem editor manual do produto nesta fatia.
