# Épico: Referência temporal medida para calibrar solvers no Laboratório

Status: planejamento aprovado para registro. Este plano não inicia implementação. Cada fatia terá planejamento individual e aprovação antes de execução.

## Problema e propósito

O Laboratório já estima tempos veiculares e permite ajustar suas premissas, mas seus valores padrão são estimativas. Além disso, a referência humana atual é recalculada pelo mesmo avaliador e pelas mesmas premissas da bancada. Ela compara a sequência humana de paradas, mas não é um tempo de percurso medido.

Sem uma observação temporal independente, não há como afirmar o quanto uma previsão do solver se aproxima de um percurso real nem calibrar seus custos com evidência. O objetivo deste épico é permitir construir trechos controlados no mapa, associar tempos medidos a esses percursos e comparar as medições com as estimativas do Laboratório.

Problema de engenharia: calibração e validação de um modelo de tempo de viagem contra observações empíricas. A iniciativa não promete que uma amostra ou um modelo de veículo prove precisão geral.

## Evidências do estado atual

- O motor A* por tempo soma distância sobre velocidade média por classe OSM, custo de conversões e penalidade média por semáforo. Os próprios comentários de providers/timeAwareAStar.ts declaram os padrões como estimativas de partida, não medições.
- A TASK-RF-101 tornou os TimeCosts do A* por tempo ajustáveis e rastreáveis por rodada.
- O criador interativo de romaneios já posiciona pontos no mapa, mas não exibe a distância do cursor ao último ponto criado.
- A inspeção de trecho já exibe distância viária, tempo estimado e, quando disponíveis, parcelas temporais.
- core/referenceEvaluation.ts reavalia a referência humana com o mesmo avaliador da bancada; portanto, essa referência não fornece ground truth temporal independente.
- RF-67 cobre comparação de tentativas com referência visual/humana; RF-69 cobre romaneios fictícios; RF-70 cobre custos de semáforos/travessias; RF-71 inclui Valhalla. Nenhum desses requisitos afirma que o tempo é medido no mundo real.

## Resultado esperado

1. Posicionar pontos de teste com uma régua visível e inequívoca sobre o mapa.
2. Registrar tempos medidos externamente para percursos específicos, sem substituir ou sobrescrever previsões.
3. Comparar apenas medições e previsões compatíveis, apresentando erro em segundos, erro absoluto, erro percentual e síntese agregada quando houver amostras suficientes.
4. Preservar a procedência da previsão, da configuração e da medição para permitir repetição e auditoria.
5. Ao final, decidir com evidência se o modelo atual do Laboratório basta, se merece ajuste de custos ou se há uma lacuna que justifique um simulador em trabalho posterior.
6. No inspetor de trecho, calcular automaticamente um tempo stop-to-stop com parâmetros de aceleração e frenagem explícitos; somar as penalidades temporais já reportadas pelo motor e mostrar movimento, total e velocidades constantes equivalentes em cartões/linhas distinguíveis. A estimativa é referência comparativa, não substitui o motor nem demonstra precisão física.

A primeira referência de campo pode usar a Honda CG 160 e piloto de 70 kg mencionados pelo operador. O perfil e as condições efetivas da amostra devem ser identificados; esses valores não serão tratados como parâmetros físicos já medidos.

## Hipótese e recomendação

A hipótese é que os recursos já existentes no Lab sejam suficientes para a primeira régua: cenários no mapa, malha OSM, cálculo de tempo por trecho, custos ajustáveis, inspeção e exportação. Primeiro devemos observar a diferença para tempos medidos. Um simulador agora criaria mais parâmetros e outra previsão sem demonstrar que ela representa melhor a realidade.

A recomendação é acrescentar capacidades ao Laboratório atual. Se medições comparáveis revelarem erro sistemático que os custos existentes não conseguem representar, replanejar. Uma eventual simulação física fica fora deste épico e precisa de uma decisão e planejamento próprios.


## Revisão de escopo — objetivo principal acrescentado em 18/10/26

O usuário esclareceu que a fatia de maior prioridade é uma referência cinemática no próprio card Inspeção de trecho. A descrição inicial já trazia o exemplo “distância A–B a 40 km/h”; as fatias A–C adicionaram régua, persistência e comparação observada, mas não implementaram esse cálculo. Registra-se esta correção como acréscimo, sem reescrever o histórico das fatias anteriores.

