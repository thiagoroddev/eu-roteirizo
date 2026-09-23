# Fórmulas, rótulos em português e explicação das receitas

Revisão posterior: [caminhada obrigatória e card 3](09-caminhada-obrigatoria-e-adaptacao.md). Caminhada é calculada nas duas modalidades. A opção de omiti-la da fórmula permanece apenas experimental, sem selo/candidatura operacional; duração física completa é preservada. Card 3 compõe o algoritmo com agrupador/adaptador e apresenta compatibilidade efetiva, nativa ou adaptada.

Complemento obrigatório: [parcelas operacionais e extensibilidade](07-parcelas-e-extensibilidade.md). Confirma o agrupamento manual já existente no app, detalha seu perfil de atendimento e exige ativação explícita por termo e entrada de novas métricas pelo catálogo.

## Vocabulário e métricas

Manter chaves técnicas inglesas para compatibilidade, com texto de interface em português. Centralizar em `browser/labels.ts` ou catálogo de apresentação compartilhado com o exportador; não espalhar traduções em condicionais. O núcleo recebe descritores de unidade/escopo, sem importar React.

| Chave | Rótulo principal | Significado mostrado na ajuda |
|---|---|---|
| `vehicleDistanceMeters` | Distância percorrida pelo veículo | Soma das pernas entre âncoras, incluindo origem/destino/retorno configurados; metros |
| `vehicleTravelSeconds` | Tempo de deslocamento do veículo | Tempo estimado das pernas veiculares; segundos |
| `walkStreetMeters` | Distância a pé pela rede de ruas | Soma dos circuitos internos fechados, sem repetir acessos fora da rede; metros |
| `estimatedAccessMeters` | Distância estimada de acesso às entregas | Trechos fora da rede entre projeção e pino, com política de ida/volta declarada; metros |
| `walkingSeconds` | Tempo de caminhada | Caminhada na rede mais acessos, divididos pela velocidade declarada; segundos |
| `serviceSeconds` | Tempo de atendimento das entregas | Atendimento por ponto e eventual adicional por pacote, sem custo operacional de parar o veículo; segundos |
| `stopOverheadSeconds` | Tempo adicional por parada do veículo | Parar, organizar saída e retomar; uma cobrança por parada, sem busca de vagas; segundos |
| `stopCount` | Número de paradas do veículo | Quantidade de paradas de atendimento, independente de pontos/pacotes |
| `waitSeconds` | Tempo de espera | Espera modelada, se existir; zero somente quando hipótese explícita, nunca dado ausente disfarçado |
| `deliveryCount` | Número de pontos de entrega | Pontos originais atendidos, preservados pelo agrupamento; inicialmente diagnóstico |
| `packageCount` | Número de pacotes | Pacotes originais atendidos; inicialmente diagnóstico |
| `totalModeledTimeSeconds` | Tempo operacional total estimado | Soma de condução, caminhada, atendimento, paradas e espera; diagnóstico derivado |

Os nove primeiros já são termos permitidos. Os três últimos já existem nas métricas canônicas, mas não em `MetricField`; não ampliar silenciosamente o editor para permitir dupla contagem do tempo total com seus componentes. Não é necessário inventar `groupCount`: corresponde a `stopCount`. Diagnósticos adicionais úteis: paradas com múltiplos pontos, maior circuito, maior caminhada desde a âncora e pacotes por parada. Só virarão termos se houver hipótese de otimização específica.

Unidades de saída: `meters` → “Metros”; `seconds` → “Segundos”; `points` → “Pontos de custo”. A hipótese SPIKE usa metros equivalentes: explicitar “Metros equivalentes (custo)” e persistir essa semântica na nova revisão. Rótulo não converte unidades por si só.

Separar unidade da métrica da unidade do coeficiente. Exemplos: distância × peso adimensional; paradas × m_equivalentes/parada; caminhada em metros × s/m para objetivo em segundos. `unitLabel` textual não é prova de validade dimensional. Catálogo tipado deve validar conversão, escopo e disponibilidade, além de pesos finitos não negativos, quantidade máxima de termos, termos duplicados e ao menos um peso ativo. Conservar leitura das fórmulas legadas com versão/semântica identificada; não invalidar presets antigos por uma nova regra sem migração explícita.

## Modelo de tempo e exemplos

Perfil experimental explícito, distinto da compatibilidade com o app:

