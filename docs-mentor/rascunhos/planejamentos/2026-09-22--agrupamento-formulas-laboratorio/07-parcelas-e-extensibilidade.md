# Parcelas operacionais e extensão das variáveis

Revisão posterior: [caminhada obrigatória nos dois modos](09-caminhada-obrigatoria-e-adaptacao.md). Opcionais pertencem ao objetivo experimental, nunca apagam a contabilidade física. Desligar caminhada impede candidatura operacional; adaptar o algoritmo exige contrato completo de membros/circuitos e custo. Individual também calcula ida/retorno entre veículo e atendimento.

Este complemento incorpora a confirmação do mantenedor: o app normal já trabalha com agrupamento manual e atualiza estimativas enquanto o roteiro é construído. A lacuna está na bancada experimental e em sua capacidade de incorporar mais fatores. Não tratar agrupamento manual existente como funcionalidade futura.

## Conferência com o app atual

Código consultado: `src/utils/routing/estimates.ts`, `src/types/routing.ts`, consumidores em `src/pages/MapPage.tsx` e `src/pages/SummaryPage.tsx`.

- `stopWalkEstimate` calcula circuito a pé fechado, tempo de caminhada e atendimento dos membros.
- `plannedRouteTotals` soma distância veicular, a pé e total; tempo veicular, caminhada, atendimento e total.
- MapPage calcula estimativas do grupo em construção, da parada selecionada e do roteiro; não depende de roteirização automática.
- `pointDeliverySeconds` calcula unidades de atendimento. No residencial, os pacotes no ponto formam uma unidade; no comercial, complementos distintos podem formar unidades distintas. A regra executada é unidades × tempo-base + (pacotes − unidades) × tempo por pacote adicional.
- O total atual não tem parcela separada de manobra/preparação por parada nem contagem de sinais neste avaliador. Esta constatação é de leitura de código, não de teste manual nesta sessão.

A extensão prevista para desenho/edição e promoção de algoritmos não significa que o agrupamento manual atual precise ser criado novamente.

## Parcelas obrigatórias e fronteiras

| Parcela | Escopo | Semântica |
|---|---|---|
| Distância veicular | Pernas percorridas pelo veículo | Caminho efetivamente modelado entre âncoras/extremos |
| Distância a pé | Circuitos e acessos dos membros | Rede e acesso separados, além do total a pé |
| Tempo veicular | Pernas veiculares | Deslocamento segundo perfil; declarar se provedor já incorpora espera |
| Tempo de caminhada | Circuitos e acessos | Deslocamento a pé, sem tempo de atendimento |
| Tempo de entrega/atendimento | Unidades de atendimento | Esperar o cliente, entregar e registrar conforme hipótese de serviço; não confundir com espera no trânsito |
| Tempo operacional por parada | Parada do veículo | Estacionar/manobrar, desligar, preparar/pegar pacotes, sair; depois retornar, acomodar-se, ligar e partir |
| Espera no trânsito | Eventos do caminho | Ex.: atraso estimado em cada passagem por sinal; extensão após o núcleo |
| Tempo operacional total | Solução inteira | Soma de parcelas não sobrepostas conforme perfil; diagnóstico independente do peso da fórmula |

O tempo operacional por parada não é busca de vaga. A regra existente de não procurar estacionamento permanece. O modelo inicial pode usar um valor total editável por parada; separar entrada/saída futuramente não deve cobrar novamente o mesmo tempo.

Atendimento e caminhada têm fronteira explícita: tempo-base de entrega não deve incluir novamente deslocamento já medido no circuito/acesso. O perfil que reproduz o app preserva sua semântica original, inclusive limitações; perfil experimental refinado recebe outra identidade e não reescreve o histórico.

## Compatibilidade de atendimento

C2 deve incluir um perfil de compatibilidade do app, caracterizado pela função atual ou adaptador puro. Não traduzir 120 s de base e 30 s adicionais do JSON humano para “120 por ponto + 30 por todo pacote”.

Exemplos independentes, com base 120 s e adicional 30 s:

- Dois pacotes residenciais no mesmo ponto: uma unidade; atendimento de 150 s.
- Dois pacotes comerciais no mesmo ponto, com complementos distintos: duas unidades; atendimento de 240 s.
- Agrupar esses pontos numa mesma parada preserva o atendimento de cada unidade. Somente o overhead por parada pode diminuir.
- Overhead hipotético de 40 s por parada é somado separadamente, sem alterar os 150/240 s de atendimento.

