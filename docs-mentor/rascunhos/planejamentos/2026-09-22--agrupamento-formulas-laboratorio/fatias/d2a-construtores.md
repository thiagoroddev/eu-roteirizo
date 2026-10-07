# D2a — Objetivo efetivo e construtores sobre paradas

Tipo RF; Strict; esforço humano M / IA G. Depende de D1 e F0. CA08–09, CA12, CA18, CA23.

## Resultado

Novas versões de ordem de importação, vizinho mais próximo e inserção mais econômica executam sobre paradas e usam o objetivo efetivo quando há decisão de busca. A ordem de importação continua baseline sem otimização.

Complemento `../09-caminhada-obrigatoria-e-adaptacao.md`: compor com C3 e não certificar algoritmo cru como receita agrupada. No fluxo operacional, caminhada entra no custo completo; omiti-la do delta exige prova de invariância de partição/âncoras/circuitos. Tempo variável não pode ser substituído por metros. Testar A=100 s veículo+120 s a pé versus B=150+20, demais parcelas iguais: preferir B. Baseline permanece referência de estudo, não candidata autônoma à promoção. Usar adaptador C3 para identidade e reconstrução; core/objective trata custo, não duplica adaptação nem avaliação física.

## Arquivos

- [novo] `core/objective.ts` e teste: avaliação de proposta e solução completa.
- [novo] `algorithms/stopConstructors.ts` e teste: construtores sobre IDs de parada.
- `core/recipe.ts`: contrato do objetivo consumido pelo executor.
- `core/capabilities.ts`: otimiza, apenas reavalia ou incompatível.
- `core/registry.ts` e teste: IDs/versões novas, mantendo históricas.

## Sequência

Ler `../08-receitas-formulas-e-avaliacao.md`: objetivo efetivo é o snapshot da fórmula própria da receita. A régua comum da rodada não entra como objetivo de busca e não sobrescreve termos/pesos locais. Receitas no mesmo lote podem ter fórmulas diferentes; custo próprio serve ao trace, comparação usa avaliação independente.

1. Criar adaptador de custo sobre matriz dirigida de âncoras, usando C2/F0. Não substituir membros no universo por pseudoentregas.
2. Definir custo incremental exato para termos suportados; usar avaliação completa quando não houver decomposição segura. Não supor que todo objetivo futuro é soma de distância de arcos.
3. Construtor NN escolhe próximo candidato pelo objetivo; inserção avalia o custo da proposta respeitando extremos. Desempate determinístico por identidade estável.
4. Parcelas constantes da partição podem ser retiradas da decisão incremental, mas permanecem no score final. Registrar conjunto efetivo de termos de busca.
5. Ordem importada ordena grupos pela primeira posição de seus membros na entrada, com desempate estável, e se identifica como baseline derivada. Isso não reproduz a rota humana agrupada.
6. Se uma proposta não possui custo disponível/viável, não compará-la como custo zero. Falha global produz diagnóstico e tentativa inelegível, sem sequência parcial vencedora.
7. Novas variantes recebem versões próprias. Algoritmos históricos permanecem reproduzíveis; reavaliar um resultado histórico com outra fórmula não significa reotimizá-lo.
8. Receber contador/sinal e consumir operações a cada proposta relevante desde esta fatia. Interromper sem publicar construção parcial como incumbente completa; E2b tratará responsividade do host.
9. Catálogo de F0 define como termo ativo contribui ao objetivo. Métrica aditiva nova registrada não exige editar construtores ou refinadores; testar uma métrica adicional sintética cujo custo muda a escolha. Se depender de estado ou caminho que o executor não suporta, declarar incompatibilidade ou avaliação completa suportada, sem fingir otimização.

## Aceites

- `objective.test.ts > dois objetivos locais divergem e mudar só avaliação comum preserva a busca`.

Prioridade de produto confirmada: menor tempo modelado é o objetivo padrão das novas configurações. Consumir custo em segundos diretamente quando essa é a unidade escolhida; não converter tudo para metros para preservar heurísticas antigas. Pesos de fórmulas e conversões explícitas vêm de F0. Distância/caminhada e objetivos mistos são outras configurações válidas quando suportadas; declarar avaliação apenas posterior ou incompatibilidade quando não houver busca efetiva correspondente. O oráculo conflitante abaixo precisa demonstrar essa diferença.

- `objective.test.ts > tempo e distância escolhem ordens distintas`: usar oráculo O–A–B versus O–B–A de `contratos.md`.
- `stopConstructors.test.ts > inserção usa custo adicional do objetivo e respeita fim fixo`.
- `stopConstructors.test.ts > baseline agrupada deriva ordem dos membros explicitamente`.
- `registry.test.ts > distingue busca com fórmula de mera reavaliação`.
- Enumerar instância pequena para verificar avaliação, sem exigir que heurística alcance ótimo em toda entrada.

Manual: executar fixture conflitante e conferir objetivo informado, ordem e score. Teste com velocidade constante não discrimina distância e tempo; não usá-lo como única prova.

Sem dependências novas. Alternativa de só mudar score final foi rejeitada porque não altera decisões do algoritmo. Proporcionalidade: adaptador comum evita fórmulas implementadas de modos diferentes pelos construtores. Reversão mantém IDs históricos e retira novas versões da seleção.
