# Fatias detalhadas para a IA executora

Atualização de execução: [registros formais já criados](registro.md), com requisito RF-64 e épico TASK-RF-059. A fatia A (TASK-RF-060) foi iniciada por autorização posterior do mantenedor. O status original abaixo registra o momento do planejamento; não recriar as tarefas.

Status: direção inicial aprovada pelo mantenedor, com ajustes posteriores orientados pelos testes no laboratório. Autorização desta sessão: detalhar e salvar rascunhos. Nenhum épico, tarefa, requisito ou ADR foi criado; nenhum código foi implementado.

## Comece aqui

Leitura obrigatória após o feedback de A: [receita com fórmula própria e avaliação comum](../08-receitas-formulas-e-avaliacao.md). Essa revisão define os donos das configurações e prevalece sobre os trechos antigos de fórmula global. Não implementar ativação de termos das receitas no painel comum de pesos.

Complemento aprovado: [caminhada obrigatória e adaptação](../09-caminhada-obrigatoria-e-adaptacao.md). C3/TASK-RF-074 e F1/TASK-RF-075 estão registradas; D1/G dependem das respectivas integrações. Menor duração completa é o critério principal; todas as parcelas temporais obrigatórias são exigidas para candidatura ao app. Não reabrir A nem criar as tarefas existentes novamente.

1. Ler `.mentor/nucleo.md` e contexto atual do repositório.
2. Ler [instruções de abertura do épico](abertura-epico.md) e [contratos compartilhados](contratos.md).
   Ler também [parcelas e extensibilidade](../07-parcelas-e-extensibilidade.md): compatibilidade com estatísticas do app, catálogo aberto a novas métricas e ativação explícita dos termos são requisitos da entrega inicial.
3. Consultar o [plano geral](../README.md), principalmente evidências, arquitetura e entradas completas/parciais.
4. Criar os registros formais pelo Mentor quando assumir a execução, sem inventar IDs.
5. Copiar o plano integral da fatia para sua narrativa; incorporar integralmente os contratos aplicáveis, sem truncar o detalhamento. Referências de mérito e validação geral continuam vinculadas.
6. Executar uma unidade verificável por vez; registrar o aprendizado e ajustar as seguintes quando os testes refutarem uma hipótese.

Esta pasta detalha e substitui **a decomposição e as dependências** do quadro inicial em `../04-execucao.md`. Não retira requisitos dos demais documentos. A divisão adicional resolve tamanho de tarefa, evolução de contrato e cancelamento; não acrescenta funcionalidades de tráfego, clima ou editor manual.

## Ordem de execução sugerida e pré-requisitos reais

Os códigos abaixo são identificadores editoriais, não IDs de tarefas.

| Código | Plano | Depende de | Razão técnica |
|---|---|---|---|
| A | [Rótulos e ajuda](a-rotulos-ajuda.md) | Nenhuma | Usa contratos atuais e explica suas limitações |
| B1a | [Proveniência de caminhos](b1a-proveniencia.md) | Nenhuma | Define qualidade propagada pela matriz |
| B1b | [Validade e elegibilidade](b1b-validade.md) | B1a | Avalia cobertura e origem dos custos |
| B2 | [Coerência dos relatórios](b2-relatorios.md) | B1b | Relatório consome validade e snapshot da tentativa |
| C1 | [Domínio e referência humana](c1-dominio-importacao.md) | B1b | Estende resultado e cobertura sem criar modelo concorrente |
| H1 | [Universo e recortes](h1-recortes.md) | C1 | Deriva cenários sem alterar a referência |
| C2 | [Caminhada e avaliação agrupada](c2-caminhada.md) | C1, B1a | Precisa de paradas, membros e proveniência |
| F0 | [Contrato de fórmulas](f0-formulas.md) | C2 | Usa semântica estável das métricas e pressupostos |
| C3 | [Adaptação e compatibilidade](c3-adaptacao.md) | C2, F0 | Contrato comum para receitas completas nativas e adaptadas |
| D1 | [Agrupamento inicial](d1-agrupador.md) | C3 | Valida circuitos e limites; usa adaptação e capacidades integradas |
| D2a | [Objetivo e construtores](d2a-construtores.md) | D1, F0 | Compõe agrupamento com custo da fórmula |
| D2b | [Refinadores e variantes](d2b-refinadores.md) | D2a | Reutiliza objetivo e solução inicial válida |
| E1 | [Persistência e pacote](e1-persistencia.md) | H1, D1, F0 | Serializa contratos completos e recortes |
| E2a | [Runner, Worker e CLI](e2a-execucao.md) | E1, D2b | Executa configurações serializadas sobre os mesmos provedores |
| E2b | [Orçamento e cancelamento](e2b-cancelamento.md) | E2a | Aplica interrupção ao fluxo já integrado |
| F | [Editor e agrupamento na UI](f-interface.md) | A, E2b | Controles passam a executar e persistir comportamento real |
| F1 | [Catálogo e compatibilidade](f1-catalogo-compatibilidade.md) | F | Seleção por modo, capacidades efetivas e motivos acessíveis |
| G | [Mapa e dossiê agrupados](g-inspecao.md) | F1, B2 | Apresenta solução agrupada e resultado imutável |
| H2 | [Estudo e vencedores por modalidade](h2-estudo.md) | G, H1 | Comparação completa com referência opcional |

A ordem da tabela é uma sequência viável; E1 pode anteceder D2b quando seus pré-requisitos estiverem entregues. Não iniciar tarefas dependentes só porque o tipo foi esboçado num documento. Cada pré-requisito precisa de contrato integrado e testes correspondentes.

Os testes discriminantes e os arquivos definitivos estão no plano de cada fatia. Os nomes de teste no documento geral de validação continuam rastreando o comportamento; quando a divisão criou módulo novo (por exemplo, stopConstructors), vincular o CA ao teste correspondente efetivo, sem duplicar testes apenas para conservar o nome antigo.

## Marcos verificáveis

- Após A/B2: bancada atual legível e relatórios coerentes, sem alegar agrupamento implementado.
- Após C2/F0/C3/D1: núcleo individual/agrupado com caminhada obrigatória verificável, adaptação e parâmetros editáveis.
- Após D2b/E2b: execução agrupada reproduzível e cancelável, pelo Worker e CLI.
- Após F/G/H2: entrega inicial completa, testável pelo usuário com bruto, JSON humano completo e parcial.

A entrega inicial inclui individual e agrupamento **antes** da rota. Agrupamento posterior/revisável, promoção para produção, desenho/edição manual e sinais/chuva/velocidades por via permanecem evolução futura. O contrato não deve impedir essas modalidades nem aparentar que já funcionam.

## Convenções de todos os planos

Caminhos de produção/teste são relativos a `__utilidades-back-office__/routing-lab/`, salvo prefixo explícito. “[novo]” designa arquivo proposto, que ainda não existe. Nome de teste proposto é intenção verificável, não evidência de execução.

Nenhuma fatia instala dependência. A IA deve conferir nomes/consumidores no checkout real antes de editar. Se o alcance exigir mais de 12 arquivos de produção e teste, dividir a unidade antes de executá-la; não usar globs para ocultar crescimento. Evidências reais continuam fora do Git.

Validação comum: gates declarados no contexto pelo CLI do Mentor, mais testes focados no comportamento e `build:lab` quando pertinente. Gates desta implementação ainda NÃO EXECUTADOS. Validação manual do usuário e Desfecho são necessários antes de fechamento, conforme o tipo de mudança. A aprovação inicial não autoriza commit, push ou fechamento por antecipação.
