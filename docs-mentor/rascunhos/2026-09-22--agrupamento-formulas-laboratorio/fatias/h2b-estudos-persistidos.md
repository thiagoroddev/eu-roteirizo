# H2b · Estudos persistidos — TASK-RF-080

Fatia registrada na reserva após aprovação da divisão de H2. Origem RF-64, épico TASK-RF-059; depende do protocolo e das duas réguas de comparação da TASK-RF-073. Este registro conserva o escopo de estudos do plano original `h2-estudo.md`; não autoriza sua implementação. O plano técnico e o Portão 1 próprios serão preparados quando esta fatia for priorizada.

## Escopo preservado

Registrar observação, hipótese e resultado de teste como naturezas distintas. Vincular caso, evidência, versão de receita e avaliação; guardar pelos contratos de E1. Referências humanas permanecem visuais e independentes dos cálculos, conforme pedido mais recente e TASK-BG-028.

Receita inspirada no humano será tarefa própria quando houver hipótese concreta implementável. Exigir teste em cenário independente, sem IDs/decisões do exemplo, e comparação em outros casos. Não gerar código por anotações nem criar receita vazia apenas para preencher vínculo.

Dossiê explicita que “melhor da rodada” não é “melhor universal”. Seleção futura para produção exige corpus, critérios e validação; desenho manual/edição no app permanece fora desta entrega.

## Contrato entre fatias

Utilizar os papéis, modalidades, protocolo versionado, snapshots de avaliação, elegibilidade e vencedores da RF-073 como evidência do estudo. A anotação não modifica entradas, score, métricas ou vencedor. Preservar vínculo com runId e versão de receita, inclusive quando uma avaliação for posteriormente reavaliada sob outra fórmula.

Persistir pelo mecanismo E1, preservando pacotes e histórico existentes. Observação descreve fato; hipótese propõe explicação verificável; resultado registra teste, condições e evidência. Guardar/reabrir/exportar deve conservar essa distinção e as referências originais.

## Aceites a detalhar no planejamento próprio

- Salvar e reabrir observação, hipótese e resultado com caso, receita/versionamento e avaliação vinculados.
- Exportar/importar estudo sem perder natureza, evidência ou referências versionadas; dados antigos continuam legíveis.
- Anotar ou editar estudo não altera tentativa nem protocolo operacional.
- Histórico e dossiê distinguem evidência, hipótese e recomendação futura, sem promoção automática.

Mapear tipos, storage, pacote, editor, histórico e testes antes de executar. Reavaliar esforço e dividir novamente se ultrapassar o limite do Mentor. Nenhuma dependência externa decidida; MLflow/Aim são alternativas a reconsiderar caso o estudo local cresça. Manual futuro: salvar/reabrir, alterar avaliação e conferir vínculo original, exportar/importar e inspecionar referência parcial.

## Revisão de escopo aprovada em 30/09/26: raciocínio de cada decisão humana

Decisão do mantenedor: não haverá editor de roteirização no laboratório. O mantenedor roteiriza no app normal, exporta o JSON e, no laboratório, anota o raciocínio sobre a referência importada. Motivo: um editor no laboratório refaria paradas, grupos, raios, ordem e arrasto do app (esforço G a XG e duas telas para manter). O laboratório já importa o JSON, avalia a referência pelo mesmo motor das receitas e navega parada por parada (TASK-BG-032 e TASK-BG-033); anotar sobre isso é incremental.

Acréscimo ao escopo desta fatia:

- **Raciocínio por parada:** motivo escolhido de uma lista fechada e texto livre. Lista inicial a validar no plano: mesmo prédio, mesmo lado da calçada, evitar travessia, vaga para estacionar, mão da rua, acesso ou portaria, outro. A lista cresce depois dos primeiros usos, com versão.
- **Raciocínio por decisão de ordem:** por que esta é a próxima parada, com os mesmos motivos mais os de sequência (menor volta, evitar retorno, mão da rua, semáforo).
- **Formato para IAs:** JSON versionado com esquema declarado, ligado ao caso, à rodada e à parada ou decisão por ID da referência. A lista fechada é o que permite procurar padrões e propor algoritmos; o texto livre explica.
- **Momento da anotação:** logo depois de exportar do app, enquanto o raciocínio está fresco. Anotar dentro do app na hora de roteirizar seria mais fiel, mas mexe no produto; fica para reavaliar se a anotação no laboratório se mostrar insuficiente.

Continua valendo: anotar não altera tentativa, score, vencedor nem a referência; receita inspirada em raciocínio vira tarefa própria, testada em outros casos.
