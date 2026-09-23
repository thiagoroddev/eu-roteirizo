# Critérios de aceite e validação

Todos os testes abaixo são **propostos**, não executados nesta sessão. Os nomes devem ser registrados nos critérios das tarefas quando criadas. Usar TDD nas regras e regressões: primeiro caso discriminante vermelho, depois correção. Não testar apenas a implementação contra ela mesma.

## Critérios automatizados

Raiz dos caminhos: `__utilidades-back-office__/routing-lab/`.

| ID | Comportamento verificável | Teste proposto |
|---|---|---|
| CA01 | Os nove termos e unidades possuem rótulo em português; pesos inválidos impedem Aplicar | `browser/components/FormulaEditorModal.test.tsx > traduz termos e bloqueia aplicação inválida` |
| CA02 | Ajuda em todas as receitas, teclado/Escape/foco; abrir não muda checkbox | `browser/components/RecipeHelpDialog.test.tsx > ajuda não altera seleção e devolve foco` |
| CA03 | Partição preserva cada ponto/pacote exatamente uma vez; duplicados, faltantes e desconhecidos invalidam | `core/validation.test.ts > rejeita partições com cobertura incorreta` |
| CA04 | Importação conserva grupos, âncoras e configuração humana como referência, com derivação individual explícita | `browser/scenarioImport.test.ts > preserva referência agrupada sem falsificar acesso zero` |
| CA05 | Agrupador respeita raio por âncora e circuito; A–B–C próximo por cadeia não viola limite | `grouping/preRouting.test.ts > proximidade transitiva não prova viabilidade do grupo` |
| CA06 | Circuito inclui ida, visitas e retorno à âncora; acesso fora da rede não duplica metros de circuito | `core/evaluateGrouped.test.ts > contabiliza circuito e acessos exatamente uma vez` |
| CA07 | Parada agrupada com quatro pontos conserva serviço dos quatro pontos e conta uma parada | `core/evaluateGrouped.test.ts > agrupar reduz overhead sem apagar atendimento` |
| CA08 | Fórmula altera a decisão em instância onde menor distância e menor tempo discordam | `algorithms/algorithms.test.ts > objetivo de tempo escolhe rota distinta da distância` |
| CA09 | Peso de parada constante não altera ranking de sequências da mesma partição; pode alterar ranking de duas partições | `formulas/formulas.test.ts > diferencia termos constantes e comparação de agrupamentos` |
| CA10 | Nenhum resultado parcial ou inviável é vencedor, inclusive sob orçamento | `core/runner.test.ts > exclui tentativas incompletas do ranking` |
| CA11 | Estimativa não vira conexão comprovada e não comprova limite rígido de caminhada | `providers/localWalkingProvider.test.ts > preserva indisponibilidade e proveniência` e `providers/localRoadProvider.test.ts > identifica fallback estimado` |
| CA12 | Uma entrega, extremos externos, fim fixo e retorno têm contagem/pernas coerentes | `core/endpoints.test.ts > resolve extremos agrupados sem duplicar atendimento` |
| CA13 | v1 continua legível; v2 faz round-trip; dados inválidos/versão desconhecida são recusados | `browser/importExport.test.ts > preserva legado e valida solução agrupada` |
| CA14 | Configuração personalizada chega ao executor; Worker e CLI geram mesma partição/ordem/métricas | `browser/workerProtocol.test.ts > transporta configuração completa` e `node/run.test.ts > reproduz configuração agrupada canônica` |
| CA15 | Trocar origem/fórmula/raio após execução não altera dossiê da rodada anterior | `browser/LaboratoryPage.test.tsx > exporta snapshot executado apesar de edição posterior` |
| CA16 | UI/Markdown/JSON reconciliam distância, tempo total, grupos e universo de entregas | `core/exportReport.test.ts > relatório agrupado reconcilia pernas e parcelas` |
| CA17 | Mapa identifica âncora, membros e caminhada, com seleção resiliente em grupo unitário/múltiplo | `browser/components/LaboratoryMap.test.tsx > seleciona parada e seus membros` |
| CA18 | Referência histórica recusa agrupamento/otimização não suportados; resultado pode ser reavaliado com indicação | `core/registry.test.ts > respeita capacidades históricas e objetivo efetivo` |
| CA19 | Alterar grupos, pressupostos, extremos ou rede invalida cache; dados idênticos reproduzem saída | `core/manifest.test.ts > identifica todos os insumos semanticamente relevantes` |
| CA20 | Unidades incompatíveis, NaN/Infinity, termo ausente ativo e entradas duplicadas são tratados explicitamente | `formulas/formulas.test.ts > valida dimensão e disponibilidade de cada termo` |
| CA21 | Cancelamento na preparação/grupos não espera a execução completa; resultados já completos são preservados | `browser/hooks/useLabRunner.test.ts > cancela preparação sem perder tentativas completas` |
| CA22 | Exportação técnica anonimizada não contém endereços, rastreios, observações nem coordenadas em IDs | `core/exportReport.test.ts > anonimiza dados e identificadores derivados de localização` |
| CA23 | Todas as receitas geradoras selecionadas executam sobre bruto sem solução humana e conservam cobertura na modalidade suportada | `core/runner.test.ts > executa catálogo gerador sem referência humana` |
| CA24 | JSON parcial conserva universo e parte planejada, sem criar decisões humanas para os pontos restantes | `browser/scenarioImport.test.ts > importa referência parcial sem completá-la artificialmente` |
| CA25 | JSON sem paradas é aceito; universo desconhecido é identificado e não recebe cobertura completa inventada | `browser/scenarioImport.test.ts > distingue referência vazia de universo desconhecido` |
| CA26 | Estudo de recorte reexecuta receitas no mesmo conjunto/extremos e preserva a referência original | `core/comparisonScope.test.ts > deriva recorte comparável sem mutar referência` |
| CA27 | Referência parcial válida pode ser inspecionada, mas não vencer o ranking do universo completo | `browser/components/ComparisonTable.test.tsx > separa cobertura parcial de elegibilidade completa` |
| CA28 | Melhor individual e melhor agrupada são identificadas separadamente; categoria sem elegível não ganha vencedor fictício | `browser/components/ComparisonTable.test.tsx > seleciona resultados elegíveis por modalidade` |
| CA29 | Raio/caminhada diferentes dos presets chegam sem substituição ao núcleo e sobrevivem salvar/reabrir/CLI | `browser/workerProtocol.test.ts > preserva parâmetros operacionais personalizados` e `node/run.test.ts > aplica limites configurados sem fixar presets` |
| CA30 | Hipóteses de raciocínio humano ficam vinculadas a caso e versão de receita, distintas de decisões observadas | `browser/LaboratoryPage.test.tsx > preserva origem e natureza das anotações de estudo` |
| CA31 | Nova receita inspirada no humano também resolve cenário sem referência e sem IDs do exemplo original | `algorithms/algorithms.test.ts > executa receita derivada em cenário independente` (exigível a cada futura receita desse tipo) |
| CA32 | Contexto ainda não modelado não aparece como parâmetro aplicado; zero de espera exige hipótese explícita | `browser/LaboratoryPage.test.tsx > informa limitações do perfil operacional aplicado` |
| CA33 | Ativar/desativar termo preserva peso, altera somente participação no score e sobrevive salvar/reabrir | `browser/components/FormulaEditorModal.test.tsx > desativa e reativa termo preservando peso` e `browser/importExport.test.ts > round-trip conserva ativação peso e métrica registrada adicional` |
| CA34 | Nova métrica registrada com calculador percorre avaliação, objetivo, UI, persistência e Worker/CLI sem editar cada receita | `formulas/metrics.test.ts > métrica registrada é avaliada sem whitelist por receita`, `core/objective.test.ts > métrica adicional registrada altera custo de proposta` e integração nas fatias E1/E2a/F |
| CA35 | Perfil compatível com app conserva atendimento por unidade e pacotes adicionais, separado do overhead | `core/evaluateGrouped.test.ts > perfil do app preserva unidades e pacotes adicionais`: 150 s residencial/240 s comercial nos casos do complemento |
| CA36 | Componentes/agregados sobrepostos não duplicam tempo no preset; desligar termo não remove diagnóstico nem restrição | `formulas/formulas.test.ts > preset de tempo rejeita agregado e componente sobrepostos` e `browser/LaboratoryPage.test.tsx > desativar termo conserva diagnósticos e restrições` |

