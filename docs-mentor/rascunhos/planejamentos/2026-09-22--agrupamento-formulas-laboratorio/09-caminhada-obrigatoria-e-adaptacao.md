# Caminhada obrigatória, adaptação e comparação entre modalidades

Revisão aprovada explicitamente pelo mantenedor após A, com prioridade de menor tempo total e evolução de algoritmos adaptados para receitas próprias validadas. Planejamento para execução nas fatias; não descreve código entregue. C3 foi registrada como TASK-RF-074 e F1 como TASK-RF-075. Não iniciar dependentes antes de seus contratos integrados. A aprovação não autoriza commit, fechamento ou publicação antecipados.

## Decisão aprovada: tempo e promoção ao produto

O critério principal é terminar a operação no menor tempo modelado, respeitando cobertura e restrições. Todas as parcelas temporais obrigatórias do perfil operacional devem ser calculadas: veículo, caminhada, atendimento (incluindo espera pelo cliente conforme modelo), preparação/retorno/partida em cada parada e demais esperas implementadas. Nenhuma receita omite uma dessas parcelas para se tornar candidata ao app. O requisito vale para a composição completa, inclusive algoritmos que precisam de camadas adicionais.

“Maior peso para tempo” significa priorizar duração total; não multiplicar segundos por um número arbitrário nem penalizar caminhada duas vezes. No total físico, cada segundo contribui uma vez (pesos 1). Distância e velocidade produzem os tempos; caminhar costuma levar mais tempo por causa da velocidade modelada. Fórmulas locais podem estudar penalidades, mas a promoção usa a duração comum completa, sem trocar economia de tempo por um score incompatível.

Fluxo aprovado: algoritmo-base → composição experimental com camadas de cálculo/busca → receita própria versionada no catálogo após bons resultados → candidata ao app após desempenho consistente em outros casos → integração ao produto em tarefa específica. Incorporar ao catálogo não exige copiar o cálculo para dentro do algoritmo: a receita pode continuar composta por módulos compartilhados. “Receita nativa do catálogo” não deve ser confundida com “algoritmo que agrupa nativamente”; guardar separadamente maturidade/origem e capacidade de agrupamento nativa/adaptada.

H2 deve exigir evidências reproduzíveis por modalidade em corpus separado do caso que inspirou a receita, comparação com baselines sob o mesmo perfil, regressões, cobertura e custos completos. Um único resultado favorável não basta; não criar automaticamente receita ou promover apenas por trocar seu nome. Critérios/limiares do estudo devem ser definidos antes dos ensaios, sem inventar tolerâncias universais agora.

Sinais, chuva e velocidades por via permanecem extensões posteriores conforme o escopo já definido pelo mantenedor. Declarar o que ainda não é modelado, sem fingir medir zero ou tempo real exato. O perfil versionado enumera parcelas exigidas; ausência de uma delas bloqueia elegibilidade. Ao acrescentar modelo temporal obrigatório, reavaliar candidatos e seus resultados antes de nova promoção. Isso permite evoluir sem duplicar o cálculo em cada receita.

## Problema e evidência atual

O usuário quer duas opções automáticas no produto: individual e agrupada, ambas com distância e tempo de caminhada. O card 3 deve compor um agrupador com um algoritmo individual, fornecendo paradas representativas ao sequenciador e preservando o custo de atender seus membros a pé. Receitas nativas e adaptadas precisam ser comparadas como operações completas.

No código consultado, core/evaluate.ts já soma estimatedAccessMeters e calcula walkingSeconds, mas fixa a caminhada na rede das pernas em zero. core/capabilities.ts declara grouping: none; core/recipe.ts retorna sequência de entregas, não uma solução com circuitos pedestres. Logo, o laboratório atual não prova o suporte proposto. O acesso individual existente precisa de caracterização de ida/volta e fonte; não deve ser dobrado por suposição.

Nome do problema: composição de roteirização veicular e atendimento pedestre com contabilidade de custos comum. Reutilizar provedores, matriz, avaliador e registry locais. Não requer nova biblioteca nem substituição das heurísticas nesta revisão; eventual adoção de solver é investigação separada, não pré-requisito para esse contrato.

## Contrato de produto

