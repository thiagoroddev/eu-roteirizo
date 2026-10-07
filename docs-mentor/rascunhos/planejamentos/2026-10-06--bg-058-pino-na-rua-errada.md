# TASK-BG-058 · Pino na rua errada: plano para decisão

> Rascunho (06/10/26), pedido do mantenedor: planejar a BG-058 para decidir depois entre fazer, desvincular do épico
> BG-049 ou cancelar. Escrito como rascunho porque o mentor permite uma tarefa em execução por vez (a TASK-RF-085 de
> outra sessão está em execução).

## Problema

A regra da F1 (TASK-BG-052) escolhe o pino do endereço pela coordenada com **mais pacotes do próprio endereço**. Ela não
inventa localização e funciona quando há maioria. Dois casos ficam descobertos:

1. **Empate.** No romaneio 06-07-2026, o 414 (3 lojas em 3 pinos, até 16 m) e o 547 (3 pinos, até 18 m) têm 1 pacote por
   pino: o desempate cai na ordem da planilha.
2. **Endereço de um pacote só com o pino errado:** não há outra coordenada para comparar. Indetectável pela regra.

O efeito do caso 1 no 06-07-2026 é pequeno (pinos a menos de 20 m). O caso que custa caro é o pino **em outra rua**,
por exemplo do outro lado do quarteirão: a parada padrão do veículo e a caminhada saem da rua errada.

## O que a ideia original propunha, conferido no código

| Proposta (05/10/26) | Conferência (06/10/26) |
| :-- | :-- |
| Nome da rua mais próxima do pino contra o logradouro | **Viável.** `defaultVehicleStop` (`src/utils/routing/vehicleStop.ts`) já acha a via nomeada mais próxima e a via do logradouro (`nearestEdgeByTiers`, `isSameStreetName`) |
| Lado par/ímpar da rua pelo número, "como a BG-041" | **Não viável sem dado novo.** A BG-041 decide o lado da calçada pela **geometria** do pino, não pelo número. A malha OSM não diz de que lado ficam os pares; só os números de prédio (`addr:housenumber`) diriam, e isso é a ideia que ficou fora do escopo |
| Usar como desempate do pino | **Arriscado:** o grafo carrega sob demanda (e pode faltar: offline, motor Valhalla no laboratório). Se o desempate depender do grafo, o pino muda quando o grafo chega, e app, Original e laboratório podem escolher pinos diferentes para o mesmo endereço, quebrando a paridade que o épico acabou de garantir |
| Usar como aviso, nunca mover o pino sozinho | **Viável e seguro:** o pino não muda; o aviso aparece onde o grafo já está carregado |

## Plano proposto

### Passo 0 · Medir antes de construir (obrigatório)

Igual à F4b: confirmar que o problema existe nos dados antes de gastar com ele.

- Baixar **uma vez** a malha OSM da região dos romaneios pelo Overpass (`__utilidades-back-office__/auto-roteirizacao/prepareGraph.ts`
  já faz isso e congela em cache local; a consulta envia só o retângulo da região, nenhum dado de destinatário).
- Para cada endereço dos 32 romaneios do repositório, calcular: a via nomeada mais próxima do pino, a distância até a
  via do logradouro e se os nomes batem.
- Resultado: quantos endereços teriam o pino a mais de N m da própria rua e mais perto de outra (N a calibrar; a
  `ADDRESS_STREET_TIE_METERS` atual é 10 m). Saída só com contagens e ids, sem endereço.

**Decisão depois do passo 0:**
- **~0 casos:** cancelar a BG-058, com o número como motivo.
- **Alguns casos:** o mantenedor confere uma amostra no mapa; se forem erros de verdade, segue para o passo 1.

### Passo 1 · Aviso "pino provavelmente em outra rua" (só se o passo 0 justificar)