Dados para os testes: grafo sintético dirigido com percurso veicular diferente do pedestre, rua sem conexão, ponte/desvio, pontos coincidentes com IDs distintos, dois pacotes num ponto, grupos conhecidos e orçamento mínimo. Em fixtures minúsculas, enumerar todas as ordens e conferir score independentemente; não usar o agrupador para construir o resultado esperado do próprio teste.

Verificar também busca em matriz assimétrica: inversão 2-opt modifica arcos internos; preservar fim externo/fixo em cada avaliação, inclusive em cenário com uma ou duas entregas. Nenhum avanço de orçamento pode deixar solução parcial com score baixo parecer superior.

## Validação manual humana proposta

Necessária por alterar UI, persistência e cálculo. A IA pode preparar/executar inspeções técnicas, mas deve colher confirmação humana do roteiro antes de pedir fechamento.

1. Abrir laboratório e importar o XLSX de novembro. Conferir 51 pontos e 65 pacotes, sem confundir essas quantidades com paradas agrupadas.
2. Importar o JSON humano em experimento separado. Conferir 36 paradas, 51 pontos e 65 pacotes; expandir grupo de cinco e verificar âncora preservada. Isso valida importação, não exige que o agrupador automático imite o humano.
3. Fixar a mesma origem, fim, malha/perfis, pressupostos e fórmula. Executar baseline individual e configuração agrupada. Conferir cobertura completa e visualizar os circuitos a pé, inclusive retorno ao veículo.
4. Inspecionar um ponto cujo acesso não seja nulo. Conferir rede versus acesso estimado; retirar malha ou usar região desconectada e verificar indisponibilidade explícita.
5. Alterar raio/limite e executar de novo. Verificar nova configuração/partição identificada, nunca reaproveitamento do resultado anterior como se fosse novo.
6. Com grupos fixos, elevar peso de parada. Reavaliar: score muda e a ordem relativa só muda se alguma métrica variar. Conferir aviso de constante. Comparar duas partições para ver efeito desse peso sem alegar que ele refez grupos.
7. Usar fixture com tempo e distância conflitantes para comprovar mudança do objetivo durante a busca. No caso real, velocidade veicular constante pode fazer tempo e distância terem o mesmo ranking; isso não é prova de fórmula ignorada nem prova de integração correta.
8. Clicar `?` nas sete receitas e numa personalizada, testar teclado/Escape/toque e confirmar que seleção e configuração permanecem as mesmas. Conferir rótulos e textos longos em desktop e celular.
9. Salvar/reabrir configuração, fórmula e execução; repetir no CLI com mesmos insumos. Resultados lógicos iguais, duração de CPU pode diferir. Reabrir pacote v1 sem perder histórico.
10. Exportar dossiê e conferir somas de pernas e parcelas do tempo. Editar origem/fórmula na tela e exportar novamente a execução anterior: metadados históricos não mudam.
11. Cancelar preparação/execução. Confirmar responsividade e tentativas completas preservadas; rota parcial não entra no ranking.
12. Em fixture identificada ou cópia de estudo, importar JSON com parte dos pontos ainda não planejada. Conferir universo total e cobertura humana separados; gerar soluções completas sem usar escolhas humanas ocultas. Importar também arquivo sem paradas montadas.
13. Selecionar recorte humano e executar receitas novamente. Conferir mesmo conjunto e extremos, classificação como estudo parcial e referência original preservada. Se a fonte não contiver o universo inteiro, conferir aviso e associação explícita ao bruto.
14. Importar apenas romaneio bruto, selecionar todas as receitas geradoras compatíveis e executar modalidades individual/agrupada. Conferir que nenhuma depende do JSON humano e que há melhores resultados separados por modalidade.
15. Usar raio e limites de caminhada fora dos presets, dentro do domínio válido. Salvar, reabrir e repetir no CLI, verificando valores efetivos. Conferir que chuva/sinais/velocidade por via ainda não modelados não aparentam interferir no cálculo.
16. Registrar hipótese sobre escolha humana e vincular à receita estudada. Reabrir experimento e verificar identificação de observação/hipótese. Promoção para produção exige validação posterior em outros casos; não ocorre ao escolher uma vencedora na tela.
17. Comparar o perfil de atendimento compatível com as contas do app: dois pacotes residenciais no ponto, depois dois comerciais com unidades distintas. Conferir 150/240 s com base 120 s e adicional 30 s; tempo operacional por parada aparece separado. Comparar distância/tempo somente com mesmos caminhos, perfis e política de arredondamento.
18. Desativar um termo com peso personalizado, salvar/reabrir e reativar: peso conservado, estatísticas calculadas ainda visíveis e restrições mantidas. Demonstrar métrica adicional registrada em ambiente de teste atravessando o pipeline; isso não comprova implementação real de sinais.

