# Planejamento — Laboratório de roteirização

Status: proposta para execução posterior por outra IA. A autorização desta sessão cobre somente análise e escrita deste planejamento. Não houve implementação, execução de benchmark, promoção de algoritmo, criação/fechamento de tarefa, commit ou publicação.

## Objetivo e recorte

Criar uma aba **Laboratório**, junto de Início e Rotas no ambiente de laboratório do próprio projeto, para selecionar vários algoritmos e receitas, definir início/fim, criar fórmulas de custo, executar experiências reproduzíveis e investigar os percursos sobre a malha real. As experiências devem poder evoluir sem modificar o motor padrão nem os roteiros salvos do produto.

Primeira entrega: roteirização **individual**, uma parada por ponto de entrega normalizado; vários pacotes do mesmo ponto continuam pacotes desse ponto. Nenhuma fusão de pontos, agrupamento caminhável ou reposicionamento automático de paradas nessa entrega. Manter separadamente o pino do cliente, a projeção veicular e eventual acesso estimado: individual não significa que toda caminhada seja zero.

Preparar contratos e controles para agrupamento inicial, final, raio e limite de caminhada. Recursos ainda não implementados podem ser configurados e salvos como rascunho futuro, mas devem bloquear a execução da receita incompatível, nunca ser ignorados silenciosamente.

## Leitura para a IA executora

1. [Evidências e limites do SPIKE-003](01-evidencias-spike-003.md): o que já existe e o que não está certificado.
2. [Arquitetura, isolamento e impacto](02-arquitetura-e-isolamento.md): fronteiras do produto, laboratório, execução e armazenamento.
3. [Contratos, algoritmos e fórmulas](03-contratos-algoritmos-formulas.md): regras de comparação e extensão.
4. [Interface e fluxo de investigação](04-interface-e-fluxos.md): controles, componentes e estados.
5. [Fatias de execução e validação](05-execucao-e-validacao.md): arquivos previstos, dependências, critérios e entrega.

Os documentos são complementares. O relatório de origem é [o comparativo solicitado](../../analises/2026-09-19--relatorio-metodologia-comparativo-spike-003.md). Não o sobrescrever nem tratar suas recomendações como instruções de implementação automática.

## Resultado esperado

O mantenedor deve conseguir carregar um romaneio e um snapshot de malha, escolher a referência individual existente e duas variantes, fixar ou liberar início/fim, editar uma fórmula, executar, comparar, inspecionar uma manobra ruim e preservar esse caso para regressão. Uma nova versão deve coexistir com a anterior. O mesmo experimento deve rodar por comando, sem depender da tela.

Recomendações propostas, ainda sujeitas ao aceite do planejamento:

- Laboratório no mesmo repositório, em modo Vite explícito, com aba e código experimental ausentes do build público.
- Núcleo puro com registro de estratégias e receitas; UI e executor por comando consomem o mesmo núcleo.
- Motor histórico preservado como referência identificada; extrações e correções precisam de caracterização e novo ID/versão quando mudam comportamento.
- Primeira coleção: ordem importada, adaptador individual do SPIKE-003, vizinho mais próximo e inserção de menor custo, com refinadores compatíveis. Sem promessa de catálogo completo de metaheurísticas na primeira entrega.
- Fórmulas editáveis por termos e coeficientes, com unidade explícita. Algoritmos próprios mais complexos entram como módulos TypeScript; não como JavaScript arbitrário digitado na tela.
- Agrupamento e âncora móvel continuam extensões futuras. Não incorporar conclusões fortes do relatório como defaults do produto.

## Proporcionalidade

Pediram um planejamento de laboratório evolutivo, baseado no spike, para execução por outra IA. Propõe-se uma pasta de especificação dividida por evidência, arquitetura, contratos, UX e execução. É do tamanho do pedido porque resolve as decisões necessárias à implementação sem criar código, novo produto, backend de contas, catálogo excessivo ou refatoração do roteirizador padrão.

## Limites de autorização e entrega

Os números de fases deste documento não são IDs de tarefas. Antes da implementação, converter as fatias aprovadas em tarefas via CLI do Mentor e registrar a decisão arquitetural no processo vigente. Não retomar/fechar automaticamente a SPIKE-003, nem reaproveitar seus gates como validação do laboratório novo.

Esta pasta é um rascunho em diretório próprio na árvore de trabalho. Quando for versionada, usar o fluxo de planejamento/PR previsto pelo projeto; não fazer merge local na main. Autorizações de execução, finalização, commit e push seguem os portões aplicáveis.
