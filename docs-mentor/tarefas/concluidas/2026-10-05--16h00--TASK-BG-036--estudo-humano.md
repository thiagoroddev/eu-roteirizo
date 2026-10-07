# TASK-BG-036 · Laboratorio no motor Valhalla: caminhada tracada pelas ruas e distancia a pe coerente com o tracado nos calculos, cards, log e dossie

Coordenadora do epico. Nao se executa: a evidencia de cada parte (plano, gates, validacao manual) vive
nas fatias. O plano do epico (objetivo, hipotese, sinal de desvio e contrato entre fatias) esta em
`plano_do_epico` no `.json` da tarefa.

## Desfecho

Fechado em 05/10/26 por decisao do mantenedor, com duas fatias ainda nao feitas. O mantenedor vai
atualizar o pacote do mentor-agent e as fatias restantes sao longas; manter o ramo
`epico-bg-036-caminhada` aberto ate la deixaria oito fatias concluidas fora da `main`. As pendencias
foram desvinculadas do epico e seguem na reserva como tarefas independentes, com os achados preservados.

### Fatias concluidas e o que compuseram

Todas com validacao manual aprovada pelo mantenedor e `a_direcao_se_mantem: true`.

| Fatia | Entrega no epico |
|---|---|
| `TASK-BG-038` | Limites do card de agrupamento aplicados como exibidos (configuracao normalizada usada no agrupamento, na elegibilidade e no relatorio) |
| `TASK-BG-042` | Endereco como unidade no laboratorio, igual ao app (rua + numero), com atendimento por tipo e complemento |
| `TASK-BG-045` | Limites do card limpos num lugar so; capacidade da parada em pacotes |
| `TASK-BG-043` | Caminhada ate a frente do endereco mais o trecho final ate o pino, contado no limite, na distancia e no mapa |
| `TASK-BG-040` | No Valhalla, a caminhada segue o tracado do `/route` pedestre e a distancia exibida e a do tracado, no worker e na CLI |
| `TASK-BG-046` | Receitas de agrupamento inicial no card, com o hierarquico por proximidade como padrao |
| `TASK-BG-041` | Caminhada desenhada na calcada do lado do endereco, com travessias explicitas, no A* e no Valhalla |
| `TASK-BG-050` | Medida unica da caminhada: o app entra e sai do endereco pela frente, com a mesma funcao do laboratorio |

Contra a hipotese do epico: os limites agora valem como exibidos, a caminhada do Valhalla segue as ruas e
a distancia exibida e a do tracado, e app e laboratorio medem a caminhada da mesma forma. A parte
"auditavel parada a parada" (log e dossie com a caminhada de cada endereco) nao foi entregue: ficou na
`TASK-BG-039`.

### Pendencias que sairam do epico

- `TASK-BG-039` (logs dos cards e dossie com a caminhada de cada parada): desvinculada do epico, segue na
  reserva. O escopo anotado (caminhada pela rede e em linha reta nos popups, log e dossie; tempo de
  entrega separado entre entregas e pacotes extras; vocabulario parada, endereco, entrega e pacote;
  inconsistencias de log vistas na `TASK-BG-047`) continua na narrativa `TASK-BG-039.md`. Deve ser
  feita depois da `TASK-BG-049`, porque a identidade do endereco muda o que o log e o dossie mostram.
- `TASK-BG-049` (regra unica de endereco no app, no Original e no laboratorio): desvinculada do epico,
  segue na reserva. O plano refeito para o Portao 1 esta em
  `docs-mentor/rascunhos/planejamentos/2026-10-05--bg-049-importacao-unica-e-enderecos-visiveis.md`, ainda nao aprovado.
  A revisao desse rascunho (o que o codigo confirma, a divergencia com a decisao do Original de 05/10/26 e
  a proposta de dividir o escopo) ficou registrada em `plano.riscos` da tarefa.
- `TASK-BG-047` e `TASK-BG-048` nasceram durante o epico, mas nunca foram fatias. Seguem na reserva sem
  mudanca.

### Armadilhas e aprendizados

- A `TASK-BG-042` copiou a identidade de endereco do mapa (`addressKeyFor`), mas sem a coluna Stop e sem
  normalizar o logradouro. Isso fez app, Original e laboratorio contarem enderecos diferentes para o mesmo
  romaneio (56, 52 e 52 contra 48 pela regra). E a origem da `TASK-BG-049`.
- Medida de caminhada so e comparavel com a mesma rota, ancoras, grafo, provedor e configuracao: foi o que
  a `TASK-BG-050` precisou explicar trecho a trecho antes de unificar.
- Integracao unica no fim (decisao de 04/10/26) segurou oito fatias fora da `main` por dois dias, e o
  `doctor` passou a acusar tarefas concluidas so no ramo. Para epicos longos, integrar por fatia evita isso.

### Gates

A coordenadora nao tem gates proprios. Cada fatia registrou os seus. Antes do merge na `main`, os gates
do projeto rodam de novo no ramo integrado, conforme o fluxo de worktree.