Os dados reais não trazem caminho observado nem cronometragem operacional. O JSON é plano humano, não GPS de execução. Não declarar ótimo, ganho de tempo real ou capacidade de caminhar comprovada a partir dele.

## Comparação experimental e três réguas

Correção da funcionalidade não depende de “ganhar” da rota humana. Se houver tarefa de experimento que prometa ganho, declarar previamente:

- Piso: ordem importada individual sob os mesmos pressupostos; para contribuição do sequenciador, acrescentar ordem derivada sobre a **mesma partição**.
- Teto: ótimo por enumeração em instâncias pequenas. Para caso real, melhor solução válida conhecida como referência, com lacuna de otimalidade desconhecida; não chamá-la de ótimo matemático.
- Padrão: heurística canônica do laboratório e, se a tarefa prometer avanço algorítmico, solver externo como OR-Tools sobre exatamente a mesma instância. Ausência desse comparador limita a conclusão, não se substitui por um número inventado.

Separar comparação de sequenciamento (mesma partição) de comparação de sistema (partições diferentes permitidas, mesmos limites externos, perfil, universo, extremos, fórmula e pressupostos). Âncoras podem variar na segunda, com regra e proveniência declaradas. Perfis estimados/estritos não compartilham vencedor. Manter melhores resultados individual e agrupado separadamente e distinguir resultado da rodada de seleção de receita para o produto. Referências parciais são estudáveis, mas não disputam ranking de cobertura completa; um recorte gera experimento próprio. Os dois dossiês de novembro, por terem origens diferentes, são sensibilidade de origem.