Preservar em C1 os atributos necessários ao cálculo, ou sua derivação normalizada versionada, sem publicar os dados pessoais. Se faltarem atributos, sinalizar política aproximada e não alegar compatibilidade exata.

Conservar perfis distintos: laboratório legado; compatibilidade do app; perfil experimental por ponto + cada pacote já descrito no plano. O oráculo de 300 s de `fatias/contratos.md` pertence ao último, não ao app. Toda comparação usa o mesmo perfil, e totais originais versus reavaliação ficam identificados.

## Extensibilidade exigida na entrega inicial

F0 deve estabelecer catálogo registrado de métricas e modelos de cálculo. Uma variável nova precisa declarar:

1. ID estável, versão, rótulo/descrição em português e unidade.
2. Escopo: perna, evento de travessia, parada, ponto/unidade, circuito ou rota.
3. Modelo que a produz, parâmetros, fonte e qualidade; dependências de dados e outras métricas.
4. Regra de agregação e dependências, incluindo indicação de agregado/componente para evitar dupla contagem.
5. Disponibilidade e motivo de ausência, além de como pode ser utilizada no objetivo: custo local, avaliação completa ou somente diagnóstico.

Descritores e funções são registrados em código; configuração e valores são serializáveis. Não introduzir execução de código vindo de JSON, marketplace de plugins nem editor arbitrário de expressões. Novos cálculos ainda exigem implementação/testes pelo desenvolvedor; depois de registrados, aparecem no editor e percorrem o pipeline comum sem alterar cada receita.

Preservar campos canônicos existentes por compatibilidade, mas permitir valores adicionais validados por descritor. Evitar listas independentes dos nove termos no validador, editor, Worker e exportador. F0 resolve o catálogo; D2 usa o objetivo comum; E1/E2 transportam valores e versões; F/G apresentam descritores. Não aceitar número de chave desconhecida como métrica válida só por ser finito.

Um modelo aditivo novo não exige mudar cada algoritmo. Modelo que dependa de histórico/estado, ou altere busca de caminhos, pode exigir executor específico e capacidades explícitas; nunca declarar otimização suportada só porque o score final foi calculado.

## Ativar e desativar com segurança

Local de edição corrigido pelo mantenedor: os termos pertencem à fórmula própria de cada receita e são ativados/desativados em Personalizar Receita. O painel comum Ajustar pesos da avaliação não altera esses termos. Ver [contrato de entidades e comparação](08-receitas-formulas-e-avaliacao.md), que complementa as fronteiras a seguir.

Cada termo da fórmula tem controle explícito de ativação e peso preservado. Desativar conserva o valor configurado; reativar o restaura. Ausência do campo em fórmula legada migra para ativo, preservando peso zero como contribuição nula.

Há três decisões diferentes:

- **Modelo de cálculo ativo:** produz a métrica segundo parâmetros e fontes; desativado/não implementado fica “não modelado”.
- **Termo ativo na fórmula:** participa do score quando tem peso não zero; desligá-lo não apaga a métrica dos diagnósticos nem muda a contabilidade física.
- **Restrição operacional ativa:** limita viabilidade; desligar um termo de score não desliga raio, cobertura ou limite de caminhada.

Termo ativo que exige métrica indisponível impede avaliação/execução compatível, com motivo; não vira zero. Termo inativo não exige essa métrica. Resultado já calculado permanece imutável: reavaliar cria avaliação vinculada, executar cria rodada.

Tempo total modelado continua visível mesmo quando o objetivo ignora atendimento/parada. Se parcela necessária não foi modelada, mostrar escopo do total e causa da omissão; não chamá-lo de duração operacional completa. Para comparação com app legado, total significa explicitamente veículo + caminhada + atendimento.

## Exemplo de extensão futura: sinais

Modelar espera a partir de eventos de passagem no caminho escolhido: quantidade de passagens × atraso médio configurado, ou soma de atrasos por evento quando disponíveis. Fonte dos sinais, cobertura, direção e hipótese de atraso ficam registradas.

Passar duas vezes pelo mesmo sinal conta duas passagens; o mesmo cruzamento listado por duas arestas adjacentes não conta duas vezes na mesma passagem. Sem dados de sinais não se conclui que há zero sinais.

