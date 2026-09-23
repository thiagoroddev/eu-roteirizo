# D1 — Agrupamento inicial reutilizável

Tipo RF; Strict; esforço humano M / IA G. Revisão aprovada: depende de C3/TASK-RF-074 (que depende de C2/F0), conforme `../09-caminhada-obrigatoria-e-adaptacao.md`. CA03, CA05, CA11–12, CA23, CA29.

## Resultado

Produzir partição completa a partir do romaneio bruto, com parâmetros editáveis, membros preservados e circuitos verificáveis. O mesmo estágio pode anteceder qualquer sequenciador que aceite paradas.

É o agrupador usado pelo card 3 na composição adaptada; C3 resolve essa composição e preserva o universo. Não aplicar pré-agrupamento à receita nativa implicitamente. Toda inclusão testa caminhada e limites pelo avaliador C2, inclusive singleton; a heurística de cobertura/caminhada fica explícita, sem alegar ótimo global. Grupo pronto não é pseudoentrega e não elimina atendimento. Testar que custo pedestre variável é consultado antes da aceitação, não apenas no relatório final.

## Arquivos

- [novo] `grouping/preRouting.ts` e teste: construção determinística de grupos.
- `core/grouping.ts` e teste: resolução de modo, configuração e resultado.
- `core/recipe.ts`: consumir configuração serializável definida em F0/C3, sem outro contrato.
- `core/registry.ts` e teste: registrar agrupador e composição pelas capacidades entregues em C3.

## Sequência

1. Implementar modo individual como partição de singletons. Modo humano é referência importada, potencialmente parcial, não gerador completo.
2. Implementar algoritmo determinístico da arquitetura: candidatos a âncora nas projeções dos membros, ordem de candidatos/desempate estável, inclusão somente após checar raio e circuito completo. Preservar coordenada original e projeção, sem centroides fictícios.
3. Preservar limites distintos da arquitetura: searchRadiusMeters é triagem geográfica entre âncora e ponto original; maxWalkFromStopMeters limita caminho pela rede desde a âncora; maxLoopStreetMeters limita circuito na rede; maxTotalWalkMeters limita circuito mais acessos. Capacidades opcionais de pontos/pacotes são separadas. Proximidade transitiva A–B–C não prova raio de A até C.
4. Reavaliar circuito a cada inclusão. Se um candidato falhar, tentar alternativas previstas e manter o ponto em outra parada válida. Singleton também passa por limites; não declarar solução válida quando nem esse atendimento for viável.
5. Valores de raio/caminhada são números configuráveis com unidades. Na V1, raio ativo é positivo; ausência de limite opcional é explícita e zero não significa ilimitado. Rejeitar negativos/não finitos. Nenhum máximo arbitrário embutido; limites de recurso são outro contrato.
6. Fixar entregas usadas como extremos em singleton. Não buscar vaga de estacionamento. Âncora humana explícita é conservada quando se avalia referência.
7. Guardar assinatura da partição, configuração, motivos de exclusão e custos internos. Não escolher grupos pelo score ainda: variantes que otimizam composição ficam para evolução posterior.
8. Declarar receita composta como estágio de agrupamento + sequenciador/refinador + objetivo + pressupostos; nenhuma função deve ser serializada. Versões históricas mantêm capacidades reais.
9. Receber orçamento/sinal desde a primeira versão e consumir operações nos loops de candidatos/circuitos. Selecionar grupo por maior cobertura viável, depois menor caminhada e ID estável, conforme arquitetura; circuito interno usa inserção de menor custo. E2b acrescenta cessão em blocos, sem mudar a ordem lógica das escolhas.

## Aceites

- `preRouting.test.ts > cadeia próxima não viola raio máximo da âncora`.
- `preRouting.test.ts > circuito longo rejeita membro mesmo dentro do raio`.
- `preRouting.test.ts > conserva cada ponto e pacote exatamente uma vez sem referência humana`.
- `grouping.test.ts > valores fora dos presets permanecem efetivos`.
- `registry.test.ts > referência histórica não aceita agrupamento que não executa`.

Manual: executar bruto individual e com dois raios diferentes; conferir membros, extremos e assinatura. Não exigir mesma quantidade de grupos da solução humana.

Risco de custo combinatório: construção gulosa limitada por orçamento, sem promessa de ótimo. Alternativas e comparadores externos estão no plano de arquitetura. Sem dependências novas. Proporcionalidade: um agrupador reutilizável evita duplicar a mesma lógica em cada receita. Reversão seleciona modo individual e conserva grupos já salvos como resultados identificados.
