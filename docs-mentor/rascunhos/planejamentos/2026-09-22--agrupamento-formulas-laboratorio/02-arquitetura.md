# Arquitetura proposta e análise de impacto

Revisão posterior: [caminhada obrigatória e adaptação](09-caminhada-obrigatoria-e-adaptacao.md). Individual/adaptado/nativo compartilham avaliação física; capacidade agrupada é da receita completa, não do algoritmo-base. C3 define adaptação antes de D1. Fórmula que omite caminhada fica fora da candidatura operacional, sem desligar métricas físicas.

## Modelo e invariantes

Nome do problema: roteirização combinada de veículo e caminhada, com seleção de paradas e agrupamento sob restrições. O primeiro recorte utiliza decomposição **cluster-first, route-second**. A busca conjunta pertence à família de problemas de localização e roteamento; não é apenas TSP sobre coordenadas substitutas.

```text
Pontos/pacotes originais imutáveis
    → projeções e provedores de veículo/caminhada
    → agrupamento inicial opcional (partição completa)
    → sequenciamento e refinamento das paradas
    → avaliação independente de veículo + circuitos + atendimento
    → validação → ranking por coorte → mapa/relatório
```

Contratos mínimos propostos, a consolidar na primeira fatia de domínio:

| Contrato | Conteúdo e responsabilidade |
|---|---|
| `Scenario` | Universo conhecido de entregas/pacotes imutáveis, ordem e origem da fonte; referência humana opcional separada, com cobertura completa/parcial/desconhecida |
| `LabStop` | `id`, `deliveryIds`, `anchor`, ordem interna, circuito fechado a pé, origem/versão e qualidade dos caminhos |
| `GroupedSolution` | Lista de paradas, `stopSequence`, partição e assinatura; sequência expandida de entregas apenas como derivação |
| `GroupingConfig` | Modo, estratégia/versão e parâmetros validados; inicialmente `none`, automático antes da rota e grupos humanos fixos |
| `RecipeConfig` | ID de configuração, versão, IDs/versões dos estágios, parâmetros, fórmula e orçamento. Serializável, sem função |
| `OperationalAssumptions` | Velocidades, serviço por ponto, adicional por pacote, custo por parada e política de espera/acesso |
| `MetricCatalog` | Chave, unidade de entrada, escopo, disponibilidade e metadados de tradução |
| `LabRunAttempt` | Estado de execução separado de validade, plano agrupado, métricas, decomposição, proveniência e diagnóstico |

O catálogo inclui ainda modelo produtor/versão, dependências, agregação e relações entre componente/total. A entrega inicial deve permitir registrar métrica nova e ativar/desativar seu termo sem reescrever cada receita. Contrato e fronteiras de atendimento/parada/trânsito estão em [parcelas operacionais e extensibilidade](07-parcelas-e-extensibilidade.md).

Não criar um segundo conjunto concorrente de resultados: evoluir `core/manifest.ts`, usado efetivamente pelo runner, e alinhar os tipos antigos de `core/types.ts` usados por consumidores.

Invariantes de uma solução completa: cada entrega do universo selecionado exatamente uma vez; mesmos IDs de pacotes e vínculos; nenhuma parada vazia; nenhuma entrega desconhecida/duplicada; âncora não é nova entrega; pacote não é sinônimo de ponto; início/fim externos não contam como atendimento; geometria, métricas, score e relatório vêm da mesma solução. Uma referência humana parcial é entrada válida de estudo: seus pontos não planejados são preservados, sem criar paradas humanas fictícias. Sua cobertura é independente de validade estrutural e do estado de execução; detalhes em `06-entradas-estudo-e-promocao.md`.

## Agrupamento inicial reutilizável

V1 sugerida: agrupador guloso determinístico com âncoras candidatas nas projeções das entregas. Não usar centroide que possa cair dentro de prédio/lago. Preservar quatro âncoras humanas explícitas no modo de referência; não reinterpretá-las como defaults.

Procedimento: gerar vizinhos por raio espacial; testar inserções em circuito pedestre ancorado e fechado; aceitar somente candidatos que respeitem os limites; escolher grupo por maior cobertura viável, depois menor caminhada e desempate por ID estável; remover membros atribuídos e repetir. Casos isolados permanecem unitários. A escolha gulosa não promete melhor partição global. Circuito interno começa pela inserção de menor custo sobre a rede, com retorno à âncora e desempate estável; não usar ida e volta independente a cada ponto se um circuito comum já foi calculado.