A nova fatia D reutiliza a distância viária, o tempo de movimento e o breakdown de eventos que o trecho já recebe. Ela calcula movimento com aceleração/cruzeiro/frenagem, soma sem duplicidade os eventos temporais existentes e mostra as duas velocidades constantes equivalentes, com exclusão explícita das penalidades. Os registros observados continuam sendo uma fonte independente, mas aparecem somente no modal aberto pelo botão ao lado de Copiar; o corpo do card fica reservado ao cálculo automático.

O cálculo inicial é uma hipótese transparente, não um simulador físico nem prova de tempo real. Sua comparação com o motor e, quando houver, com observações, dirá se é útil calibrar o motor. Não se altera ranking nem solver de produção nesta fatia.

## Alternativas consideradas

| Abordagem | Adequação ao objetivo | Custo e limite |
|---|---|---|
| Registrar tempos realmente observados e comparar com o modelo atual | Recomendada: fornece uma referência independente para testar a estimativa e reaproveita o mapa e a inspeção existentes. | Exige medições repetidas e condições identificadas; amostras diferentes de tráfego ou caminho não são diretamente comparáveis. |
| Usar somente os tempos do A* por tempo ou do Valhalla | Serve para comparar previsões e rotas sob configurações conhecidas. | Cada motor continua sendo um modelo; não valida o tempo real de uma moto específica. |
| Criar já um jogo/simulador de física | Pode produzir cenários repetíveis e controlados. | A física e os parâmetros do jogo também precisam de validação; introduz novo motor antes de medir a lacuna do Lab. Deve ser considerado após o diagnóstico empírico. |

A animação do veículo não faz parte do plano: ela não adicionaria evidência temporal independente.

## Contratos comuns entre fatias

- Uma medição observada é dado de referência independente; nunca entra silenciosamente no custo do solver, na fórmula de ranking ou na duração prevista.
- A medição deve se referir a um percurso dirigido e identificável. O comparador só calcula erro quando a geometria ou identidade do caminho puder ser comparada. O mesmo par de pontos com caminhos diferentes não é automaticamente uma amostra equivalente.
- Guardar a duração observada e sua procedência separadas da previsão, do motor de roteamento, do hash/configuração de custos e da geometria do trajeto. Reavaliar o contrato de persistência e exportação ao planejar a fatia B.
- A régua ao vivo mostrará a distância em linha reta do último ponto criado ao cursor. Após o ponto ser confirmado e a rota calculada, a distância pela malha será mostrada separadamente. O sistema não fará chamadas de rede nem repetirá A* em cada movimento do cursor.
- Não haverá trânsito ao vivo. Condições que afetem uma medição podem ser anotadas; medições com caminhos ou condições não comparáveis não serão agregadas como se fossem equivalentes.
- Não definir meta percentual de precisão antes de obter o baseline. Relatar amostras, cobertura e erros sem declarar precisão geral a partir de poucos trechos.

## Reuso no Laboratório

- browser/components/ScenarioCreatorCard.tsx e LaboratoryMap.tsx: criação e exibição dos pontos de teste.
- src/utils/routing/geo.ts: haversine para distância geométrica, se a interface atual continuar compatível.
- browser/components/LegInspector.tsx: distância viária, tempo previsto e parcelas do trecho já são apresentados.
- providers/timeAwareAStar.ts e providers/timeCostSettings.ts: modelo de tempo e configuração já existentes.
- core/manifest.ts, browser/importExport.ts e core/exportReport.ts: identidade de configuração, persistência/intercâmbio e relatório; confirmar compatibilidade ao planejar B e C.
- core/referenceEvaluation.ts: referência humana existente, que deve permanecer conceitualmente distinta da medição real.

## Fatias candidatas

A · Régua de distância no criador de romaneios — concluída em TASK-RF-102.

B · Registro local de tempos observados por percurso — concluída em TASK-RF-103.

C · Comparação de previsões com medições — implementada e validada em TASK-RF-104, com fechamento formal ainda pendente. Não altera ranking.

D · Cálculo cinemático de referência no inspetor — plano individual em fatias/d-modelo-cinematico.md e contrato em fatias/d-modelo-cinematico.contrato.json. Calcula movimento sob hipóteses explícitas, soma as parcelas de eventos do breakdown e deriva equivalências constantes. Move cadastro e consulta das medições para modal; nenhum registro aparece no corpo do card.