`trafficSignalWaitSeconds` pode ser componente de `waitSeconds`. Somar os dois como se fossem custos independentes duplica espera: catálogo deve registrar relação e bloquear sobreposição no preset de tempo; fórmula experimental que deliberadamente queira penalização extra exige indicação explícita. O mesmo vale para total de caminhada versus rede/acesso e tempo total versus componentes.

Se o provedor já incorpora espera no tempo veicular, separar sua decomposição ou não adicionar a mesma parcela novamente. Otimizar caminho com sinais pode exigir novo perfil/provedor; apenas reavaliar caminho escolhido por distância deve ser declarado como tal.

Não implementar coleta de sinais ou trânsito nesta entrega. Demonstrar a extensão com métrica de teste, calculador determinístico e grafo sintético, sem fake de funcionalidade no catálogo de produção.

## Fatias e aceites

### Direção confirmada na validação da primeira fatia

Tempo operacional modelado será o objetivo padrão de novas configurações, com peso 1 para cada componente não sobreposto: menor duração estimada é a preferência inicial. Não migrar silenciosamente rodadas antigas nem fórmulas salvas. O peso é distinto dos parâmetros que produzem a métrica: 30 s de base por unidade e 10 s por pacote adicional são parâmetros do modelo de atendimento; peso 1 contabiliza integralmente o total produzido. Com dois pacotes na mesma unidade, esse perfil dá 40 s; com duas unidades, 60 s. Valores são exemplos configuráveis, não constantes obrigatórias.

O preset de distância deve oferecer distância veicular obrigatória e distância total a pé opcional. F0 declara termo obrigatório e valida tentativas de desativá-lo/removê-lo/neutralizá-lo com peso zero nesse preset; F fornece alternância explícita dos termos opcionais sem exigir digitar zero e conserva o peso ao reativar. A obrigatoriedade pertence ao contrato desse preset, não a toda fórmula experimental. Distância a pé deve incluir rede e acesso sem duplicação; disponibilidade e uso efetivo na busca dependem das capacidades da receita. Fórmula em metros aceita parcelas de distância; tempo ou outras grandezas só entram mediante conversão dimensional declarada para um objetivo de custo, nunca por soma implícita de unidades.

Os três botões atuais são apenas atalhos de presets, não um limite arquitetural. Deve ser possível registrar novas fórmulas e modelos em código, inclusive custo misto de tempo/distância e penalidades de restrições flexíveis. Restrições rígidas continuam fora do score. Nem todo modelo futuro será uma soma de arestas: descritor e capacidades declaram avaliação completa, estado necessário ou incompatibilidade. Sem execução de código recebido em JSON e sem promessa de suporte universal automático. C2 produz atendimento configurável por unidade/pacotes; F0 define registro e dimensões; D2a/D2b consomem o objetivo comum; F expõe catálogo, ajuda e configuração.

Critérios adicionais: preset novo de tempo é selecionado por padrão sem reescrever histórico; metros com caminhada opcional preserva distância veicular ativa; alternância preserva peso; fórmula adicional registrada aparece no editor sem quarto botão codificado; custo misto declara conversões; fixture de 30 s + 10 s adicionais distingue uma unidade com dois pacotes de duas unidades. Estes são aceites futuros, não capacidades entregues na fatia A.

- C1/C2: dados de atendimento, compatibilidade do app, parcelas por grupo e totais acumulados reconciliáveis.
- F0: catálogo extensível, valores, dependências, campo de ativação e validação de sobreposição.
- D2a/D2b: consumir objetivo comum com termos ativos e capacidades reais.
- E1/E2a: persistir e transportar ativação, pesos, parâmetros e versões sem perdas.
- F/G: alternância explícita por termo, contribuição e diagnósticos separados; inspecionar parcela da parada e acumulado sem confundir parcial com solução completa.

Aceites adicionais em `05-validacao.md`: alternar sem perder peso; adicionar métrica por registro e calculador sem editar cada receita; compatibilidade 150/240 s; prevenção de dupla contagem. Os testes são propostos, ainda não executados.

Proporcionalidade: o pedido reforça extensão de variáveis e comparação com agrupamento manual já existente. Acrescentam-se contratos e testes às fatias planejadas; não se cria nova plataforma nem se antecipa implementação de tráfego/clima.
