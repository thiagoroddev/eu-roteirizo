# C3 — Adaptação de algoritmos e compatibilidade pedestre

Fatia aprovada e registrada como TASK-RF-074. Tipo RF; Strict; esforço humano M / IA G. Depende de C2 e F0. D1 depende desta entrega. Ler integralmente `../09-caminhada-obrigatoria-e-adaptacao.md`, incluindo prioridade temporal e fluxo de promoção aprovado.

## Resultado

Contrato executável que transforma paradas completas em nós para um sequenciador e recompõe a solução sem perder membros/caminhada. Resolve compatibilidade da composição individual, agrupada adaptada e agrupada nativa; não implementa um agrupador nem um novo solver nativo. Desativa versões incompletas até integração em D1/D2/E2.

Elegibilidade exige todas as parcelas temporais obrigatórias do perfil, não apenas caminhada. Receita que se consolida no catálogo pode continuar reutilizando módulos adaptados; maturidade de produto e agrupamento nativo/adaptado são eixos separados. Testar rejeição de qualquer parcela obrigatória ausente e reavaliação após mudança de perfil.

## Arquivos propostos

- [novo] `core/stopAdapter.ts` e teste: entrada de paradas, mapa de identidades, preparação e reconstrução da solução; não clonar o universo como pseudoentregas.
- `core/capabilities.ts` e [novo] teste: capacidade declarada versus configuração efetiva/disponibilidade/eligibilidade.
- `core/recipe.ts` e teste: contratos de estágios e objetivo, snapshot sem funções, fronteira nativa/adaptada; consumir F0, sem outro dono de fórmula.
- `core/registry.ts` e teste: resolver composição por IDs/versões e impedir selo indevido em receita histórica.

Não alterar runner/UI nesta fatia. C2 continua dono da avaliação física; C3 não cria um segundo cálculo pedestre. D1 usa o contrato sem redefini-lo; D2 implementa consumo do objetivo. Reavaliar nomes no checkout antes da execução.

## Sequência

1. Fixar contrato de capacidades: modos aceitos, estratégia nativa/adaptada, necessidade de dados, parcelas pedestres modeladas, objetivo efetivamente suportado e prova de invariância quando houver redução de custo.
2. Preparar paradas unitárias ou receber partição completa já calculada com C2. Expor IDs/âncoras à matriz e conservar membros, circuitos, métricas e proveniência fora do sequenciador.
3. Validar que a saída permuta todas as paradas uma vez, preserva extremos e cobre todos os membros. Nenhuma entrega some por estar atrás de uma coordenada representativa.
4. Retornar solução completa para avaliação por C2. A interface nativa retorna a mesma forma e passa pelas mesmas verificações, sem aceitar seu total como verdade.
5. Resolver compatibilidade com fórmula/perfil/dados selecionados: agrupamento não é suportado só por aceitar coordenadas nem por fornecer caminhada calculada depois de decisões variáveis que a ignoraram.
6. Permitir termo interno pedestre constante fora do delta apenas sob partição/âncoras/circuitos fixos e invariância declarada/testada; preservar contribuição no custo completo. Ausência de caminho continua indisponível.
7. Identificar parâmetros próprios da composição e política de defaults do card 3. Receita nativa não recebe agrupamento anterior automaticamente. Snapshot guarda versões/configuração sem mutação de templates.
8. Preservar referências históricas como estudo; rejeitar composição não implementada com motivo consumível por UI/CLI. Não migrar agrupamento none para suporte novo implicitamente.

## Aceites propostos

- `stopAdapter.test.ts > ordenar duas paradas conserva todos os membros e circuitos`.
- `stopAdapter.test.ts > singleton conserva acesso pedestre e não herda âncora de grupo humano`.
- `stopAdapter.test.ts > solução nativa e adaptada idênticas recebem a mesma avaliação física`.
- `capabilities.test.ts > caminhada omitida ou objetivo incompatível impede modo operacional agrupado`.
- `capabilities.test.ts > capacidade existente não encobre dados pedestres indisponíveis`.
- `registry.test.ts > card 3 resolve adaptador somente quando a composição inteira suporta o modo`.
- `stopAdapter.test.ts > permutação preserva custo constante e alteração de âncora invalida a reutilização`.
- `recipe.test.ts > variantes mantêm configurações independentes e snapshot completo`.

Manual futuro: harness legível com dois grupos, seus membros, custos e sequência antes/depois; tentar receita incompatível e conferir motivo. Fixtures sintéticas sem dados pessoais; teste nativo usa executor mínimo de teste, sem alegar entrega de algoritmo nativo otimizado.

## Impacto e proporcionalidade

Oito arquivos propostos de código/teste; nenhuma dependência externa. A fronteira separada é proporcional porque D1 fica responsável só por escolher grupos e D2 por ordenar/refinar, impedindo contratos divergentes entre algoritmos e interface. C1/F0 já precisam incorporar o documento 09 antes de executar; C3 integra suas decisões sem nova migração posterior.

Risco: declarar uma capacidade que só existe no relatório. Mitigar com caso discriminante de caminhada variável e validação no núcleo, reutilizada posteriormente por todos os executores. Reversão mantém receitas novas indisponíveis e histórico legível. Gates e testes acima são futuros, não executados; usar fluxo normal do Mentor na implementação.