- Individual: uma parada por ponto de atendimento, com veículo → acesso ao destinatário → retorno ao veículo. Pontos e unidades de atendimento continuam distintos; vários pacotes não exigem várias paradas.
- Agrupado: uma parada pode atender vários pontos por circuito âncora → membros → âncora. Grupos unitários são válidos quando nenhum agrupamento viável for encontrado.
- Todo resultado operacional calcula distância veicular, distância total a pé, tempo veicular, tempo a pé, atendimento, overhead por parada e duração total modelada. Caminhada é obrigatória no modelo físico e na comparação operacional; nunca desaparece por desativar um termo experimental.
- Não inferir modalidade apenas por stopCount: uma execução em modo agrupado pode terminar só com singletons. Guardar modo solicitado, modo efetivo e contagens, explicando a ausência de grupos múltiplos.
- Caminhada costuma aumentar ao agrupar, mas não impor essa desigualdade como regra: âncoras e circuitos podem reduzir retornos repetidos. Medir os dois modos; não garantir que agrupado vença nem que sempre caminhe mais.

## Entidades e fluxo do card 3

Algoritmo-base ordena nós; receita executável é a composição completa: preparação do atendimento + agrupador/adaptador ou gerador nativo + busca + avaliação física + validação. Compatibilidade pertence à composição efetiva, não ao nome do algoritmo nem à presença de um campo walkingSeconds.

1. Preservar universo imutável de pontos/pacotes. Montar paradas com IDs próprios, âncora veicular, membros, projeções e circuito pedestre, sem apagar coordenadas originais.
2. No individual, preparar paradas unitárias e seus acessos. No agrupado adaptado, D1 prepara grupos; o adaptador C3 expõe apenas IDs/âncoras das paradas ao sequenciador e conserva o vínculo com membros e custos internos.
3. Matriz veicular usa âncoras; rede pedestre usa os caminhos dos membros. Não usar centroide inacessível como estacionamento nem conectá-lo por reta como se fosse via comprovada.
4. Após ordenar/refinar, reconstruir a solução completa, validar cobertura e calcular todos os custos pelo mesmo serviço de C2. Conferir resultado independentemente dos totais informados pelo algoritmo.
5. Receita nativa entra pelo mesmo contrato de saída e avaliador. O card 3 seleciona execução nativa quando suportada; não agrupa novamente sua saída. Uma receita que aceita grupos fixos e outra que cria grupos têm capacidades distintas.
6. Configuração global do card 3 fornece modo e defaults. Cada execução recebe snapshot próprio com estratégia e parâmetros efetivos; alterações não mutam templates nem rodadas anteriores. Overrides locais ficam visíveis e só entram juntos no ranking se cumprirem o protocolo comum de limites.

## Caminhada considerada na busca

Recomendação para atender ao pedido sem falsear capacidades: receitas operacionais usam objetivo que inclui tempo de caminhada (ou conversão explícita desse tempo para a unidade do custo). A régua operacional comum é duração modelada completa, com pesos físicos 1, incluindo caminhada, veículo, atendimento e overhead; métricas futuras só entram com modelo e protocolo versionados.

O algoritmo-base pode continuar sendo simples. Com partição, âncoras e circuitos fixos, a caminhada interna é constante entre permutações: o adaptador pode retirá-la do delta apenas se sua invariância estiver comprovada, mantendo-a no custo completo. Isso não significa ignorá-la. A capacidade não pode declarar busca por tempo quando o núcleo compara metros e durações variam; usar D2 para consumir o objetivo ou manter a variante como estudo histórico.

Quando uma decisão muda grupo, membro, âncora, circuito, ordem interna ou modelo dependente de horário, recomputar o custo pedestre e suas restrições antes de aceitar a proposta. Não basta acrescentá-lo ao relatório final. Um agrupador guloso pode priorizar cobertura viável, mas deve consultar caminhada real/modelada para viabilidade e desempate e declarar sua heurística; isso não é promessa de ótimo do tempo total.

