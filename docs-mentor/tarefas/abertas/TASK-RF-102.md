# TASK-RF-102 · Régua geodésica interativa no criador de romaneios do Lab

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-18--calibracao-de-tempos-referencia-no-laboratorio
<!-- mentor:plano:inicio sha256="92a9de4be04a6f2171b5efcdbee294277bf0c28433f41e244f4e547251bd20fd" -->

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

A primeira referência de campo pode usar a Honda CG 160 e piloto de 70 kg mencionados pelo operador. O perfil e as condições efetivas da amostra devem ser identificados; esses valores não serão tratados como parâmetros físicos já medidos.

## Hipótese e recomendação

A hipótese é que os recursos já existentes no Lab sejam suficientes para a primeira régua: cenários no mapa, malha OSM, cálculo de tempo por trecho, custos ajustáveis, inspeção e exportação. Primeiro devemos observar a diferença para tempos medidos. Um simulador agora criaria mais parâmetros e outra previsão sem demonstrar que ela representa melhor a realidade.

A recomendação é acrescentar capacidades ao Laboratório atual. Se medições comparáveis revelarem erro sistemático que os custos existentes não conseguem representar, replanejar. Uma eventual simulação física fica fora deste épico e precisa de uma decisão e planejamento próprios.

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

A · Régua de distância no criador de romaneios — planejamento individual detalhado incluído em fatias/a-regua-de-distancia.md.

B · Registro local de tempos observados por percurso — resultado futuro: medições independentes recuperáveis e vinculadas a um caminho identificável. O modelo exato de dados, arquivos e retrocompatibilidade será planejado após A.

C · Comparação de previsões com medições — resultado futuro: erro temporal rastreável por percurso e resumo de calibração sem alterar o ranking dos solvers. Refinar após B com o contrato de dados implementado.

A e B não têm dependência técnica de código entre si; C depende de B. A sequência recomendada é A, B, C por fluxo de uso e prioridade. Não há trabalho paralelo planejado.

## Critérios de saída do épico

- O Lab permite posicionar um segmento de teste e entender a diferença entre distância geométrica e distância viária.
- Uma duração observada pode ser associada ao caminho correspondente sem se misturar ao tempo estimado.
- O Lab apresenta erros de estimativa apenas nas amostras comparáveis, preservando quantidade de amostras, procedência e configuração.
- A revisão final descreve o baseline encontrado e registra uma decisão: manter o modelo, ajustar seus custos numa tarefa futura, ou abrir um planejamento separado para simulação.
- Nenhum critério presume uma precisão numérica sem medições suficientes para sustentá-la.

## Impacto, limites e risco

Escopo de produto restrito a __utilidades-back-office__/routing-lab e aos registros Mentor relacionados. Não alterar src/ do aplicativo, solvers de produção, fórmula operacional, perfil padrão, mapa público nem serviço externo.

Riscos principais: tratar distância em linha reta como distância de rua; medir caminhos diferentes entre o mesmo par; comparar medições sob condições incompatíveis; OSM não conter todos os semáforos; médias atuais por classe não modelarem aceleração/frenagem em trechos curtos; ou interpretar uma amostra como calibração geral. Os rótulos, vínculo de caminho, procedência e cobertura das amostras mitigam esses riscos, mas não eliminam a necessidade de validação humana.

A identidade de caminho e a persistência de medições podem tocar contratos de exportação do Lab. Confirmar impacto antes de B. Não há ADR nova proposta nesta onda; se a solução precisar mudar um contrato compartilhado ou arquitetura além do módulo isolado do Lab, parar e reavaliar em análise de impacto.

## Rastreabilidade e refinamento

RF-67 não cobre medição temporal independente. Antes de abrir a primeira tarefa RF, registrar um requisito específico de calibração por tempo observado ou justificar formalmente outro vínculo válido. Os IDs serão atribuídos pelo Mentor; nenhum ID é reservado ou inventado neste rascunho.

Cada fatia será convertida em tarefa pelo Mentor, com requisitos, arquivos exatos, critérios testáveis, impacto, riscos, reuso, decisões, habilidades e avaliação próprios. Replanejar a fatia seguinte com base no código e nas evidências aprendidas. O plano registrado não autoriza começar implementação automaticamente.

## Proporcionalidade, avaliação e competências

Pediram uma régua para calibrar solvers por referência. Proponho três incrementos porque a interação de posicionamento, o registro de observações e a comparação estatística têm contratos e validações diferentes. O tamanho está proporcional ao objetivo: reaproveita o Lab e deixa simulação como decisão posterior. Construir animação ou simulador agora excederia a evidência disponível.

- Planejamento geral: carga M; complexidade moderada; dimensão dominante incerteza, pela falta de amostras temporais reais; perfil geral; effort médio.
- Execução do épico: carga G dividida em três fatias; complexidade alta; dimensão dominante validação_discriminatoria, pois uma comparação justa depende de geometria e procedência compatíveis; perfil avançado; effort alto.
- Competências previstas: planejamento do Mentor; UI de mapa para A; modelagem de dados e persistência local para B; desenho de testes e métricas para C. Reutilizar .mentor/skills/ui-design, .mentor/skills/data-modeling e .mentor/skills/test-design conforme o escopo refinado de cada tarefa.
- Nenhuma dependência externa nova nesta onda.

## Próximo passo

Planejar e abrir somente a fatia A. Antes de executar, revisar o plano individual no Portão 1. Depois de A concluída, planejar B com a implementação observada. C permanece em alto nível até o contrato de medições existir.

<!-- mentor:plano:fim -->