```text
serviço = pontos × segundosPorPonto + pacotes × segundosAdicionaisPorPacote
paradas = númeroDeParadas × segundosPorParada
caminhada = (metrosNaRede + metrosDeAcesso) / velocidadeEmMetrosPorSegundo
tempoTotal = condução + caminhada + serviço + paradas + espera
```

Cada parcela aparece uma vez. O parâmetro adicional por pacote pode começar em zero para reproduzir o laboratório atual. Oferecer perfil “Laboratório legado” (60 s/ponto, 30 s/parada, 1,2 m/s). A leitura posterior de pointDeliverySeconds confirmou a semântica do app: base por unidade de atendimento + adicional somente por pacote além do primeiro daquela unidade; complementos comerciais distintos podem constituir unidades distintas no mesmo ponto. C2 deve oferecer perfil de compatibilidade, sem traduzir silenciosamente esses valores para o perfil experimental acima. Preservar versão e atributos necessários, conforme o complemento.

Todos os valores desses perfis são padrões editáveis, não números fixos da regra de negócio. Espera em sinais, velocidade por tipo de via e chuva entram em versões posteriores dos pressupostos/perfis, depois da base. A interface identifica o que ainda não está modelado e não permite apresentar como aplicado um parâmetro sem implementação.

Exemplo sintético, não medição: 4 pontos/6 pacotes; individual com 4 paradas, 1.000 m veiculares e 80 m a pé; agrupado com 2 paradas, 900 m veiculares e 160 m a pé. Na hipótese 400 m/parada e peso 0,5 da caminhada, custos são 2.640 e 1.780 m equivalentes. Se ambos os candidatos usarem os mesmos dois grupos, a parcela de 800 m por parada não muda entre eles. A fórmula não precisa conhecer qual agrupador criou o plano.

## Editor

Propriedade e comparação seguem [o complemento de entidades](08-receitas-formulas-e-avaliacao.md): “Personalizar Receita” contém o editor da fórmula de objetivo daquela receita; “Ajustar pesos da avaliação” configura a régua comum da rodada. Não compartilhar objetos mutáveis entre receitas, nem usar o painel comum para ativar/desativar seus termos.

Exibir rótulo, descrição curta, unidade da métrica, unidade do peso e contribuição numérica. Chave inglesa fica nos detalhes técnicos/cópia, não como título principal. Traduzir também erros, avisos, expressões e relatório.

Em Personalizar Receita, permitir adicionar/remover termos opcionais disponíveis, editar pesos, ativar/desativar termos e salvar uma revisão própria da fórmula da receita. Desativar preserva o peso e não apaga métricas dos diagnósticos nem desliga restrições. O painel comum oferece régua e pesos da avaliação, sem mutação das receitas. Guardar entradas inválidas temporárias sem convertê-las automaticamente em zero; exibir erro junto ao campo e bloquear Aplicar quando inválida. Não executar JavaScript digitado. Não introduzir editor textual de expressões nesta entrega.

Avisos dependem do contexto: individual; grupos fixos; comparação de partições distintas; busca revisável. Informar quando um termo é constante na etapa que está sendo otimizada, inclusive atendimento, caminhada interna e custo das paradas. Não mostrar que o peso “vai agrupar mais” se o agrupamento já estiver fixo.

Manter ações distintas: “Reavaliar resultados” conserva soluções e cria avaliação comum vinculada; “Executar receitas” faz nova busca com a fórmula própria de cada configuração compatível. Exibir objetivo de busca original e critério da avaliação atual. Trocar o formulário não pode rebatizar uma rodada antiga nem modificar outra receita.

## Mapa funcional da interface

