# F1 — Catálogo, compatibilidade e seleção por modo

Fatia aprovada e registrada como TASK-RF-075. Tipo RF; Standard; esforço humano P / IA G (seis arquivos com integração de seleção). Depende de F; G depende dela e B2. Ler `../09-caminhada-obrigatoria-e-adaptacao.md`.

## Resultado e alcance

O catálogo explica quais receitas completas executam no modo escolhido, se são nativas/adaptadas e por que outras estão indisponíveis. A lógica vem de C3; a UI não mantém uma tabela paralela de capacidades nem deduz suporte pela existência de walkingSeconds.

“Do catálogo” e “candidata ao app” descrevem maturidade, sem transformar agrupamento adaptado em nativo por renomeação. Explicar que candidatura requer todas as parcelas de tempo do perfil e validação consistente, conforme H2; ausência de qualquer parcela obrigatória mostra impedimento específico.

- `browser/components/RecipeCatalog.tsx` e teste: selos, impedimento com motivo acessível e seleção efetiva.
- `browser/LaboratoryPage.tsx` e teste: seleção lembrada por modo e snapshot da configuração escolhida; integra o card 3 entregue em F.
- `browser/recipeHelp.ts`: explicar composição nativa/adaptada e distinção entre experiência e candidata operacional.
- `browser/labels.ts`: termos portugueses e mensagens de indisponibilidade.

Seis arquivos; nenhum contrato de cálculo novo nem dependência. F mantém os editores e controles, esta fatia cuida de catálogo/seleção. UI integrada só fica liberada após F1/G; não publicar capacidades fictícias no intervalo.

## Comportamento e aceites propostos

1. Ativar agrupamento resolve a composição pelo núcleo, desabilita incompatíveis e mostra motivo no card/ajuda. Seleções manuais por modo são preservadas e restauradas ao retornar, sem marcar uma receita antes desmarcada pelo usuário.
2. Selo Compatível via adaptação ou Compatível nativamente só aparece para composição validada. Falta de dados indica indisponibilidade do cenário, distinguindo-a de falta de capacidade.
3. Alterar fórmula/perfil recalcula elegibilidade: retirar caminhada marca estudo experimental, mantendo métricas físicas e impedindo promoção operacional. Não exibir experimento como receita agrupada operacional habilitada.
4. Card 3 não reagrupa saída nativa nem transmite uma configuração mutável para todas as receitas. Configuração efetiva e overrides ficam explicáveis.
5. Teclado, foco, checkbox e botão de ajuda independentes; motivo permanece acessível quando checkbox está desabilitado. Não depender só de cor/hover.

Testar transição individual → agrupado → individual, mudança de fórmula, dados pedestres ausentes e variante nativa sem agrupamento duplicado. Testar seleção não vazando entre revisões da receita e nova execução bloqueada quando nenhuma compatível estiver selecionada.

Manual futuro: desktop e celular, teclado, dois modos, receita adaptada/nativa de teste e incompatível com motivo. Não confundir executor nativo de teste com algoritmo de produção disponível. Gates pelo Mentor antes de fechamento; nenhum teste desta fatia foi executado.

Proporcionalidade: essa divisão evita ultrapassar o alcance de F com catálogo, edição de fórmulas e agrupamento juntos. Reversão retira os selos/seleção novos sem mudar resultados persistidos; o runner continua validando o contrato C3 independentemente da tela.
