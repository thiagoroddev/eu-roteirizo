# TASK-RF-101 · Laboratório: todos os custos do motor A* por tempo (TimeCosts em providers/timeAwareAStar.ts: velocidade em km/h de cada tipo de via, conversão, cruzar o fluxo, retorno e ângulos, semáforo e agrupamento de semáforos) ajustáveis em Ajustes do Motor, com valor padrão e restaurar; hoje o modal não conhece esse motor (LaboratoryPage.tsx passa 'local'), mostra a velocidade do carro que ele ignora e diz que semáforo e curva só existem no Valhalla; os custos escolhidos chegam à rodada na tela e no CLI, entram no perfil e na impressão digital (rodadas com custos diferentes não se comparam) e aparecem no dossiê; a velocidade a pé segue no modal. Calibração com o Google fica fora


<!-- mentor:plano:inicio -->
## Plano técnico (Portão 1)

### Problema

Os custos do motor **A\* por tempo** estão fixos no código (`DEFAULT_TIME_COSTS` em
`__utilidades-back-office__/routing-lab/providers/timeAwareAStar.ts`). Ninguém consegue experimentar outro valor sem
editar o código. Além disso, o modal **Ajustes do Motor** não conhece esse motor:

- `browser/LaboratoryPage.tsx` passa `routingEngine === "valhalla" ? "valhalla" : "local"`, então o A\* por tempo abre a
  aba do Local A\*.
- A aba mostra a **velocidade do carro**, que o A\* por tempo ignora: medido nos dossiês de 17/10/26, 45 km/h e
  10 km/h dão o mesmo tempo do veículo (referência 1205,2 s, OR-Tools 1629,2 s, Inserção 1690,6 s nas duas rodadas).
- O texto diz que semáforo e curva só existem "ao alternar para o motor Valhalla". É o contrário: quem cobra semáforo e
  conversão é o A\* por tempo, e o Valhalla 3.9 ignora semáforo (TASK-BG-063).