| ID | Região / evidência | Ação, dados e estados | Aceite |
|---|---|---|---|
| F01 | Agrupamento desativado no screenshot; ativação é requisito | Seletor Nenhum / Antes da rota / Grupos do roteiro importado. Limites, proveniência e prévia com paradas/pontos/pacotes. Estados sem malha, preparando, pronto, inválido e incompatível | Escolher agrupamento altera configuração enviada ao executor e prévia; parâmetros inválidos impedem executar |
| F02 | Editor com chaves inglesas; tradução explícita | Catálogo português, ajuda por termo, adicionar/remover e pesos. Estados limpo, alterado e inválido | Todos os termos legíveis; erro não vira zero; revisão salva e reproduzida |
| F03 | Catálogo com checkbox/engrenagem; `?` solicitado | Botão `?` independente em cada cartão, inclusive receita personalizada. Abre diálogo com funcionamento, fases e limites | Abrir ajuda não seleciona, executa nem edita receita |
| F04 | Mapa/lista existentes; extensão proposta | Numerar paradas veiculares e expandir seus membros; camadas veículo/caminhada/acesso, total de pontos e pacotes | Seleção sincroniza grupo e membros; origem/retorno não recebem número de entrega |
| F05 | Tabela/dossiê existentes; correção necessária | Mostrar paradas, pontos, pacotes, condução, caminhada, serviço, parada, tempo total, score/unidade e validade | Mesmos totais e mesma rodada em UI, JSON e Markdown |
| F06 | Estado editável versus resultado; risco observado | Configuração atual separada do snapshot executado; indicador de alterações ainda não executadas | Alterar origem, grupos ou fórmula não altera metadados da execução anterior |
| F07 | Romaneio bruto ou JSON humano completo/parcial; requisito esclarecido | Mostrar universo conhecido, cobertura humana e pontos não planejados; comparação no romaneio inteiro ou recorte explícito | JSON parcial não é rejeitado por incompletude nem completado como se fosse humano; bruto executa sem referência |
| F08 | Comparar receitas de todas as modalidades; requisito esclarecido | Melhor individual e melhor agrupada, filtros por modalidade/cobertura e referência humana identificada | Nenhuma parcial vence ranking completo; ausência de elegível mostra motivo |
| F09 | Estudo do raciocínio humano; requisito esclarecido | Vincular anotações/hipóteses aos casos e à receita derivada; identificar decisões observadas versus inferidas | Receita resultante também executa sobre bruto sem acesso à solução humana |

## Conteúdo do botão de ajuda por receita

Cada diálogo: o que recebe, passos da estratégia, o que otimiza, extremos suportados, agrupamento suportado, orçamento, limites, origem/versão e um exemplo pequeno sintético. As capacidades exibidas vêm do mesmo descritor validado pelo executor.

| Receita | Explicação específica necessária |
|---|---|
| Ordem original | Preserva ordem da fonte, sem otimização. Versão agrupada é derivação e informa sua regra de ordenação |
| Referência SPIKE-003 | Referência histórica, multi-start e objetivo próprios; reavaliação não significa otimização pela fórmula da tela. Agrupamento indisponível |
| SPIKE-003 adaptada | NN com exploração de inícios e refinamento 2-opt; origem externa pode eliminar a exploração de inícios. Diferenciar da histórica |
| Vizinho mais próximo | Escolhe próximo candidato pelo custo local; rápido, pode induzir desvios futuros; descrever distância v1 ou objetivo da nova versão corretamente |
| Inserção mais econômica | Escolhe onde inserir visita com menor aumento de custo; inclui extremos e fechamento na nova versão |
| 2-opt dirigido + NN | Constrói com NN, testa reversões; reavalia arcos internos por causa de mãos únicas; não garante ótimo |
| Relocate / Or-opt 1 + NN | Move uma parada para outra posição; manter grupos fixos não equivale a mover uma entrega entre grupos |
| Configuração personalizada | Mostra receita base e diferenças reais de parâmetros/estágios; não inventar explicação por nome |

Botão com nome acessível “Como funciona [receita]”, fora do label do checkbox. Usar `Dialog` já disponível, foco visível, fechamento por Escape, retorno do foco e área de toque adequada. Ajuda deve continuar legível durante execução. Evitar tooltip exclusiva de hover, texto truncado como única descrição ou botão aninhado.

Referência humana importada aparece identificada como material de estudo, completo/parcial, separada das receitas que geram soluções. Nenhuma receita geradora exige importar esse material. A ajuda informa seu modo de agrupamento e quais parâmetros são ajustáveis. Comparação cruzada entre modalidades só usa métricas físicas ou uma avaliação comum compatível.

Componentes: `RecipeCatalog` controla ajuda aberta e seleção separadas; novo `RecipeHelpDialog` apresenta descritor; `FormulaEditorModal` mantém rascunho até Aplicar; novo `GroupingControls` recebe configuração e compatibilidade; `LaboratoryPage` coordena configuração/resultado; mapa/lista recebem solução canônica. Extrair somente responsabilidades tocadas, sem redesenhar a bancada inteira.
