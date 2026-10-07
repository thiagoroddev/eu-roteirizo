# C · Receita assíncrona no laboratório

## Objetivo

Adicionar OR-Tools ao catálogo como uma receita de sequenciamento, preservando os demais algoritmos e reutilizando a matriz e o avaliador comum do laboratório.

## Escopo previsto

- Introduzir a integração assíncrona aprovada pela fatia A. Alterar o contrato síncrono de `Recipe.execute` somente depois de mapear todos os consumidores e definir timeout/cancelamento; evitar adaptação que bloqueie o navegador.
- Conectar recipe catalog, runner, Browser Worker e CLI à mesma semântica do adaptador; erro de serviço/runtime e indisponibilidade aparecem como falha explicável da tentativa.
- Passar a matriz dirigida e endpoints existentes, fórmula declarada e orçamento. A primeira implementação pode declarar capacidades restritas; deve recusar agrupamento/modalidade não suportada em vez de ignorar.
- Converter a resposta em sequência de IDs e deixar o runner reconstruir métricas, cobertura, tempos, distâncias e validade com a lógica atual.
- Registrar snapshot dos parâmetros e proveniência relevante da receita, inclusive versão de OR-Tools e estratégia de busca.

## Critérios de aceite futuros

- Selecionar OR-Tools não muda agrupamento, âncoras, caminhos Valhalla nem comportamento das receitas anteriores.
- Os mesmos inputs e parâmetros chegam ao adapter tanto pelo Worker quanto pelo CLI; ambos distinguem solução válida, sem solução, cancelada, excedida e serviço indisponível.
- Timeout/cancelamento encerra ou abandona trabalho de forma controlada e não deixa promessa/tentativa travada.
- Resultado é submetido às regras existentes de cobertura e validação física; solução inválida nunca vira vencedora.
- Estado de carregamento, erro e resultado tem orientação suficiente ao operador, se houver UI alterada.

## Arquivos e habilidades

Na tarefa individual, enumerar com precisão os usos do tipo em `core/recipe.ts`, `core/runner.ts`, dispatch do Worker, CLI e catálogo antes de fixar `plano.muda`. Carregar `contratos-de-api`, `test-design` e, se a UI mudar, `ui-design`. Carga G; complexidade alta, dimensão dominante `acoplamento`, perfil avançado, effort alto.