Recalcular o circuito após cada inclusão. Um raio entre vizinhos não limita o grupo inteiro: no caso A perto de B e B perto de C, C ainda deve respeitar a âncora e o circuito. Não aplicar fechamento transitivo/DBSCAN como prova de viabilidade.

Parâmetros distintos: `searchRadiusMeters` (triagem espacial), `maxWalkFromStopMeters` (acesso pela rede desde a âncora), `maxLoopStreetMeters` (circuito viário), `maxTotalWalkMeters` (circuito + acessos do grupo), `maxDeliveriesPerStop` e `maxPackagesPerStop` opcionais. Limite geral de caminhada da rota, se implementado, terá outro nome. Validar positivos/inteiros conforme campo, valores finitos e significado de ausente; zero não significa ilimitado implicitamente.

Perfil histórico r60/c120: raio 60 m e circuito na rede de 120 m, com acessos estimados explicitamente separados. É uma opção identificada, não default calibrado. Os raios humanos observados de 30–50 m também não bastam para inferir limites de circuito. Todos esses valores são editáveis e persistidos por configuração, inclusive em variantes da mesma receita. Padrões iniciais podem ser propostos, mas não viram restrições imutáveis. Limites opcionais devem admitir ausência explícita quando o modelo permitir; orçamento computacional é separado de limite operacional. O agrupador respeita os limites escolhidos naquela execução. Não há varredura automática de parâmetros nesta entrega.

## Custos internos, acesso e extremos

Veículo percorre âncoras. Entregador sai da âncora, visita os membros e retorna à mesma âncora inclusive na última parada de rota veicular aberta. Acesso fora da rede deve ter política explícita de ida/volta: nova versão pode modelar duas vezes a distância pino–projeção por visita; legado conserva sua semântica identificada. Não dobrar valores legados sem saber se já representam ida e volta.

Rede pedestre derivada deve carregar `derived-from-vehicle-not-certified`; caminho sem conexão não ganha distância zero. Fontes `network`, `estimated` e `unavailable` precisam ser preservadas até mapa/relatório. Modo com estimativas fica separado do ranking estrito. Não aceitar um limite rígido de caminhada como comprovado usando haversine.

Extremos por entrega fixa na V1: manter essas entregas em paradas unitárias, evitando redefinir “primeira entrega” como “qualquer membro do primeiro grupo”. Grupos humanos que violem essa política são incompatíveis com o experimento; não os desfazer silenciosamente. Coordenadas externas permanecem fora da partição. Retorno fecha no início físico, sem atender o primeiro ponto duas vezes. Normalizar a representação de rota circular e testar a divergência atual de início/fim fixos iguais antes de alterar sua semântica.

## Fórmula e algoritmo

Contrato de propriedade atualizado: [receitas, fórmulas próprias e avaliação comum](08-receitas-formulas-e-avaliacao.md). RecipeConfig possui sua fórmula de objetivo, isolada e versionada; o laboratório possui outra fórmula/perfil para comparar soluções. Nas descrições de busca abaixo, “fórmula” significa objetivo da receita. A régua comum nunca sobrescreve objetivos locais, e scores próprios com pesos distintos não formam ranking comum.

Pré-agrupamento geométrico fixo é independente da fórmula. O avaliador soma custos internos uma vez e pernas veiculares uma vez. As novas variantes de algoritmos devem usar custo compatível com a fórmula; construtores trabalham com custo de arco/proposta parcial bem definido, refinadores com avaliação completa da solução. Não passar uma rota parcial pelo validador de cobertura completa para pontuar cada candidato.

Para a família linear proposta, custos internos de uma partição fixa são constantes no sequenciamento. O custo de arco agrega distância e tempo veiculares ponderados. Inserção inclui conexões dos extremos; 2-opt dirigido reavalia também arcos invertidos. Testar equivalência do custo usado na busca com o score completo nas soluções válidas. Havendo novos termos dependentes de ordem, desabilitar atalho até provar equivalência.