D depende da integração de C porque ambos alteram LegInspector. Não há trabalho paralelo planejado. O simulador permanece uma decisão posterior baseada na comparação com observações, não uma entrega deste épico.

## Critérios de saída do épico

- O Lab permite posicionar um segmento de teste e entender a diferença entre distância geométrica e distância viária.
- Uma duração observada pode ser associada ao caminho correspondente sem se misturar ao tempo estimado.
- O Lab apresenta erros de estimativa apenas nas amostras comparáveis, preservando quantidade de amostras, procedência e configuração.
- A revisão final descreve o baseline encontrado e registra uma decisão: manter o modelo, ajustar seus custos numa tarefa futura, ou abrir um planejamento separado para simulação.
- Nenhum critério presume uma precisão numérica sem medições suficientes para sustentá-la.
- A fatia D mostra separadamente os equivalentes constantes do movimento do motor e do movimento cinemático, além do total cinemático com as parcelas de evento do motor somadas uma vez; ausência de dados nunca vira zero implícito.

## Impacto, limites e risco

Escopo de produto restrito a __utilidades-back-office__/routing-lab e aos registros Mentor relacionados. Não alterar src/ do aplicativo, solvers de produção, fórmula operacional, perfil padrão, mapa público nem serviço externo.

Riscos principais: tratar distância em linha reta como distância de rua; medir caminhos diferentes entre o mesmo par; comparar medições sob condições incompatíveis; OSM não conter todos os semáforos; médias atuais por classe não modelarem aceleração/frenagem em trechos curtos; ou interpretar uma amostra como calibração geral. Os rótulos, vínculo de caminho, procedência e cobertura das amostras mitigam esses riscos, mas não eliminam a necessidade de validação humana.

A identidade de caminho e a persistência de medições podem tocar contratos de exportação do Lab. Confirmar impacto antes de B. Não há ADR nova proposta nesta onda; se a solução precisar mudar um contrato compartilhado ou arquitetura além do módulo isolado do Lab, parar e reavaliar em análise de impacto.

## Rastreabilidade e refinamento

RF-67 não cobre medição temporal independente. Antes de abrir a primeira tarefa RF, registrar um requisito específico de calibração por tempo observado ou justificar formalmente outro vínculo válido. Os IDs serão atribuídos pelo Mentor; nenhum ID é reservado ou inventado neste rascunho.

Cada fatia será convertida em tarefa pelo Mentor, com requisitos, arquivos exatos, critérios testáveis, impacto, riscos, reuso, decisões, habilidades e avaliação próprios. Replanejar a fatia seguinte com base no código e nas evidências aprendidas. O plano registrado não autoriza começar implementação automaticamente.

## Proporcionalidade, avaliação e competências

Pediram uma régua para calibrar solvers por referência. A primeira versão dividiu posicionamento, observação e comparação em três incrementos. A revisão de 18/10/26 acrescenta D porque faltava o cálculo cinemático que motivou o exemplo original. O tamanho permanece proporcional: D reutiliza o Lab e explicita hipóteses; simulação fica como decisão posterior. Construir animação ou simulador agora excederia a evidência disponível.

- Planejamento geral: carga M; complexidade moderada; dimensão dominante incerteza, pela falta de amostras temporais reais; perfil geral; effort médio.
- Execução do épico: carga G distribuída em quatro fatias; complexidade alta; dimensão dominante validação_discriminatoria, pois uma comparação justa depende de geometria e procedência compatíveis; perfil avançado; effort alto.
- Competências previstas: planejamento do Mentor; UI de mapa para A; modelagem de dados e persistência local para B; desenho de testes e métricas para C; matemática cinemática e integração acessível no inspetor para D. Reutilizar .mentor/skills/ui-design, .mentor/skills/data-modeling e .mentor/skills/test-design conforme o escopo refinado de cada tarefa.
- Nenhuma dependência externa nova nesta onda.

## Próximo passo

A, B e C já foram implementadas/validadas no ciclo; TASK-RF-104/C ainda aguarda fechamento formal no Portão 2. O usuário autorizou o plano D em 18/10/26. Como D altera o mesmo LegInspector de C e o Mentor exige uma tarefa por worktree, integrar/fechar C primeiro; em seguida criar a tarefa D em ramo próprio e executar usando este plano individual.