Para manter liberdade de estudo, fórmulas só por metros ou com caminhada desligada continuam salvas como experiências/referências, com estimativa física pedestre obrigatória se disponível. Não recebem o selo operacional nem concorrem à promoção das duas opções automáticas. Desativar caminhada ou zerar sua contribuição retira elegibilidade operacional; a UI explica a consequência. Não habilitar receitas históricas automaticamente por terem recebido um score posterior.

## Capacidade, disponibilidade e elegibilidade

| Estado | Condição | Apresentação |
|---|---|---|
| Individual completo | Atendimento unitário e caminhada tratados; objetivo compatível | Disponível no modo individual |
| Agrupado por adaptação | Contrato C3, agrupador e sequenciador compatíveis, custos completos | Compatível via card 3 |
| Agrupado nativo | Gera/consome grupos segundo contrato e contabiliza caminhada nas decisões que a alteram | Compatível nativamente |
| Histórico/experimental | Objetivo não cobre caminhada/tempo exigidos ou sem adaptação certificada | Estudo separado; não elegível à promoção |
| Incompatível/indisponível | Capacidade ausente, composição inválida ou dados necessários indisponíveis | Desabilitado com motivo |

Separar capacidade estática, disponibilidade no cenário e elegibilidade para o protocolo; não resumir tudo num booleano. A UI mostra compatível/incompatível com a configuração atual e selo nativa/adaptada. Preservar seleção por modo ao desabilitar. Validação única serve UI, runner, Worker e CLI; JSON não consegue burlar a regra.

## Contabilidade e comparação justas

Distância total a pé = percurso na rede + acessos fora dela, com ida/volta explícitas e sem dupla contagem. No singleton, a parcela na rede pode ser zero e o acesso ainda ser positivo. Zero total só é aceito quando justificado pelo modelo/dados; desconhecido não vira zero. Falha de caminho não autoriza criar atalho pedestre oculto. Estimativas identificadas podem ser estudadas no mesmo perfil de qualidade, sem disputar com dados tratados como comprovados.

Duração modelada = veículo + caminhada + atendimento + overhead + esperas modeladas, cada parcela uma vez. Velocidade a pé, base de entrega, adicional por pacote, raio e limites são configuráveis. Espera pelo cliente já dentro do atendimento não pode reaparecer como sinal ou espera adicional.

Comparar receitas completas sob mesmo universo, extremos, perfil físico, qualidade, limites e orçamento documentado. Comparar sequenciadores exige também a mesma partição; comparar receitas agrupadoras nativas/adaptadas permite partições diferentes sob restrições comuns. Não forçar a receita nativa a usar a partição da adaptada, pois isso eliminaria justamente a decisão estudada.

O ranking operacional por modalidade usa duração completa. Pesos experimentais comuns geram outra avaliação identificada, sem substituir a classificação para promoção; custo próprio da receita nunca substitui esse total. Referências humanas completas podem ser reavaliadas; parciais só concorrem em recorte explícito. Sem referência humana, o fluxo é idêntico.

## Fatias, responsabilidades e sequência proposta

| Fatia | Complemento |
|---|---|
| B1b/B2 | Preparar diagnóstico de métricas indisponíveis; não classificar ausência como zero nos relatórios |
| C1 / TASK-RF-061 | Mesma solução de paradas para singleton e grupo; preservar coordenadas, membros e modo |
| C2 / TASK-RF-063 | Único cálculo físico para individual/adaptado/nativo; acessos, rede e totais por parada; caracterizar semântica do app |
| F0 / TASK-RF-064 | Objetivo local, custo físico obrigatório e régua operacional distintos; regras de elegibilidade dos termos |
| C3 / TASK-RF-074 | Contrato de adaptação e compatibilidade efetiva, antes de D1/D2; plano em fatias/c3-adaptacao.md |
| D1 / TASK-RF-065 | Agrupador do card 3 preserva membros/circuitos e consulta caminhada em cada inclusão; usa C3 |
| D2a/D2b / TASK-RF-066/067 | Compor sequenciadores e refinadores; provar quando caminhada é constante e recalcular quando varia |
| E1/E2a / TASK-RF-068/069 | Persistir/executar composição, modalidade, qualidade e parcelas; reevaluar nativas pelo contrato comum |
| F / TASK-RF-071 | Card 3 configura a composição sem duplicar agrupamento; controles e termos locais; perfis experimentais identificados |
| F1 / TASK-RF-075 | Catálogo com capacidades efetivas e seleção por modo, ajuda e desabilitação explicada; depois de F, antes de G |
| G/H2 / TASK-RF-072/073 | Totais reconciliáveis, mesmo protocolo, vencedores individual/agrupado; experiências sem custos completos fora da promoção |