- Função pura nova em `src/utils/routing/` (ex.: `pinStreetCheck(graph, pin, address)`), reaproveitando
  `nearestEdgeByTiers` e `isSameStreetName`: devolve a rua mais próxima, a distância até a rua do logradouro e se o pino
  é suspeito.
- O aviso aparece em texto (via `UI_LABELS`) onde o grafo já está carregado: item do endereço no Original (ao lado do
  aviso de divergência da F4a) e painel do endereço no Meu roteiro. Laboratório depois, se o aviso se provar útil.
- **O pino nunca muda.** Sem grafo, nenhum aviso (nunca um falso "está tudo certo" nem um falso "está errado").

Tamanho estimado: 6 a 7 arquivos (função, teste, painel do Original, painel do Meu roteiro, textos e dois testes),
esforço humano P, IA M. Cerimônia Standard.

### Fora do plano

- **Paridade par/ímpar:** sem dado de lado na malha; só com `addr:housenumber`.
- **Desempate automático do pino pelo grafo:** quebra a paridade entre telas (acima).
- **`addr:housenumber` via Overpass** (geocodificação gratuita): continua só como ideia, exige consulta extra, cache e
  conferência de cobertura por bairro.

## Alternativas profissionais

| Prática | Pegaria o caso? | Custo |
| :-- | :-- | :-- |
| Geocodificação paga (Google, HERE) para conferir o pino | Sim, inclusive o pacote único | Custo por consulta e dado do destinatário enviado para fora; contraria a decisão de não enviar dados |
| Nominatim/`addr:housenumber` do OSM | Parcial: depende da cobertura de números no bairro | Consulta e cache novos; é a ideia já registrada como futura |
| Checagem de consistência pela malha já baixada (este plano) | Só o pino em outra rua; não o pino na rua certa e no número errado | Pequeno; reaproveita o que existe |

## Recomendação

Fazer **só o passo 0** agora (medição, sem mudar o app). Ele decide sozinho entre cancelar e o passo 1. Enquanto isso, a
BG-058 pode ser **desvinculada do épico BG-049**, que cumpriu o objetivo sem ela: o épico fecha, e a BG-058 segue avulsa
com este plano.

## Resultado do passo 0 (06/10/26)

Medicao com a malha OSM baixada uma vez pelo Overpass (6 regioes, nenhuma falha) e o mesmo codigo do app
(`fetchRoadGraph`, `nearestEdgeByTiers` com as faixas da parada do veiculo), sobre os enderecos confirmados dos 32
romaneios do repositorio (alguns aparecem em mais de uma pasta):

| Medida | Resultado |
| :-- | :-- |
| Enderecos confirmados | 1685 |
| Pino mais de 10 m mais perto de outra rua que da propria | 71 (4,2%) |
| ... mais de 25 m | 23 (1,4%) |
| ... mais de 50 m | 6 (0,4%) |
| Rua do endereco nao encontrada na malha pelo nome | 59 |
| Folga mediana / p90 / p99 | 0 / 0 / 34 m |

- Entre 25 e 40 m, quase todos sao **predios de esquina** (pino perto da transversal), nao erro.
- Acima de 50 m, 2 candidatos reais a pino errado (128 m e 148 m da propria rua); 1 caso de 6189 m era abreviacao no
  texto ("R Vscde Piraja"), com o pino certo.
- Pino em outra rua de verdade: cerca de 2 a 4 em 1685 (0,1% a 0,2%). Abaixo de 50 m a checagem confunde esquina com
  erro.

## Decisao (mantenedor, 06/10/26)

- **TASK-BG-058 cancelada**, com estes numeros como motivo: o aviso daria mais falso alarme que acerto.
- **Abreviacoes e erros de digitacao no logradouro** (ex.: "R Vscde" nao junta com "Rua Visconde" na identidade da F1):
  **sem tarefa**. Nao ha como prever toda abreviacao e erro de digitacao; risco recusado por escrito, nao volta.
