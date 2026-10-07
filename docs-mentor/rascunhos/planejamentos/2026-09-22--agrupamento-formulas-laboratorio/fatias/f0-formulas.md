# F0 — Contrato de métricas, fórmulas e objetivo

Tipo RF; Strict; esforço humano M / IA G. Depende de C2. CA09, CA20, CA32–34, CA36. Ler `../07-parcelas-e-extensibilidade.md`.

## Resultado

Uma fórmula declara o que mede, quais unidades usa e quais métricas exige. Agrupamento é uma etapa configurável da receita; seus efeitos aparecem nas métricas da solução. Coeficiente não é comando para reagrupar.

Prioridade aprovada: duração completa do perfil operacional é a régua de promoção. Registrar o conjunto versionado de parcelas temporais obrigatórias e impedir candidatura quando alguma estiver ausente, mesmo desativada no objetivo experimental. Pesos físicos 1 somam segundos; “tempo é prioritário” não autoriza inventar multiplicador maior para caminhada nem duplicar componentes. Novos modelos obrigatórios exigem reavaliação dos candidatos.

Aplicar a revisão `../09-caminhada-obrigatoria-e-adaptacao.md`: dispensar métrica no score experimental não dispensa seu cálculo físico nem sua disponibilidade operacional. Receita candidata aos modos automáticos inclui tempo pedestre no objetivo (ou conversão explícita); desligar/zerar caminhada a reclassifica para estudo. Preset de metros com caminhada opcional permanece experiência; não declarar compatibilidade operacional por esse preset. Régua operacional conserva duração completa e pesos físicos 1; pesos comuns experimentais geram avaliação separada. Testar essa distinção para que enabled=false não burle o ranking. C3 consome esse contrato, sem redefinir a regra.

## Arquivos

- [novo] `formulas/metrics.ts`: catálogo técnico de métricas, unidades e disponibilidade.
- [novo] `formulas/metrics.test.ts`: integridade semântica do catálogo.
- `formulas/definition.ts`: definição versionada e unidade do coeficiente.
- `formulas/validate.ts`: dimensão, termos repetidos e disponibilidade.
- `formulas/evaluate.ts`: avaliação com resultado disponível/indisponível.
- `formulas/presets.ts`: presets explícitos e editáveis.
- `formulas/formulas.test.ts`: oráculos e compatibilidade.
- `core/types.ts`: valores adicionais de métricas validados pelo catálogo, preservando campos canônicos legados.
- `core/recipe.ts` e teste: fórmula de objetivo própria em configuração serializável; template imutável e isolamento entre receitas, conforme `../08-receitas-formulas-e-avaliacao.md`.

## Sequência

Contrato obrigatório: `../08-receitas-formulas-e-avaliacao.md`. Separar configuração da fórmula da receita e configuração da avaliação comum. Templates/descritores compartilhados são imutáveis; termos, ativação e pesos editados pertencem a uma receita/revisão. Clonar não cria referência mutável compartilhada. F0 é dona desse contrato e da ADR; D2 recebe o objetivo local e E1/E2 transportam ambos os papéis. Não transformar o controle global de avaliação em override implícito das receitas.