Versões históricas permanecem identificadas. Referência SPIKE-003 não suporta agrupamento e não otimiza fórmula arbitrária. Isso não impede executá-la sobre romaneio bruto em sua modalidade individual compatível; a solução humana nunca é dependência obrigatória dos geradores. Construtores reutilizáveis podem integrar várias composições de agrupamento. Ordem importada agrupada ganha identidade derivada: ordenar grupos pela menor posição importada de seus membros, mostrando que a expansão pode mudar a ordem original. Não chamá-la de percurso humano observado.

## Extensão posterior

`afterRouting`: agrupar blocos da ordem construída, recalcular âncoras/pernas e revalidar objetivo completo. Pode compor com mais de um construtor. Comparar antes/depois e conservar a solução anterior se o contrato exigir não piora.

`duringSearch`: solver/refinador capaz de `merge`, `split`, transferência de membro e, depois, troca de âncora. Cada movimento respeita cobertura, extremos e limites, sendo aceito pelo objetivo comum. Nesse caso, peso de parada influencia a partição. Exige orçamento e trilha de decisões próprios. `beforeAndAfter` só deve ficar disponível depois de implementados ambos os estágios.

## Alternativas profissionais e custo de oportunidade

| Alternativa | Atende? Vantagem e limite | Custo relativo |
|---|---|---|
| Cluster-first, route-second com composição | Atende primeira entrega e reutiliza algoritmos; partição fixa limita qualidade global | G por fatias; recomendada |
| Route-first, cluster-second com particionamento da sequência | Atende agrupamento posterior e preserva ordem de referência; depende de sequência que pode dificultar bons grupos | G adicional; segunda etapa |
| Otimização conjunta de agrupamento/âncora/rota | Trata efeito real dos pesos na partição; espaço de busca e explicabilidade maiores | XG; dividir e medir depois |

Ferramentas verificadas em fontes primárias:

- [OR-Tools](https://github.com/google/or-tools), Apache-2.0, C++ com interfaces Python/Java/C#: resolve TSP/VRP e restrições. Usá-lo como comparador externo pode economizar, por estimativa de engenharia, 1–3 semanas de heurísticas/benchmark. Ainda faltariam grupos caminháveis, integração, UI e explicação por etapa. Não adotar runtime novo no navegador nesta fatia; não descartar seu uso offline futuro.
- [VROOM](https://github.com/VROOM-Project/vroom), BSD-2-Clause, motor C++ para VRP: útil para ordenar visitas com matrizes. Estimativa de 1–2 semanas poupadas em otimização padrão; permaneceriam agrupamento veículo/caminhada, execução local compatível e trilha. Não é substituto direto do modelo proposto.
- [PyVRP](https://pyvrp.org/), [licença MIT](https://github.com/PyVRP/PyVRP/blob/main/pyproject.toml): candidato a referência externa de VRP. Estimativa de 1–3 semanas poupadas num comparador avançado; exige ambiente Python e tradução do domínio. Não resolve sozinho os circuitos internos e a seleção das paradas.

As estimativas não são medições nem são somáveis. Não afirmar que qualquer solver dê ótimo automaticamente. Não há dependência nova proposta. Reavaliar alternativas quando a busca conjunta demonstrar custo/qualidade insuficientes; preferência por browser local não elimina comparadores offline.

## Impacto, reversibilidade e risco remanescente

Alcance: núcleo, fórmulas, provedores, algoritmos, importação, Worker/CLI, armazenamento e componentes do laboratório. Produto público continua isolado; reaproveitar funções existentes de `src/` sem alterar seu comportamento.

Persistência versionada permite ler v1 e escrever v2, preservando o original. Resultados antigos sem grupos ou proveniência são “legado”, não ganham caminhada zero inferida. Não reescrever registros antigos em lote. Cache inclui malha/perfis, projeção, grupos, extremos e pressupostos; resultados armazenados não devem mudar ao editar controles.

Riscos que permanecem: qualidade da malha pedestre, aproximação de acesso, tempos não calibrados, grupos gulosos subótimos e simplificação de orientação entre pernas. Dono proposto: mantenedor do laboratório. Gatilho de revisão: discrepância observada no roteiro real ou adoção no produto. Custo futuro provável M/G para dados/tempos e G/XG para busca conjunta; registrar dívida formal após aceite, sem alegar que já foi aceita.