- O comentário em `LaboratoryPage.tsx` ("O A\* por tempo usa a velocidade do A\* local como velocidade da via
  residencial") contradiz o código desde a TASK-RF-091.

A velocidade a pé entra na rodada e continua no modal.

### Inventário do que é ajustável hoje (27 valores)

| Grupo | Valor | Padrão | Onde está |
|---|---|---|---|
| Velocidade por tipo de via | motorway, motorway_link, trunk, trunk_link, primary, primary_link, secondary, secondary_link, tertiary, tertiary_link, unclassified, residential, service, living_street | 60, 40, 50, 35, 40, 30, 35, 30, 30, 25, 25, 25, 15, 10 km/h | `baseSpeedKmH` 25 × `classSpeedFactors` |
| Velocidade de via sem classe conhecida | outras vias | 25 km/h | fator ausente = 1 × base |
| Conversão | teto da sigmoide (`turnPenaltySeconds`) | 7,5 s | `TimeCosts` |
| Conversão | viés da sigmoide (`turnBias`) | 1,075 | `TimeCosts` |
| Conversão | cruzar o fluxo (`oncomingTurnSeconds`) | 2 s | `TimeCosts` |
| Conversão | ângulo até o qual conta como seguir reto (`straightMaxAngleDegrees`) | 30° | `TimeCosts` |
| Retorno | tempo (`uTurnSeconds`) | 20 s | `TimeCosts` |
| Retorno | ângulo a partir do qual é retorno (`uTurnAngleDegrees`) | 160° | `TimeCosts` |
| Semáforo | espera (`signalSeconds`) | 15 s | `TimeCosts` |
| Semáforo | distância que junta semáforos (`signalClusterMeters`) | 30 m | `TimeCosts` |
| Semáforo | distância para esquecer o grupo (`signalForgetMeters`) | 60 m | `TimeCosts` |
| Proteção (só na escolha do caminho) | ângulo da curva protegida | 110° | `U_TURN_MIN_ANGLE` em `src/utils/routing/aStar.ts` |
| Proteção | peso da curva protegida | 1500 m | `U_TURN_PENALTY_METERS` |
| Proteção | peso da via fechada para carro | 1500 m | `NO_MOTOR_VEHICLE_PENALTY_METERS` |

As três proteções vêm do A\* do app. O app não muda: o laboratório só lê as constantes como padrão.

### Decisões de desenho

1. **Velocidade por tipo de via em km/h**, no lugar de base × fator: `classSpeedsKmH` (14 tipos) e
   `otherRoadSpeedKmH` (tipo sem classe conhecida). É a forma do custom model do GraphHopper e o que o pedido
   descreve ("um botão de ajuste para cada tipo"). Com base × fator, mudar a rua residencial mudaria todos os
   tipos. Os padrões reproduzem os valores de hoje (25 × fator), então os tempos não mudam.
2. **Catálogo único** em `providers/timeCostSettings.ts`, com rótulo, unidade, faixa, passo, grupo e ajuda de cada
   valor. A tela, a validação da configuração, o CLI e o dossiê leem dele. Sem o catálogo, os 27 valores seriam
   repetidos em quatro lugares.
3. **Contrato:** `OperationalAssumptions.timeCosts?: Partial<TimeCostsInput>`, como `valhallaAdvanced`. O navegador já
   guarda qualquer campo das premissas (`loadLabAssumptions` espalha o salvo); os custos parciais são resolvidos
   sobre os padrões na hora da rodada.
4. **Identidade dos custos:** o `profileId` do provedor ganha um identificador curto de todos os custos. Ele é a chave
   do cache da matriz (`providers/matrix.ts`), que hoje serviria matriz de outros custos, e vai na evidência de
   cada trecho e no manifesto. A **impressão digital da malha** (`<malha>:time`) **não muda**: ela descreve a malha,
   e `resolveRunRoutingEngine` e o histórico a leem por `:time`. Isso ajusta o título da tarefa, que dizia "entram no
   perfil e na impressão digital".
5. **Heurística admissível:** a maior velocidade passa a ser o máximo de todas as configuradas (hoje é base × maior
   fator).
6. **Proteções e parâmetros de forma** (viés, ângulos, esquecer o semáforo) ficam num grupo **Avançado**, recolhido e
   com aviso: valor baixo na proteção pode levar a busca a conversão proibida ou via fechada.

### O que muda, arquivo por arquivo

- **[MODIFY]** `__utilidades-back-office__/routing-lab/providers/timeAwareAStar.ts`: `TimeCosts` com `classSpeedsKmH`,
  `otherRoadSpeedKmH`, `protectionTurnAngleDegrees`, `protectionTurnMeters` e `protectionNoMotorVehicleMeters`;
  `speedMps`, a heurística e as proteções leem dos custos; padrões iguais aos de hoje.
- **[NEW]** `__utilidades-back-office__/routing-lab/providers/timeCostSettings.ts`: catálogo; `resolveTimeCosts(parcial)`;
  `validateTimeCosts` (chave desconhecida, não numérico, fora da faixa, reto < retorno ≤ 180,
  esquecer ≥ agrupar); `changedTimeCostKeys`; `timeCostsId` (hash curto e estável).
- **[MODIFY]** `__utilidades-back-office__/routing-lab/providers/timeAwareRoadProvider.ts`: `profileId` com
  `timeCostsId`; a estimativa sem malha usa `otherRoadSpeedKmH`.
- **[MODIFY]** `__utilidades-back-office__/routing-lab/providers/prepareLabRun.ts`: `new TimeAwareRoadProvider(graph, { signals, costs: assumptions.timeCosts })`.
- **[MODIFY]** `__utilidades-back-office__/routing-lab/core/types.ts`: `OperationalAssumptions.timeCosts`.
- **[MODIFY]** `__utilidades-back-office__/routing-lab/core/executionConfiguration.ts`: `timeCosts` entra na lista de
  chaves e é validado pelo catálogo.
- **[MODIFY]** `__utilidades-back-office__/routing-lab/core/exportReport.ts`: tabela "Custos do A\* por Tempo" com os
  efetivos da rodada (das premissas do manifesto) e marca de alterado; a seção 2.5 diz, no A\* por tempo, que a
  velocidade do carro não entrou no cálculo.
- **[NEW]** `__utilidades-back-office__/routing-lab/browser/components/TimeCostsPanel.tsx`: grupos Velocidade por tipo de
  via, Conversões, Retorno, Semáforos e Avançado (recolhido). Cada linha tem rótulo (nome em português e o tipo do
  OSM), controle de faixa e número, unidade, padrão, marca "alterado" e ajuda (?).
- **[MODIFY]** `__utilidades-back-office__/routing-lab/browser/components/ValhallaConfigModal.tsx`: aceita
  `routingEngine="local-time"`; aba "Deslocamento (A\* por tempo)" com o painel e a velocidade a pé, sem a velocidade
  do carro; Salvar grava `timeCosts` (só os alterados); Restaurar Padrões limpa; corrige o texto sobre o Valhalla na
  aba do Local A\*.
- **[MODIFY]** `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`: passa o motor real; a malha salva
  leva os custos efetivos (`resolveTimeCosts(assumptions.timeCosts)`); tira o comentário errado.
- **[MODIFY]** `__utilidades-back-office__/routing-lab/node/run.ts`: `--time-costs <arquivo.json>` lê custos parciais e
  os põe em `assumptions.timeCosts` (a validação é a mesma da tela).
- **Testes:** `providers/timeAwareAStar.test.ts`, `providers/timeCostSettings.test.ts` (novo),
  `providers/timeAwareRoadProvider.test.ts`, `providers/prepareLabRun.test.ts`, `core/executionConfiguration.test.ts`,
  `core/exportReport.test.ts`, `browser/components/ValhallaConfigModal.test.tsx`, `node/run.test.ts`.

### Critérios de aceite

1. Com os custos padrão, os tempos, as parcelas e os caminhos são os mesmos de antes (os testes atuais do motor e do
   provedor passam sem mudar o valor esperado).
2. Mudar a velocidade de um tipo de via muda só o deslocamento nas arestas desse tipo; tipo sem classe usa outras vias.
3. Semáforo, conversão, cruzar o fluxo, retorno, ângulos, agrupamento e as três proteções vêm da configuração.
4. O catálogo cobre exatamente as chaves de `TimeCosts` e os tipos de via; valor inválido ou chave desconhecida é
   recusado com a chave no erro.
5. Custos diferentes geram `profileId` diferentes, e a matriz não é reaproveitada entre eles.
6. Os custos chegam ao motor na tela (worker) e no CLI pelo mesmo `prepareLabRun`; `--time-costs` aplica e valida.
7. Modal com A\* por tempo: um controle por custo, padrão e marca de alterado, velocidade a pé presente, velocidade
   do carro ausente, Salvar e Restaurar Padrões funcionando.
8. Dossiê do A\* por tempo: tabela com os custos efetivos (alterados marcados) e aviso de que a velocidade do carro não
   entrou.
9. Validação manual (roteiro abaixo).

### Fora do escopo

- Calibração com o Google (pedido do mantenedor: "fica pra outra hora").
- Mudar os padrões: continuam as estimativas de hoje.
- Valhalla e Local A\*: os controles deles não mudam, exceto o texto errado sobre o Valhalla.
- O A\* do app (`src/`).

### Riscos

- Arredondamento ao trocar base × fator por km/h: padrões iguais aos atuais e os testes atuais sem mudar o esperado.
- Heurística deixar de ser admissível: máximo de todas as velocidades, teste de otimalidade contra Dijkstra.
- Proteção baixa liberar manobra proibida: grupo Avançado com aviso e faixa mínima.
- Cache servir custos antigos: `profileId` com o identificador dos custos.
- Premissa salva inválida ou antiga: resolver sobre os padrões e validar na rodada, com erro que nomeia a chave.

### Reportado por §6 do núcleo

- Requisito contradito pelo código (item 4): o texto do modal sobre semáforo e curva no Valhalla e o comentário em
  `LaboratoryPage.tsx` sobre a velocidade do A\* local. Os dois são corrigidos nesta tarefa.
- Segurança, dado pessoal, performance com impacto de usuário e gate que não checa nada: nada encontrado.

### Validação

Testes automatizados (TDD: vermelho antes do verde) e os gates declarados (`tipos`, `lint`, `testes`, `build`).
Validação manual sugerida na tela, abaixo.
<!-- mentor:plano:fim -->

## Decisoes tomadas
- **Velocidade em km/h por tipo de via** no lugar de base × fator (`classSpeedsKmH` e `otherRoadSpeedKmH`), com os mesmos valores de antes. Conferido de ponta a ponta: romaneio 06-07-26 (V6CY) na malha local de Ipanema, Vizinho Mais Próximo e referência humana dão o mesmo tempo, a mesma distância e as mesmas parcelas na `main` e nesta tarefa (1912 s / 9684 m e 1169 s / 6039 m).
- **As três proteções** (ângulo de 110°, 1500 m da curva, 1500 m da via fechada) viraram custos com padrão nas constantes do A* do app, que não muda.
- **`profileId`** ganhou `costs=<identificador de 12 hexadecimais>` e manteve `speed=`, `signal=` e `signals=` para leitura humana e para a auditoria (`core/timeAudit.ts` lê `signals=`). Saiu `oncoming=`, que ninguém lia.
- **Impressão digital da malha sem mudança** (`<malha>:time`), como decidido no Portão 1.
- **Premissas guardam só os valores alterados**; valor igual ao padrão sai. Sem nada alterado, a chave `timeCosts` some das premissas ao salvar, para o espalhamento do salvo anterior não trazer custos de volta.
- **Ajuda dos controles** no padrão do cartão de agrupamento (ícone com `title` e texto para leitor de tela), em vez de 27 botões "Entenda o impacto".
- **Validação cruzada** no catálogo: ângulo de seguir reto menor que o de retorno; distância para esquecer o semáforo maior ou igual à que junta semáforos.

## O que nao foi feito, e por que
- Calibração com o Google: fora, a pedido do mantenedor.
- Valores padrão: não mudaram.
- Achado §6 (requisito contradito pelo código), visto no dossiê da validação (run_2026-10-18T04-15-28-165Z): a seção 2.2 diz "fallback haversine calibrado (1.35x)" em toda rodada, mas desde a TASK-BG-093, com malha, par sem caminho não é estimado. Texto fixo em `core/exportReport.ts`, anterior a esta tarefa; sugerido como tarefa separada.
- O `--scenario` do CLI não lê o romaneio exportado do app (espera o JSON de cenário). É anterior a esta tarefa; para medir, o script da sessão converteu com `parseScenarioJson`, como faz `node/compararTempo.ts`. Não foi corrigido aqui.

## Testes de descoberta
- Salvar sem custos alterados precisava tirar a chave `timeCosts` das premissas, senão o espalhamento das premissas anteriores devolvia o valor antigo: coberto por `ValhallaConfigModal.test.tsx > Restaurar Padrões volta todos os custos do A* por tempo`.
- Na revisão da tarefa: o campo numérico limitava o valor a cada tecla (digitar 120 com mínimo 90 virava 90 e depois 180). Passou a usar rascunho e limitar ao sair: `ValhallaConfigModal.test.tsx > campo numérico não corta o valor no meio da digitação e limita ao sair`. Também na revisão (RNF-21): o CLI e a tela registram no console os custos alterados de cada rodada.
- A heurística precisa considerar a maior velocidade configurada (um tipo pode passar dos 60 km/h da autoestrada): `timeAwareAStar.test.ts > heurística continua admissível com um tipo de via mais rápido que os padrões`.

## Aprendizados
- O cache da matriz usa `providerId:profileId` como chave: qualquer parâmetro novo de motor precisa entrar no `profileId`, senão a matriz de outra configuração é reaproveitada.
- Para calibrar (tarefa futura com o Google ou com GPS), um arquivo de custos parciais vai direto no `--time-costs` do CLI e no mesmo formato das premissas da tela.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Abra o laboratório, escolha o motor A* por tempo e abra Ajustes do Motor: a aba mostra os grupos de custos e a velocidade a pé, sem a velocidade do carro.
2. Rode um romaneio com os custos padrão e anote o tempo do veículo da referência.
3. Mude a velocidade da rua residencial (ex.: 25 para 20 km/h) e a espera do semáforo (15 para 25 s), salve e rode de novo: o tempo do veículo da referência sobe; o dossiê mostra os dois valores marcados como alterados.
4. Restaurar Padrões e rodar de novo: volta ao tempo do passo 2.
5. Feche e reabra o laboratório: os custos salvos continuam.
6. Troque para Local A* e Valhalla: as abas deles seguem como antes, com o texto do Valhalla corrigido.

## Desfecho e Validacao Real
**Verificação feita pela IA (18/10/26):**

- Laboratório do worktree na porta 5197 (porta só da verificação; a do mantenedor não foi usada). Com o A* por tempo selecionado, Ajustes do Motor mostra a aba "Deslocamento (A* por tempo)": 15 velocidades por tipo de via, Conversões, Retorno, Semáforos, Avançado recolhido e a velocidade a pé; sem a velocidade do carro. Mudar a residencial para 20 km/h marcou "alterado · padrão 25 km/h", e Salvar gravou nas premissas do navegador só `{"classSpeedsKmH":{"residential":20}}`.
- De ponta a ponta pelo mesmo `prepareLabRun` da tela (romaneio 06-07-26 V6CY, malha local de Ipanema, Vizinho Mais Próximo): com residencial 20 km/h e semáforo 25 s, a referência humana fez o mesmo caminho (6039 m) e foi de 1169 s para 1540 s; semáforos de 435 s (29 × 15 s) para 725 s (29 × 25 s); deslocamento de 686 s para 768 s. O perfil dos trechos mudou de `costs=c41923a1a2bb` para `costs=f8bceeb0a417`.
- Com os custos padrão, o resultado é idêntico ao da `main` (mesma entrada).
- Armadilha de ambiente: o painel do navegador estava oculto e as capturas de tela saíram pretas; a verificação foi feita pela árvore de acessibilidade da página.

**Validação manual do mantenedor:** aprovada em 18/10/26 ("validado"), pelo roteiro acima: aba do A* por tempo, custos alterados mudando o tempo do veículo e o dossiê, Restaurar Padrões e abas dos outros motores.

**Gates:** registrados no JSON da tarefa (`task gates`).

```json mentor:memoria
{
  "resultado": "Os 27 custos do A* por tempo (velocidade em km/h por tipo de via, conversões, retorno, semáforos e proteções) ficam ajustáveis em Ajustes do Motor, chegam à rodada na tela e no CLI (--time-costs), entram no profileId (chave do cache da matriz) e aparecem no dossiê com os alterados marcados; com os padrões, os tempos são idênticos aos de antes.",
  "aprendizados": [
    "O cache da matriz usa providerId:profileId; parâmetro de motor fora do profileId faz a rodada reaproveitar matriz de outra configuração.",
    "O --scenario do CLI espera o JSON de cenário, não o romaneio exportado do app; converter com parseScenarioJson."
  ],
  "limites_conhecidos": [
    "Valores padrão continuam estimativas sem calibração.",
    "A impressão digital da malha não carrega os custos; a identidade dos custos está no profileId de cada trecho e nas premissas do manifesto."
  ]
}
```
