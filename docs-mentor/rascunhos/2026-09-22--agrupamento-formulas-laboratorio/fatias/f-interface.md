# F — Editor de fórmulas e controles executáveis

Tipo RF; Standard; esforço humano M / IA G. Depende de A e E2b. CA01–02, CA09, CA15, CA20, CA29, CA32–34, CA36.

## Resultado

Configurar agrupamento, pressupostos e fórmula na bancada, salvar revisão e executar com os valores escolhidos. Todos os rótulos são portugueses; recursos futuros não aparecem como parâmetros aplicados.

Revisão do card 3: `../09-caminhada-obrigatoria-e-adaptacao.md`. Exibir Individual (com caminhada) e Agrupado (com circuitos a pé). Catálogo usa a compatibilidade efetiva de C3 e identifica nativa/adaptada; desabilita incompatíveis com motivo e preserva seleção por modo. Agrupamento global prepara a receita adaptada, sem reprocessar a nativa. Overrides locais aparecem explicitamente. Desligar/zerar caminhada em Personalizar Receita mantém cálculo físico, mas indica estudo experimental e retira candidatura operacional. Ajustar pesos comuns gera avaliação experimental separada se divergir da duração completa. Testar transição de modo, seleção restaurada e nenhum agrupamento duplo.

## Arquivos

- [novo] `browser/components/GroupingControls.tsx` e teste: modo e limites.
- `browser/components/FutureGroupingControls.tsx`: retirar integração obsoleta após substituição.
- `browser/components/FormulaEditorModal.tsx` e teste: painel comum de pesos da avaliação, unidades e erros, sem alterar termos das receitas.
- `browser/components/RecipeEditorModal.tsx` e [novo] teste: receita serializável, fórmula própria, termos ativos, pesos locais e pressupostos. Extrair editor de termos local/teste somente se necessário para manter responsabilidades claras.
- `browser/LaboratoryPage.tsx` e teste: rascunho, execução e snapshot.
- `browser/labels.ts`: mensagens e termos novos.

Catálogo, seleção por modo e ajuda de capacidades ficam em F1/TASK-RF-075, detalhada em `f1-catalogo-compatibilidade.md`, para não ultrapassar o teto desta unidade. F entrega configuração e integração com C3; F1 termina o comportamento de catálogo descrito acima e abaixo. G depende das duas, sem publicar interface incompleta.

## Sequência

1. Modo individual e agrupamento inicial são executáveis. Grupos humanos aparecem como referência de estudo; aplicá-los a um sequenciador é derivação explícita com cobertura conhecida, não gerador autônomo.
2. Expor raio espacial, distância máxima desde a parada pela rede, circuito na rede e caminhada total conforme D1, com ajuda que distingue cada medida. Limites opcionais aceitam ausência explícita, não zero mágico.
3. Permitir valores válidos fora de presets e mostrar unidade. Padrão é só preenchimento inicial; editar/salvar/reabrir não o restaura silenciosamente.
4. Editor de receita salva parâmetros e revisões, sem copiar funções. Compatibilidade vem do registry; explicar impedimentos antes de executar, preservando seleção do usuário.
5. Dentro de Personalizar Receita, editar fórmula própria pelo catálogo registrado, adicionar/remover termos opcionais, ativar/desativar preservando peso e alterar pesos locais. Manter rascunho inválido sem convertê-lo em zero e bloquear salvar se inválido. Template/receita original/outra variante não mudam ao editar, cancelar ou salvar uma variante. Métrica nova registrada aparece sem lista fechada no componente. Seguir `../08-receitas-formulas-e-avaliacao.md`.
6. Separar Ajustar pesos da avaliação/Reavaliar resultados de Personalizar Receita/Executar receitas. Reavaliar conserva solução e registra avaliação comum; executar usa fórmulas próprias dos snapshots das receitas. O painel global não oferece ativação de termos das receitas. Campos locais alterados mostram “alterações ainda não executadas”; comparação alterada mostra avaliação pendente.
7. Expor velocidades/tempos atualmente implementados no perfil. Sinais, chuva e velocidade por tipo de via ficam descritos como não modelados; nenhuma chave visual sem efeito.
8. Prévia informa paradas/pontos/pacotes e qualidade. Se exigir cálculo, usar preparação no Worker com revisão própria e cancelar resultado obsoleto; nunca executar agrupamento pesado no render. Pode reutilizar resultado de preparação da rodada atual se identificado.
9. Atualizar ajuda de A para variantes novas. Teclado, Escape, retorno de foco e botão independente do checkbox continuam obrigatórios.
10. Mostrar separadamente modelo produtor aplicado, termo incluído no score e restrição de viabilidade. Desativar overhead na fórmula não apaga tempo de parada dos diagnósticos nem desliga raio. Espera pelo cliente pertence ao atendimento; sinais pertencem à espera de trânsito. Termo indisponível explica qual dado/modelo falta.

## Aceites

Direção confirmada pelo mantenedor: novas receitas compatíveis começam em tempo modelado; Personalizar Receita consome catálogo de fórmulas registradas, não três botões fixos. No preset local de metros, distância veicular é obrigatória e caminhada opcional tem alternância preservando peso. A avaliação comum também começa em tempo modelado, mas seus pesos são independentes dos locais. Explicar fonte, disponibilidade, unidade e parâmetro versus multiplicador. Manter altura útil completa e uma única área de rolagem. Não restaurar defaults sobre configurações antigas. Novas fórmulas são registradas em código, sem execução de linguagem arbitrária de JSON.

- Testar padrão de tempo somente para novas configurações, descoberta de fórmula adicional no catálogo e bloqueio da desativação do termo obrigatório do preset de metros.

- `GroupingControls.test.tsx > preserva limites personalizados fora dos presets`.
- `RecipeEditorModal.test.tsx > adiciona termo traduzido na fórmula local e bloqueia peso inválido`.
- `RecipeEditorModal.test.tsx > salva configuração serializável sem perder pressupostos`.
- `LaboratoryPage.test.tsx > editar configuração não altera snapshot da rodada anterior`.
- `LaboratoryPage.test.tsx > distingue reavaliação de nova busca`.
- `RecipeEditorModal.test.tsx > desativa e reativa termo de A preservando peso e B intacta`.
- `RecipeEditorModal.test.tsx > apresenta nova métrica registrada sem lista local`.
- `FormulaEditorModal.test.tsx > ajustar pesos comuns não altera fórmula de receita alguma`.
- `RecipeEditorModal.test.tsx > cancelar e clonar não vazam alterações para original ou template`.

Manual: desktop/celular e teclado; editar limites, salvar/reabrir e conferir execução. Verificar estado sem malha/incompatível e descrição honesta das limitações.

Sem dependências novas; reutilizar Dialog e componentes disponíveis. Proporcionalidade: substituir painel futuro e ampliar os editores existentes cobre o fluxo pedido sem redesenhar a bancada. Reversão preserva resultados salvos e retira controles novos do fluxo.
