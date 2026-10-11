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
3. Os códigos 0–7 têm nomes crus iguais ao enum OR-Tools instalado. `SUCCESS`, parcial, timeout, falha, inviável e não iniciado têm classificação explícita e não intercambiável; partial só é utilizável se houver solução retornada.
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
