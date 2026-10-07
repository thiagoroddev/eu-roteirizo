# Entradas, estudo do raciocínio humano e aplicação no produto

Este documento incorpora o esclarecimento do mantenedor ao planejamento. Define comportamento desejado; não afirma que todos esses fluxos já estejam implementados ou validados no código atual.

## Três entradas de primeira classe

| Entrada | O que preservar | O que as receitas devem poder fazer |
|---|---|---|
| Romaneio bruto, sem tratamento prévio pelo usuário | Linhas, pacotes, pontos normalizados, ordem e diagnóstico de importação | Produzir soluções completas individuais ou agrupadas conforme a modalidade de cada receita, sem roteiro humano |
| JSON humano completo | Universo, grupos, âncoras, ordem, parâmetros e eventuais decisões explícitas | Gerar soluções próprias para o mesmo universo e comparar com a referência preservada |
| JSON humano incompleto | Universo conhecido, parte planejada, pontos não atribuídos e lacunas da fonte | Resolver autonomamente o universo inteiro e estudar/comparar o recorte humano sem inventar decisões faltantes |

“Bruto” significa que não se exige limpeza, agrupamento ou montagem manual anterior. A importação ainda precisa normalizar e validar. Falta de coordenadas, inconsistência de pacotes ou geometria inválida deve gerar diagnóstico visível e tratamento explícito; não fabricar localização nem declarar solução completa após descartar entregas silenciosamente. Ausência de solução humana nunca é erro de importação.

## Universo de entregas separado da solução humana

Modelo mínimo:

- `Scenario.deliveries`: universo conhecido, independente das paradas humanas.
- `HumanRouteReference`: paradas, ordem, âncoras e configuração exatamente como exportadas; proveniência do arquivo.
- `ReferenceCoverage`: pontos atribuídos/não atribuídos, cobertura de pacotes e informação `complete`, `partial` ou `unknown` relativa ao universo declarado. Marcar separadamente se o universo da fonte é completo ou desconhecido.
- `ComparisonScope`: IDs do universo selecionado, modalidade, extremos e pressupostos usados; precisa ser idêntico entre resultados que disputam um ranking.

Reconciliar `rows`, `points` e `route.stops` quando existirem. Pacotes, pontos e referências inválidas precisam de diagnóstico, sem sobrescrever fontes divergentes. Se o JSON só contiver um recorte e não permitir determinar o romaneio inteiro, manter universo desconhecido e oferecer associação explícita ao romaneio bruto. Não usar proximidade geográfica para concluir que dois pacotes são a mesma entrega.

Exemplo sintético: arquivo contém 51 pontos e 65 pacotes, mas o usuário planejou apenas 20 pontos. Importar os 51 pontos como cenário, manter os 20 na referência e os 31 como não planejados. Cada receita geradora recebe os 51 pontos. Não anexar 31 paradas unitárias ao roteiro humano e chamar o resultado de referência original. Esse exemplo não descreve o JSON real analisado, cuja cobertura era completa.

Também aceitar JSON com universo conhecido e nenhuma parada montada. Referência vazia é material válido de entrada, sem score de solução completa. “Planejado” não significa “entregue”: estado de execução de uma entrega e estado de planejamento não podem ser confundidos.

## Comparações honestas com soluções parciais

Oferecer dois contextos explícitos:

1. **Romaneio completo:** algoritmos resolvem todo o universo; a referência humana parcial aparece com cobertura e métricas parciais para inspeção, sem disputar o vencedor de cobertura completa.
2. **Recorte de estudo:** criar cenário derivado com exatamente os pontos do recorte humano e extremos/pressupostos explícitos; executar novamente as receitas sobre esse mesmo conjunto. Não recortar apenas os números de uma rota maior, pois as conexões mudam.

Uma referência parcial pode ser estruturalmente válida e informativa. Uma tentativa de algoritmo interrompida também pode ser inspecionada, mas nenhuma das duas vence o ranking do romaneio completo. Não comparar scores por pacote como atalho para igualar coberturas distintas: custo de conexões não é proporcional à quantidade de pacotes.

Completar uma solução humana preservando escolhas, travar alguns grupos ou usar sua ordem como semente são modos distintos de geração assistida, para extensão posterior. O padrão da comparação autônoma não incorpora decisões humanas ocultamente. Um modo futuro assistido deve identificar quais decisões ficaram travadas e quais foram geradas.

## Todas as receitas geram soluções próprias

O catálogo deve distinguir **receitas geradoras** e **referências importadas de estudo**. Toda receita geradora recebe o cenário normalizado e produz sua solução sem depender de grupos, âncoras ou ordem otimizados pelo humano. Isso se aplica às receitas de agrupamento: seu estágio precisa gerar os grupos a partir do bruto.

Cada receita declara sua modalidade e capacidades. Não é necessário obrigar um algoritmo historicamente individual a realizar todos os agrupamentos. Para reutilizar um sequenciador, compor versões explícitas “individual”, “agrupamento antes”, “agrupamento depois” ou “agrupamento revisável”, conforme os estágios implementados. Uma referência importada de grupos humanos é material de comparação, não substitui uma receita autônoma agrupada.

O contrato do laboratório suporta a evolução de todos esses tipos. A primeira entrega implementa individual e agrupamento inicial; agrupamento posterior e revisável permanecem fatias futuras do mesmo objetivo, não exclusões permanentes do catálogo.