Ordem aprovada: C1 → C2 → F0 → C3 → D1 → D2a → D2b; depois E1/E2 conforme dependências existentes e F → F1 → G → H2. Dependências formais: TASK-RF-065 recebe TASK-RF-074; TASK-RF-072 recebe TASK-RF-075. Ambas as novas tarefas ficam na reserva, aguardando seus pré-requisitos.

## Testes discriminantes antes de liberar o fluxo

1. Individual: acesso de 8 m por sentido, rede zero, velocidade 1 m/s → 16 m e 16 s a pé. Confirmar fonte por sentido; não dobrar um valor legado já total.
2. Agrupado: circuito de rede 45 m e acessos totais 14 m → 59 m/59 s a 1 m/s; atendimento conserva todos os membros/pacotes, overhead conta uma parada.
3. Mesma solução emitida por adaptador e executor nativo de teste produz os mesmos custos/qualidade. A troca do algoritmo não troca o contabilizador. Fixture nativa não é receita de produção entregue.
4. Duas composições viáveis: A tem veículo 100 s + caminhada 120 s; B, 150 s + 20 s; demais parcelas iguais → B vence (170 < 220). Ignorar caminhada deve fazer o teste falhar.
5. Trocar membros/âncora invalida custo interno e cache; mera permutação com custos comprovadamente invariantes conserva caminhada sem sumir do total. Rejeitar atalho de distância se tempo varia.
6. Desligar/zerar caminhada no objetivo preserva métricas físicas e reclassifica a configuração como estudo; não a promove nem a habilita como agrupada operacional.
7. Importar bruto, humano completo, parcial e sem paradas; preservar cobertura e testar singleton desconectado/sem acesso. Ausência não produz vencedor nem zero inventado.
8. Salvar/reabrir e executar por Worker/CLI conserva composição e duas modalidades. Seleção por modo é restaurada e receita nativa não passa duas vezes pelo agrupador.
9. Comparação final mostra dois vencedores elegíveis, ou motivo de ausência, com caminhada em ambos; não obriga ganho agrupado nem aumento pedestre artificial.
10. Ausência de qualquer parcela temporal obrigatória do perfil, e não só caminhada, impede promoção. Atualizar o perfil invalida certificação anterior até reavaliação; receita própria mantém rastreabilidade dos módulos adaptados.

## Alternativas, impacto e limites

Só somar caminhada no relatório é insuficiente para decisões que alteram grupos/âncoras. Reescrever cada algoritmo para incorporar todo o domínio duplica cálculo e cria divergências. Recomenda-se composição/adaptação compartilhada com avaliador físico único e contrato nativo equivalente; o custo é explicitar capacidades e manter snapshots/caches mais completos.

Proporcionalidade: pediram caminhada obrigatória e comparação justa; proponho C3 para separar contrato/adaptação do agrupador D1 e F1 para separar catálogo/compatibilidade do editor F, cujo alcance passaria do teto de arquivos. As duas têm fronteiras verificáveis; os demais ajustes pertencem às fatias já previstas. Sem dependências novas ou mudanças no app de produção nesta revisão.

Impacto abrange domínio, avaliação, fórmulas, composição, execução, persistência, UI e relatórios. Reversibilidade: leitores e resultados legados são preservados, versões novas têm identidade própria e capacidades incompletas ficam inativas. Cache inclui geometria/membros/âncoras, perfil/qualidade, configuração dos modelos e objetivo quando aplicável; identidade da receita sozinha não basta.

Limites permanecem: qualidade pedestre/âncoras não prova vaga disponível, estimativas não são duração observada, heurística não garante ótimo. Sinais/chuva e edição manual continuam posteriores. Esta estrutura reduz mudanças futuras, mas não promete ausência absoluta de migrações. Direção aprovada; registrar ADR junto dos contratos C1/F0/C3, sem reabrir A.
