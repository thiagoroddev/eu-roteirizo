# TASK-RF-100 · Corrigir extremidades e códigos de status na ponte OR-Tools

<!-- mentor:plano:inicio -->

## Objetivo

Corrigir somente os defeitos B01 e B02 já reproduzidos por oráculos independentes em TASK-BG-075. A resposta do bridge deve preservar entregas de início/destino e representar todos os arcos dirigidos efetivamente percorridos; os status devem refletir a enumeração real da versão instalada do OR-Tools. Não alterar objetivo, fórmula, estratégia, agrupamento ou ranking.

## Escopo e arquivos

- `providers/ortoolsServer.py`: extrair toda a rota incluindo destino terminal; somar os arcos dirigidos da origem até o terminal, incluindo o arco de retorno quando `endIndex === startIndex`; contar serviço por entrega uma vez, sem somar serviço artificial a âncora externa de custo zero. Resolver nomes do enum `RoutingSearchStatus` da versão instalada e mapear a semântica canônica.
- Novo `providers/ortoolsServer.test.ts`: casos sintéticos mínimos executados contra a função Python real, sem rede ou OSM.
- `spikes/ortools/contracts.ts` e `algorithms/ortoolsRecipe.ts`: refletir status parcial sem descartá-lo como falha nem afirmar ótimo; atualizar somente consumidores necessários.
- `algorithms/ortoolsRecipe.test.ts` e testes de contrato existentes: validar o consumo e preservar falhas/timeout.
- `README.md`: documentar semântica de extremos, custo e status.
- `.mentor-saidas/routing-lab/TASK-RF-100/`: preservar casos e hashes da reprodução.

## Critérios de aceite

1. Início e destino fixos: sequência contém todas as entregas uma vez, incluindo o destino; custo veicular é a soma independente de cada arco até o destino.
2. Retorno à origem: sequência não repete a origem como segunda entrega, mas custo inclui o arco terminal de volta. Serviço de uma entrega inicial é contado uma vez; âncora externa de serviço zero não adiciona custo.
3. Os códigos 0–7 têm nomes crus iguais ao enum OR-Tools instalado. `SUCCESS`, parcial, timeout, falha, inviável e não iniciado têm classificação explícita e não intercambiável; partial preserva solução viável e marca o orçamento de busca como esgotado.
4. Contrato HTTP e diário existentes permanecem compatíveis; solução viável não passa a ser rotulada como ótima sem o status correspondente.

## Testes

- `providers/ortoolsServer.test.ts`: matriz assimétrica reproduz B01 para destino fixo e ciclo de retorno; controles de cobertura e soma de custos.
- O mesmo teste consulta o enum da instalação e compara todos os códigos 0–7 aos nomes esperados, incluindo `ROUTING_PARTIAL_SUCCESS_LOCAL_OPTIMUM_NOT_REACHED` e `ROUTING_OPTIMAL`.
- `algorithms/ortoolsRecipe.test.ts`, `providers/ortoolsClient.test.ts` e `node/run.test.ts`: estado parcial, sucesso, timeout, erro e eventos.
- Rodar typecheck, lint, suíte completa e build com OR-Tools local configurado. Nenhum serviço de mapas ou rede externa é necessário.

## Alternativas, decisões e limites

Corrigir o adaptador atual é menor e mais verificável que substituir solver ou recalcular resultado na UI. A direção dos custos é preservada. Valores de serviço ficam separados do custo veicular. O status cru e a versão do solver permanecem na resposta para auditoria.

B03 (objetivo/fórmula), R02 (contadores/orçamento), snapshots/matching, matriz assíncrona, segurança da ponte, Worker/Overpass e testes de propriedades ficam fora desta fatia. O smoke usa somente matrizes e IDs sintéticos; endereços, números e IDs geográficos não recebem redação generalizada neste projeto, e os testes não contêm dados associados a pessoas.

<!-- mentor:plano:fim -->

## Desfecho e Validação Real

A ponte OR-Tools agora preserva o destino fixo na sequência, soma o arco terminal inclusive no retorno à origem e conta o serviço de cada entrega fixa uma vez. Os nomes dos status 0–7 vêm do enum instalado; solução parcial segue utilizável, mas marca o orçamento de busca esgotado e não é descrita como ótima. Só `ROUTING_OPTIMAL` recebe o status canônico `OPTIMAL`. A trilha individual agora diz “sequência retornada”, sem sugerir que uma busca parcial terminou de otimizar.

Os oráculos sintéticos independentes confirmaram: início/destino fixos `a,b,c`, veículo 2, serviço 60, total 62; retorno `a,b,c` sem duplicar a origem, veículo 12 incluindo `c→a`, serviço 60, total 72; âncora externa de serviço zero, veículo 2, serviço 50, total 52. Os nomes crus/canônicos dos oito status foram comparados ao enum da instalação OR-Tools 9.15.6755. A evidência e os hashes estão em `.mentor-saidas/routing-lab/TASK-RF-100/`.

O gate vermelho foi registrado antes da correção. Na árvore final passaram o gate completo `npm run test` (**2.025 testes em 173 arquivos**), typecheck, lint e build; a revisão da tarefa registrou zero achados. A primeira tentativa de suíte no sandbox não podia abrir sockets locais; a bateria formal foi executada com permissão para subprocessos e servidor HTTP local e terminou aprovada. Não houve validação manual de mapa/navegador porque a mudança é do contrato interno do solver e não altera interface; a prova usa matrizes sintéticas, sem rede ou OSM de campo.

Esta correção resolve B01/B02 da adaptação OR-Tools. Ela **não explica** o salto das paradas 13 e 14 no exemplo original: aquela execução tinha início externo e fim livre, de modo que estes defeitos de destino fixo/retorno não se aplicavam. A regra de agrupamento permanece: cinco pacotes em três endereços podem produzir três pontos no mapa. Conforme o padrão de revisão do projeto, endereços, números, coordenadas e IDs de localização isolados são dados operacionais; não foram ocultados nem usados como critério de defeito. Dados vinculados a pessoas continuam protegidos.

```json mentor:memoria
{
  "resultado": "TASK-RF-100 corrigiu a extração de extremidades, o custo terminal e a semântica de status na ponte OR-Tools; todos os gates passaram e a revisão não encontrou defeitos.",
  "aprendizados": [
    "Some o custo percorrendo os índices de solução até o terminal: a lista de entregas sozinha perde o último arco e pode omitir o destino fixo.",
    "ROUTING_PARTIAL_SUCCESS_LOCAL_OPTIMUM_NOT_REACHED contém solução viável, mas mais tempo pode melhorá-la; preserve a sequência e sinalize orçamento esgotado.",
    "Somente o enum ROUTING_OPTIMAL comprova ótimo global. Leia os nomes crus do enum instalado e mantenha sucesso viável, parcial, timeout e falha distintos.",
    "No routing-lab, endereço/número/CEP/coordenada/ID isolado não é dado pessoal por si só; a revisão deve procurar associação concreta a uma pessoa antes de recomendar ocultação."
  ],
  "limites_conhecidos": [
    "A correção B01/B02 não explica o salto de paradas 13 e 14 na rodada original de início externo/fim livre.",
    "Os testes e a evidência usam matrizes sintéticas; não certificam qualidade de mapa, geocodificação, atendimento real ou eficiência em uma rota de campo.",
    "O script histórico standalone `spike_solver.py` mantém um mapeamento separado e explicitamente não fornece a garantia do bridge integrado."
  ]
}
```