Registrar tempo de projeção, agrupamento, matrizes, busca e avaliação; operações e tamanho da entrada. Medir frio/quente separadamente. Não contar agrupamento compartilhado como gratuito nem comparar enumeração de todos os inícios com uma só tentativa como mesmo esforço.

## Gates e evidência

Na implementação, usar `node mentor.mjs task gate <ID> <gate>` ou `task gates <ID>` com comandos declarados no contexto, não preencher aprovação à mão:

| Gate | Comando declarado / evidência requerida |
|---|---|
| Tipos | `npm run typecheck` |
| Lint | `npm run lint` |
| Testes | `npm run test`, com vermelho discriminante registrado quando aplicável |
| Build | `npm run build` |
| Validação manual | Confirmação humana dos casos pertinentes e limitações observadas |

Checagens adicionais pertinentes: `npm run test:lab`, `npm run build:lab` e ausência do código experimental no artefato público. Sucesso do build público sozinho não prova funcionamento da bancada. Gates antigos não se transferem automaticamente para novas versões.

Nesta sessão: leitura de código/documentos, pesquisa primária de alternativas, reconciliação estrutural dos arquivos reais e doctor. Tipos, lint, testes, builds e testes manuais do novo comportamento: **NÃO EXECUTADOS**, pois não houve implementação. `node mentor.mjs verificar`: **APROVADO**, código de saída 0; checou marcadores, tetos e integridade referencial. Isso valida a documentação, não o comportamento futuro.
