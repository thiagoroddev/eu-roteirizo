# TASK-BG-084 · Laboratório sem depender da Overpass a cada romaneio

## Plano

Épico dividido em 16/10/26, com a aprovação do operador ("1-sim 2-na mesma"), em duas fatias na mesma leva, em ordem: primeiro a TASK-BG-089, depois a TASK-BG-090. A divisão segue a ADR-012: o total passava de 12 arquivos mantidos, e as entregas eram independentes.

## Decisoes tomadas

- **TASK-BG-089:** malha salva e carregada em arquivo no formato `eu-roteirizo/routing-graph-snapshot/v1`, com os botões "Salvar malha em arquivo" e "Carregar malha de arquivo"; "Baixar Malha OSM" continua sendo a nova tentativa na Overpass. Os semáforos ficam guardados num banco IndexedDB do laboratório, pela impressão digital da malha, e o worker os usa sem a Overpass.
- **TASK-BG-090:** cache da malha por contenção, com cobertura mínima de 150 m em volta dos pontos. O download continua com 600 m. Vale para o app e para o laboratório, sem mudar a versão do banco do app.
- As fatias se compõem assim: a BG-089 grava no cache a malha carregada de arquivo, e a BG-090 faz qualquer romaneio dentro dela abrir sem a Overpass.

## O que nao foi feito, e por que

Extrato OSM local (`.osm.pbf`) para áreas novas: TASK-BG-088.

## Testes de descoberta

Na validação da BG-090, a contenção pelo retângulo inteiro não serviu aos testes A, B e C: a folga de 600 m do download passava da malha do arquivo. Daí a cobertura mínima.

## Aprendizados

Teste de cache com retângulos inventados não pegou a folga real dos chamadores; a validação com a malha real do operador pegou.

## Roteiro Sugerido de Validacao Manual (Usuario)

Feito nas fatias: o operador carregou a malha de arquivo e rodou sem a Overpass (BG-089), e abriu A, B e C com a malha vinda do cache (BG-090).

## Desfecho e Validacao Real

As duas fatias foram concluídas e validadas pelo operador em 16/10/26. Com o Overpass fora do ar, o laboratório e o app calculam rotas a partir de uma malha salva em arquivo e reaproveitam essa malha para qualquer romaneio dentro dela.
