# A — Rótulos de fórmula e ajuda das receitas

Tipo RF; Standard; esforço humano P / IA G. Dependências: nenhuma. Origem: pedido de rótulos portugueses e botão `?`; CA01–02. Ler `../03-formulas-e-interface.md` e contratos comuns.

## Resultado e fronteira

Cada uma das sete receitas tem ajuda acessível e fiel ao comportamento atual. Todos os nove termos permitidos mostram rótulo e unidade em português. A ajuda de uma variante personalizada informa receita base e parâmetros. Não implementar agrupamento nem afirmar que algoritmos atuais usam a fórmula na busca.

## Arquivos

- `browser/labels.ts`: catálogo de rótulos de métrica/unidade, ações e textos acessíveis.
- [novo] `browser/recipeHelp.ts`: conteúdo estruturado por família/versão, com fallback informativo para receita desconhecida.
- `browser/components/RecipeCatalog.tsx`: estado de ajuda separado de edição/seleção.
- [novo] `browser/components/RecipeHelpDialog.tsx`: Dialog já disponível no projeto; título, descrição, fases, capacidades, parâmetros e limitações.
- `browser/components/FormulaEditorModal.tsx`: usar rótulos, mostrar erros existentes e desabilitar Aplicar quando inválido.
- [novos] testes correspondentes de RecipeCatalog, RecipeHelpDialog e FormulaEditorModal na pasta components.

## Sequência de implementação

1. Prender por teste o comportamento de abrir ajuda sem alterar seleção nem disparar execução.
2. Criar conteúdo das sete famílias conforme tabela do plano geral. Preferir metadados/capacidades do objeto real; não deduzir algoritmo pelo texto do nome.
3. Botão fora do label do checkbox, com nome acessível e foco visível. Ajuda disponível durante execução, embora edição esteja bloqueada.
4. Implementar Escape, captura/retorno do foco e rolagem para conteúdo longo usando a primitiva existente.
5. Traduzir rótulos também no label do peso e mensagens locais. Chave técnica permanece em detalhes. Não alterar IDs persistidos para traduzir.
6. Apresentar erros do validador atual sem criar regra dimensional nesta fatia; F0 é dona dessa evolução.

## Aceites e testes discriminantes

- `RecipeCatalog.test.tsx > abrir ajuda mantém seleção e edição intactas`: clicar em `?` de receita desmarcada não a seleciona.
- `RecipeHelpDialog.test.tsx > fecha por Escape e retorna foco ao botão`: inclui variante personalizada e texto longo.
- `FormulaEditorModal.test.tsx > traduz todos os termos e unidades sem trocar suas chaves`: percorrer os presets, incluindo termos abaixo da rolagem.
- `FormulaEditorModal.test.tsx > não aplica fórmula inválida`: peso negativo/não finito deve mostrar erro e não chamar onSave.

## Validação manual e encerramento

Abrir as sete ajudas em desktop e largura de celular, navegar pelo teclado e conferir que a descrição histórica não promete agrupamento ou objetivo arbitrário. Editar um peso inválido e recuperar a entrada. Registrar o observado; gates comuns e build:lab.

Risco: texto ficar desatualizado após D1/D2; essas fatias atualizam descritores e F integra ajuda efetiva. Reversão só de UI/textos, sem migração. Dependências novas: nenhuma. Proporcionalidade: componentes novos correspondem à ajuda reutilizada em todo catálogo; não redesenhar a página.