1. Inventariar os nove termos existentes e consumir as métricas de C2. IDs técnicos continuam em inglês; rótulos portugueses ficam no catálogo de UI, vinculados pelo ID.
2. Para cada termo declarar unidade de entrada, unidade de saída e coeficiente de conversão. Exemplo: metros × segundos/metro = segundos. “Metros equivalentes” é objetivo modelado com coeficientes documentados, não distância física.
3. Validar números finitos, termos desconhecidos/repetidos e unidades. Na V1, aceitar pesos não negativos; rejeitar negativos explicitamente, pois os construtores pressupõem custos não negativos. Termo tem enabled explícito: desativar preserva peso; peso zero também anula contribuição. Termo desativado ou de peso zero não exige disponibilidade da métrica. Ausência de enabled no legado equivale a ativo.
4. Métrica ativa ausente produz score indisponível com motivo. Não usar zero, NaN ou Infinity como substituto serializado.
5. Separar restrição rígida (raio/circuito/cobertura) de penalidade ponderada. Score baixo nunca torna viável uma solução que viola restrição.
6. Avisar que overhead, serviço e caminhada podem ser constantes ao ordenar uma partição fixa. Alterar peso pode distinguir partições de rodadas diferentes sem alterar a ordem interna de uma mesma partição.
7. Preservar leitura/reavaliação identificada das fórmulas legadas. Não atribuir retrospectivamente unidades ou dados comprovados que não estavam na fonte.
8. Registro associa descritor e modelo produtor, versões, escopo, parâmetros/dependências, agregação e disponibilidade. Campos adicionais circulam como valores validados pelo registro; derivar opções do editor e validações desse catálogo, sem nova whitelist por consumidor.
9. Distinguir componentes e agregados para evitar duplicação (espera em sinais e espera total, caminhada total e rede/acesso, tempo total e componentes). Bloquear sobreposição no preset de tempo; penalização experimental intencional deve ser explícita e identificada como custo.
10. Demonstrar inclusão de métrica sintética por registro/calculador em teste: score, contribuição e custo de proposta usam o pipeline comum sem alterar cada receita. Implementação real de sinais fica posterior. Um novo modelo dependente de estado pode exigir executor compatível; capacidades devem declarar essa limitação.

## Aceites

- `recipe.test.ts > alterar fórmula de A preserva B e template`.
- `formulas.test.ts > identifica objetivo local e avaliação comum sem confundir seus scores`.

Direção confirmada pelo mantenedor: tempo operacional modelado é o preset padrão para novas configurações; conservar fórmulas históricas. Preset de metros contém distância veicular obrigatória (não removível, desativável ou neutralizável por peso zero) e distância total a pé opcional, sem duplicar rede/acesso. Obrigatoriedade é do preset, não universal. Catálogo deve admitir fórmulas adicionais registradas em código, com conversões explícitas para custos mistos e penalidades flexíveis; restrições rígidas permanecem na validação de viabilidade. Distinguir parâmetros físicos (base de atendimento, adicional de pacote, velocidade) de pesos da fórmula. Consultar a direção confirmada em `../07-parcelas-e-extensibilidade.md`.

- Testar registro de uma quarta fórmula sem lista fixa de três presets; rejeitar custo misto sem conversões declaradas.
- Testar preset de metros com caminhada desativada/ativada e tentativa inválida de neutralizar seu termo veicular obrigatório.

- `formulas.test.ts > termo constante não muda ranking dentro da mesma partição`.
- `formulas.test.ts > stopCount distingue partições quando os demais custos permitem`.
- `formulas.test.ts > peso zero dispensa métrica ausente e peso ativo torna score indisponível`.
- `formulas.test.ts > rejeita dimensão incompatível e número não finito`.
- Conferir resultado por soma manual em fixture mínima, sem usar o próprio avaliador como oráculo.
- `formulas.test.ts > alternar termo preserva peso e não exige métrica desativada`.
- `metrics.test.ts > métrica registrada é avaliada sem whitelist por receita`.
- `formulas.test.ts > preset de tempo rejeita agregado e componente sobrepostos`.

Manual: revisar os presets e suas unidades; verificar aviso de constante com grupo fixo. UI completa chega em F; esta fatia pode ser validada por fixture executável e saída legível.

Alternativa de linguagem arbitrária de expressões é adiada: soma ponderada cobre o pedido e evita parser/sandbox sem necessidade. Sem dependências novas. Proporcionalidade: formalizar unidades é necessário para não comparar metros, segundos e estimativas como grandezas idênticas. Reversão conserva definições antigas e impede ativação de fórmulas novas incompatíveis.