## Transformar raciocínio humano em receita

Fluxo de estudo: observar diferenças → registrar hipótese com caso e contraponto → traduzir hipótese em regra/estágio/objetivo parametrizado → criar receita versionada → executar sem referência humana → comparar em casos distintos dos usados na criação.

Preservar anotações humanas explícitas, como “preferi caminhar este trecho”, quando fornecidas. Ordem e proximidade, isoladamente, não comprovam intenção: uma explicação inferida deve ser marcada como hipótese. Não afirmar que o algoritmo aprendeu o raciocínio do usuário só por reproduzir sua sequência.

Hipóteses possíveis: evitar retorno veicular caro usando caminhada, preferir determinado padrão de agrupamento, limitar circuito ou preservar ordem local. O experimento identifica quais escolhas reproduziu e a que custo, além de distância/tempo totais. Não exigir aprendizado de máquina nesta etapa; receitas determinísticas parametrizadas são uma forma válida de testar hipóteses.

Não codificar endereços, rastreios ou IDs do romaneio real como regras da nova receita. Separar casos de desenvolvimento e validação para evitar escolher um vencedor que apenas reproduz o exemplo utilizado para construí-lo.

## Parâmetros configuráveis e extensões de contexto

O contrato extensível e a ativação explícita de termos fazem parte da entrega inicial, conforme [parcelas operacionais e extensibilidade](07-parcelas-e-extensibilidade.md). A implementação de dados/modelos de sinais e clima permanece posterior; preparar o catálogo agora é obrigatório.

Raio, distância de caminhada, limite de circuito, capacidade, velocidades, tempos e pesos possuem defaults, unidades, domínio válido e versão. As configurações efetivas são editáveis, persistidas e enviadas igualmente ao Worker e CLI. Presets são pontos de partida que podem ser duplicados/editados. Só invariantes de integridade e restrições técnicas justificadas permanecem obrigatórios; nenhum valor operacional demonstrativo vira constante universal.

Um limite escolhido pelo usuário é respeitado naquela execução. “Configurável” não significa ignorar o limite para obter score melhor. Mudança de limites caracteriza outra configuração e pode exigir comparação de sensibilidade, em vez de ranking controlado.

Depois do núcleo funcional, acrescentar espera em sinais, velocidades por classe de via, chuva e outros fatores. Cada extensão deverá indicar fonte, disponibilidade, unidade, escopo e como afeta condução/caminhada/espera, sem dupla contagem. Não criar controles que salvam valores ignorados pelo executor. Enquanto ausentes, mostrar “não modelado”; zero só é permitido como hipótese explícita do perfil, sem alegar medição.

Essa evolução pode exigir revisão do provedor de caminhos além da fórmula: pontuar tempo depois não garante que o caminho selecionado por distância seja o mais rápido. Registrar perfil viário e objetivo de rota separadamente. Reservar extensão em pressupostos/perfis versionados, sem implementar clima/tráfego ou dependências externas agora.

## Dois candidatos para aplicação no produto

Manter melhor solução válida individual e melhor solução válida agrupada por experimento, com fórmula, limites e qualidade dos dados visíveis. É possível comparar modalidades por um objetivo operacional comum, mas isso não apaga os vencedores de cada modalidade nem permite misturar segundos com metros.

Selecionar receitas para produção com corpus de casos e avaliação humana, considerando cobertura, custo, tempo de cálculo, estabilidade e editabilidade. “Vencedor” significa melhor entre alternativas avaliadas no regime declarado, não ótimo matemático nem vencedor universal de todos os bairros e condições. Se não houver solução elegível numa modalidade, seu vencedor é ausente com motivo.

A promoção para o app é uma tarefa própria: adaptador do contrato de saída, testes de integração, desempenho em dispositivo e preservação da edição. Não importar diretamente módulos experimentais nem ativar automaticamente o vencedor de uma rodada no produto.

## Relação com desenho e edição manual

Agrupamento manual e estatísticas durante a criação de paradas já existem no app normal, confirmados em estimates.ts e MapPage.tsx. O laboratório deve representar essas parcelas e preservar a semântica do atendimento. O escopo futuro abaixo se refere às extensões de desenho/edição e integração de receitas, não à criação inicial de agrupamento manual.

O app tem como diferencial o usuário desenhar seu percurso, optar pelo agrupamento automático ao longo desse percurso e editar o resultado. Roteirização automática individual/agrupada será uma alternativa complementar a esse fluxo, não sua substituição.

O modelo de saída precisa conservar membros, pacotes, âncoras, ordem e proveniência para permitir futuras operações de mover âncora, transferir entrega, unir/dividir grupo e reordenar. Um percurso desenhado é escolha explícita: o agrupamento assistido não deve substituí-lo por outra rota otimizada sem ação do usuário. Geometria desenhada e caminho viário calculado são dados distintos quando disponíveis.

Esta entrega não implementa desenho/edição no app. Preserva os dados necessários e registra o contrato de integração futura. Exportações atuais podem não conter o desenho ou sua justificativa; não reconstruí-los como se fossem observados.

Proporcionalidade: o esclarecimento pede preservar a função experimental e o destino do laboratório. Acrescentam-se contratos de cobertura, recorte e seleção por modalidade, com critérios e arquivos nas fatias existentes. Detalhes de clima/tráfego, geração assistida e editor manual continuam etapas posteriores identificadas.
