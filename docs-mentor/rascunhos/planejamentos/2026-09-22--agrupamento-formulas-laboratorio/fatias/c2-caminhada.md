# C2 — Caminhada, atendimento e avaliação agrupada

Tipo RF; Strict; esforço humano M / IA G. Depende de C1 e B1a. CA06–07, CA11–12, CA32, CA35. Ler também `../07-parcelas-e-extensibilidade.md`.

## Resultado

Avaliar uma partição conhecida conservando todas as entregas e separando deslocamento veicular, circuito pedestre, acesso fora da rede, atendimento e custo de cada parada. Esta fatia não escolhe grupos: cria a régua usada por qualquer agrupador.

Obrigatório nos dois modos, conforme `../09-caminhada-obrigatoria-e-adaptacao.md`: usar um único cálculo físico para singleton, adaptado e nativo. Caracterizar se estimatedAccessMeters legado é por sentido ou total antes de converter; nunca dobrar por suposição. Testar singleton com acesso de 8 m por sentido, rede zero e 1 m/s: 16 m/16 s. A mesma solução nativa/adaptada recebe os mesmos totais; ausência de caminho não vira zero. Distância total a pé inclui rede e acesso uma vez; retorno ao veículo também existe na última parada da rota veicular aberta.

## Arquivos

- [novo] `providers/localWalkingProvider.ts` e teste: caminhos pedestres com proveniência.
- [novo] `core/evaluateGrouped.ts` e teste: avaliação da solução sobre os membros originais.
- `core/evaluate.ts` e teste: adaptador individual e compatibilidade histórica.
- `core/endpoints.ts` e teste: associação entre extremos, paradas e atendimento.
- `core/validation.ts` e teste: viabilidade e disponibilidade.
- `core/types.ts`: pressupostos operacionais versionados e parcelas de métricas.

## Sequência

Propriedade das configurações: ler `../08-receitas-formulas-e-avaliacao.md`. A avaliação física recebe perfil explícito, independente dos pesos. A mesma solução pode ser avaliada sob o perfil experimental da receita ou sob o perfil comum de comparação, com proveniência separada; não usar métricas locais incompatíveis como se já fossem comparáveis.

1. Caracterizar os resultados individuais existentes antes de alterar o avaliador. Um preset novo não reescreve o histórico.
2. Definir pressupostos com unidade e semântica explícitas. Preservar laboratório legado, perfil experimental por ponto + cada pacote e perfil de compatibilidade do app, cuja regra foi confirmada: base por unidade de atendimento + adicional por pacote além do primeiro daquela unidade. Usar adaptador puro/caracterização de pointDeliverySeconds; comercial pode possuir várias unidades no mesmo ponto. Overhead por parada, velocidades e atendimento são parcelas distintas.
3. Adaptar rede pedestre disponível sem tratar a simples bidirecionalização da malha veicular como evidência de acessibilidade. Guardar perfil, versão, geometria e qualidade. Não incorporar dependência nem alterar módulos públicos nesta fatia.
4. Construir circuito âncora → membros → âncora. Somar acessos fora da rede uma única vez conforme ida/volta; distinguir distância na rede de acesso estimado. Retornar indisponibilidade com motivo quando não houver caminho utilizável.
5. Aplicar serviço aos membros originais conforme perfil de atendimento, inclusive unidades dentro do mesmo ponto. Overhead é por parada. Não transformar quatro entregas num único atendimento.
6. Extremos fixados numa entrega ficam em singleton na V1. Origem/destino externos geram pernas, não entregas. Voltar ao início não repete serviço.
7. Perfil estrito exige comprovação dos limites pela fonte aceita. Estimativa pode ser estudada em coorte própria, sem afirmar que comprova caminhada máxima. Contexto de chuva/sinais ainda não modelado é declarado ausente, não preenchido como medição zero.
8. Provedor e avaliador recebem orçamento/sinal nos loops de custo relevante. Contabilizar consultas de caminho e visitas a nós; não esconder trabalho da preparação do orçamento compartilhado.
9. Overhead inclui manobra/preparação/saída e retorno/partida do veículo; não é procura de vaga. Atendimento inclui espera pelo cliente conforme perfil, sem duplicar caminhada de acesso. Produzir parcelas por parada e acumulados reconciliáveis, úteis também para estudar referência humana em construção.

## Aceites

Reforço solicitado na validação de A: base e adicional por pacote são parâmetros físicos editáveis do perfil, separados do peso da fórmula. Incluir fixture de compatibilidade com base 30 s e adicional 10 s: dois pacotes em uma unidade = 40 s; em duas unidades = 60 s. Peso 1 preserva esses totais. Não fixar o modelo aos 60 s por entrega do laboratório legado nem transferir espera pelo cliente para espera de trânsito. Defaults configuráveis e versões preservam comparabilidade histórica.

- Oráculos numéricos em `contratos.md`: serviço 300 s nas duas partições; overhead 120/60 s; caminhada 59 m/59 s.
- `evaluateGrouped.test.ts > circuito fecha na âncora sem duplicar acesso ou atendimento`.
- `localWalkingProvider.test.ts > distingue rede pedestre derivada, desconexão e estimativa`.
- `endpoints.test.ts > uma entrega com retorno conta serviço uma única vez`.
- `validation.test.ts > indisponibilidade não satisfaz restrição rígida`.
- `evaluateGrouped.test.ts > perfil do app preserva unidades e pacotes adicionais`: base 120 s e adicional 30 s; dois pacotes residenciais no ponto = 150 s; comerciais em duas unidades = 240 s. Agrupar não apaga atendimento.

Manual: inspecionar circuito pequeno conhecido e um caso desconectado; conferir parcelas com conta independente. Caso real serve para conferir apresentação e plausibilidade, não para certificar tempo real.

Risco: misturar métricas de versões e perfis; mitigação por avaliação identificada e dados ausentes explícitos. Alternativa de distância euclidiana única não prova restrições de rede. Sem dependências novas. Proporcionalidade: pediram agrupamento calculável; provedor e avaliador separados são necessários para medir e comparar grupos sem apagar custos. Reversão mantém leitura histórica e desativa apenas o avaliador novo.
