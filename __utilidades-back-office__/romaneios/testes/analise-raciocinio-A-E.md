# Testes A e E: raciocínio humano deduzido e como reproduzi-lo com algoritmo

> Fontes: planilhas, vídeos (lidos quadro a quadro, 1 por segundo), capturas e os exports
> `A/teste-A.json` e `E/teste-E.json`. As respostas do operador de 14/10/2026 estão na seção 5.
>
> Legenda de confiança: **[visto]** aparece no vídeo ou no JSON · **[confirmado]** dito pelo
> operador · **[deduzido]** inferido do conjunto · **[estimado]** conta aproximada, a confirmar no laboratório.

## 1. Cenário comum aos dois testes

Mesmo quarteirão de Ipanema, 6 endereços com 1 pacote cada, entregues de **moto**, partindo da
esquina **Maria Quitéria × Redentor**.

Mão das ruas, lida pelas setas do mapa e pelo traço da rota **[visto/deduzido]**:

| Rua | Sentido | Papel no teste |
|---|---|---|
| Maria Quitéria | ↓ sul | saída do ponto de partida |
| Barão da Torre | ← oeste | primeira rua com entregas |
| Aníbal de Mendonça | ↑ norte | retorno sem entregas |
| Redentor | → leste | segunda rua com entregas, termina perto da partida |
| Garcia d'Ávila | ↓ sul | **transversal no meio do quarteirão; a moto nunca entra nela** |
| Visconde de Pirajá | — | rua principal ao sul; cruzá-la é o que faria valer entrar de moto |

A mão das ruas força um único laço que passa por todas as ruas com entrega:

```
partida ─↓ Maria Quitéria ─← Barão da Torre ─↑ Aníbal de Mendonça ─→ Redentor ─ fim
```

Nos dois testes o resultado tem os mesmos **937 m de veículo**, ou seja, o mesmo laço. O que muda
entre A e E é só **como os endereços viram paradas** e **onde a moto para**.

## 2. Teste A: 6 endereços em 4 paradas

### Entrada

| End. | Onde fica | Coordenada |
|:-:|---|---|
| 1 | Redentor, ~40 m a oeste da Garcia d'Ávila | -22.982365, -43.209577 |
| 2 | Redentor, lado leste | -22.982480, -43.207772 |
| 3 | Barão da Torre, lado leste | -22.982981, -43.208156 |
| 4 | Barão da Torre, colado na esquina com Garcia d'Ávila | -22.983006, -43.209161 |
| 5 | **Garcia d'Ávila**, entre Barão da Torre e Redentor (19 m do 4) | -22.982835, -43.209151 |
| 6 | Barão da Torre, 15 m do 3 | -22.982969, -43.208300 |

### Resultado humano [visto, `teste-A.json`]

| Parada | Endereços | Âncora | Distância âncora → pino (linha reta) |
|:-:|---|---|---|
| P1 | 3 + 6 | padrão, na Barão da Torre | 1 m e 15 m |
| P2 | 4 + 5 | **editada**: Barão da Torre, logo depois de cruzar a Garcia d'Ávila | 14 m e 16 m |
| P3 | 1 | padrão, na Redentor | 3 m |
| P4 | 2 | padrão, na Redentor | 1 m |

Totais no app: ~15 min · 937 m de veículo · 107 m a pé.

### Passo a passo no vídeo

1. **0–5 s:** clica primeiro no endereço 3, o mais próximo da partida *no sentido da Barão da Torre*,
   e não no mais próximo em linha reta. O 2, na Redentor, fica mais perto da partida, mas na
   contramão do laço. A P1 nasce com 3 e 6.
2. **6–17 s:** cria a P2 com 4 e 5 e **arrasta a âncora** para a Barão da Torre, logo após o
   cruzamento com a Garcia d'Ávila. O 4 fica como "1º" e o 5 como "2º", subindo a Garcia d'Ávila.
3. **18–22 s:** segue o laço pela Aníbal de Mendonça até a Redentor. O endereço 1 vira P3.
4. **23–27 s:** o endereço 2 vira P4, perto da partida. Fim.

## 3. Teste E: 6 endereços em 5 paradas

### Entrada

| End. | Onde fica | Diferença para o A |
|:-:|---|---|
| 1 | Redentor, lado leste | corresponde ao 2 do A |
| 2 | Redentor, ~55 m a oeste da Garcia d'Ávila | corresponde ao 1 do A |
| 3 | Barão da Torre, lado leste | igual ao 3 do A |
| 4 | **Garcia d'Ávila, logo ao sul** da Barão da Torre (antes da Visconde de Pirajá) | antes estava na própria Barão |
| 5 | **Garcia d'Ávila, ao norte** da Redentor | antes estava *entre* as duas ruas |
| 6 | Garcia d'Ávila, 9 m ao norte do 5 | antes estava na Barão da Torre |

### Resultado humano [visto, `teste-E.json`]

| Parada | Endereços | Âncora | Distância âncora → pino |
|:-:|---|---|---|
| P1 | 3 | padrão, na Barão da Torre | 1 m |
| P2 | 4 | **editada**: Barão da Torre, logo após a Garcia d'Ávila. **Mesmo ponto da P2 do A** (6 cm de diferença) | 16 m |
| P3 | 2 | padrão, na Redentor | 2 m |
| P4 | 5 + 6 | **editada**: Redentor, logo após a Garcia d'Ávila | 16 m e 24 m |
| P5 | 1 | padrão, na Redentor | 1 m |

Totais no app: ~15 min · 937 m de veículo · 128 m a pé.

### Passo a passo no vídeo

1. **0–2 s:** P1 = endereço 3, de novo o primeiro no sentido da Barão da Torre.
2. **5–6 s, o momento-chave:** ao criar a P2 com o endereço 4, a âncora padrão cai **na Garcia
   d'Ávila**, ao sul. O traço mostra a moto descendo a Garcia d'Ávila, cruzando a Visconde de Pirajá
   até a Prudente de Morais e voltando pela Aníbal de Mendonça. É um desvio de vários quarteirões.
3. **8–11 s:** arrasta a âncora para a Barão da Torre ("~3 min · 54 m a pé"). O desvio some.
4. **13–16 s:** o endereço 2 vira P3 na Redentor.
5. **17–33 s:** seleciona 5 e 6 juntos. A âncora padrão cai de novo na Garcia d'Ávila, ao norte.
   Arrasta para a Redentor ("~5 min · 67 m a pé"). Salva como P4.
6. **34–38 s:** o endereço 1 vira P5. Fim.

## 4. Regras que explicam os dois testes

| # | Regra | Fonte |
|:-:|---|---|
| R1 | **Primeiro o laço, depois as paradas.** A ordem sai do circuito que respeita a mão das ruas e passa por todas as ruas com entrega. | [visto] A e E têm o mesmo laço e os mesmos 937 m |
| R2 | **Endereço numa transversal é atendido a pé, a partir da rua do laço, até o próximo cruzamento daquela transversal.** A moto só entra se o endereço estiver depois do próximo cruzamento (no E, depois da Visconde de Pirajá) ou se houver mais pacotes naquela direção. Em todo caso, só vale se o tempo total cair. | [confirmado] resposta 1 e observação final |
| R3 | **A âncora fica na rua do laço**, não na via em frente ao pino. | [visto] A P2 · E P2 e P4 editadas |
| R4 | **Agrupa quando andar custa menos que parar de novo.** | [visto] A: 3+6, 4+5 · E: 5+6 · E: 2 separado (72 m da P4) |
| R5 | **O lado da quadra vem do logradouro do endereço.** Não se atravessa a quadra pelo meio a pé, porque tem prédio. | [confirmado] resposta 2 |
| R6 | **Nunca parar dentro do cruzamento**, para não travar o trânsito. Pode parar até o limite dele, antes da curva, ou depois; o que der menos caminhada até o pino. | [confirmado] respostas 4 e 9. [visto] as três âncoras editadas ficaram ~12–17 m depois do nó do cruzamento |
| R7 | **A decisão é sempre por cálculo de tempo total.** O operador pode errar. O algoritmo compara as duas hipóteses, a pé e de moto, e escolhe a de menor tempo, mesmo que precise de mais de uma rodada. | [confirmado] observação final |

### Como o app decide hoje o lado da quadra (R5)

A âncora padrão é decidida na importação por `defaultVehicleStop`, em
`src/utils/routing/vehicleStop.ts`:

1. Procura a via **com nome** mais próxima do pino. Isso descarta acessos internos de condomínio.
2. A rua do logradouro do endereço (o texto antes da primeira vírgula) fica com a âncora se estiver
   até **10 m** mais longe que essa via (`ADDRESS_STREET_TIE_METERS`). É o desempate de esquina.
3. Sem via com nome, usa a aresta mais próxima.

A caminhada do laboratório entra pela mesma "frente do endereço" (`addressFront`) e anda pela malha
de pedestres. Por isso já não atravessa a quadra pelo meio.

**Consequência para os testes:** os endereços dos testes se chamam "Rua Residencial N", que não
existe no OpenStreetMap. Então o desempate pelo nome **nunca é exercitado**, e a âncora padrão vem
só da geometria. Em E, os endereços 4, 5 e 6 caem na Garcia d'Ávila porque ela é a via com nome mais
próxima do pino. Com endereço real (por exemplo "Rua Garcia d'Ávila, 50") o resultado seria o mesmo
aqui, porque o pino está mesmo na Garcia d'Ávila. Mas um pino de esquina com nome da outra rua se
comportaria diferente.

### O objetivo do laboratório

O objetivo **não conta o tempo de entrega**, porque ele é igual em qualquer receita (decisão
registrada no worktree). Conta três parcelas:

| Parcela | Como é calculada hoje | Valor padrão |
|---|---|---|
| Trânsito do veículo | `providers/timeAwareAStar.ts`: velocidade por classe de via, conversão (sigmoide do OSRM), +2 s ao cruzar o fluxo, retorno, semáforo do OSM (nós a < 30 m contam como um só) | 25 km/h em via residencial · até 7,5 s por conversão · 20 s por retorno · 15 s por semáforo |
| Caminhada | `core/evaluateGrouped.ts`: circuito pela malha pedestre, ida e volta | **1,0 m/s** (3,6 km/h), confirmado pelo operador. O app exporta 5 km/h |
| Parada | `stopOverheadSeconds`, por parada | 30 s: parar, desligar a moto e tirar o capacete (15 s) + pôr o capacete, ligar e sair (15 s) **[confirmado]**. É o padrão do usuário e pode ser alterado |

**R2 e R3 pelo objetivo.** No E, ancorar o endereço 4 na Garcia d'Ávila obriga a moto a descer até a
Prudente de Morais e voltar. São algumas centenas de metros a mais, 3 ou 4 conversões e a travessia
da Visconde de Pirajá e da Prudente de Morais, que provavelmente têm semáforo. Pela estimativa, dá
**+100 a +130 s**. Ancorar na Barão da Torre custa ~20 s de caminhada a mais. O objetivo escolhe como
você, **desde que a âncora na Barão da Torre esteja entre as candidatas**. Na importação ela não
está, porque a âncora padrão fica na Garcia d'Ávila. As receitas de agrupamento do laboratório
amostram outras âncoras próximas e a encontram (seção 7).

**R4 pelo objetivo.** Na mesma rua do laço, a moto passa pelos dois endereços de qualquer jeito,
então agrupar não muda o trânsito: economiza 30 s de parada e custa a caminhada extra. A 1,0 m/s
**[confirmado]**, 30 s pagam 30 m de ida e volta, ou **~15 m só de ida**.

- **A, 3+6 (15 m):** caminhada extra de ~27 m, ou 27 s contra 30 s. O grupo ganha por **~3 s**.
- **A, 4+5 e E, 5+6:** as duas entregas teriam a mesma âncora mesmo separadas, então agrupar é
  claramente melhor.
- **E, 2 e P4 (72 m):** ~140 s de caminhada contra 30 s. Separar é claramente melhor.

O objetivo reproduz todas as decisões, **desde que a caminhada entre com peso 1** (tempo puro). Com
o peso 1,5 da fórmula "Tempo Balanceado", os 27 s viram ~40 s e o par 3+6 deixa de ser agrupado,
contrariando a sua decisão (seção 7).

**Conclusão:** o objetivo já tem a forma certa (trânsito + caminhada + parada). O que falta para
reproduzir o humano é a **geração de candidatas**: âncoras na rua do laço, fora do cruzamento, para
endereços em transversais até o próximo cruzamento (R2, R3, R6). Depois o cálculo decide (R7).

## 5. Respostas do operador (14/10/2026)

1. **Quando entrar de moto na transversal.** Só se tivesse de passar pelo cruzamento da Visconde de
   Pirajá, ou seja, se o endereço estivesse do outro lado ou se houvesse mais pacotes naquela
   direção. Como não há, prefere andar, contando que seja o mais rápido no tempo total.
2. **Qual esquina.** Olha o nome do endereço para ver o lado da quadra no mapa, porque não dá para
   atravessar a quadra a pé pelo meio. No individual, a âncora de cada pino já decide isso; ela é
   definida na importação, não no motor nem no solver. O app confere o nome só como desempate de
   10 m (ver seção 4).
3. **Círculo de 30 m.** É o valor padrão do usuário. Sempre começa com 30 e pode ser estendido
   conforme a preferência. Não é limite do algoritmo.
4. **Ponto da âncora.** Nunca no cruzamento, para não travar o trânsito. Antes ou depois, o que der
   menos caminhada até o pino.
5. **30 s por parada.** Estimativa de parar, desligar a moto e tirar o capacete (15 s) e depois pôr o
   capacete, ligar e sair (15 s).
6. **Limite a pé e princípio de decisão.** Anda até o próximo cruzamento da rua, se não houver outro
   pacote naquela direção, desde que isso economize tempo. O operador pode errar; o algoritmo deve
   saber pelo cálculo, comparando a hipótese a pé com a hipótese de moto, ainda que precise de mais
   de uma rodada com opções diferentes.
7. **Fim da rota.** Termina onde acabar: rota aberta.
8. **Velocidade de caminhada.** 1,0 m/s.
9. **Distância do cruzamento.** Pode parar até o limite do cruzamento, antes da curva, mas nunca
   dentro dele. Não há distância mínima em metros: a área proibida é o próprio cruzamento.

Não há pergunta pendente.

## 6. Como obter mais dados

1. **Usar nomes de rua reais nas planilhas de teste.** Com "Rua Residencial N", o desempate pelo
   nome nunca roda (seção 4). Um teste com pino de esquina e logradouro da outra rua exercitaria R5.
2. **Varredura de limiar para R2.** Cópias do E com o endereço 4 a 15, 40 e 80 m ao sul da Barão da
   Torre, e uma com o 4 **depois** da Visconde de Pirajá. A previsão, pelas respostas: a pé nos três
   primeiros, de moto no último. Outra cópia com 3 pacotes nessa direção testa "mais pacotes para
   esse lado".
3. **Varredura de limiar para R4.** Cópias do A com o endereço 6 a 10, 15, 20 e 30 m do 3. A
   previsão a 1,0 m/s: agrupa até ~15 m e separa acima disso. Se você agrupar a 20 m, a velocidade
   ou o overhead estão subestimados.
4. **Um teste com a partida em outra esquina**, para confirmar que o laço é recalculado pela mão das
   ruas, e não decorado.
5. **Gabarito como dado.** O laboratório já avalia o roteiro humano como referência
   (`human-reference` no `experimento-lab-*.json`). Falta só a comparação automática: mesma
   partição, mesma ordem, âncora a menos de 10 m, veículo ±5%.

## 7. O que os dossiês do laboratório mostram

Houve duas rodadas por teste:

- **Por distância:** `A/Dossie-A-distancia.md`, `E/Dossie-E-distancia.md` e os
  `experimento-lab-*-distancia.json`. Seções 7.1 a 7.3.
- **Por tempo:** `A/Dossie-A-tempo.md`, `E/Dossie-E-tempo.md` e `A/experimento-lab-A-tempo.json`.
  O JSON do E por tempo não está na pasta (`E/json-a-tempo/` está vazia). Seção 7.4.

As rodadas por distância usaram:

- motor **Local (A\*)**, por distância, a 45 km/h constantes, **sem conversões nem semáforos**;
- caminhada a **1,39 m/s** (5 km/h do JSON do app) com **peso 1,5** (fórmula "Tempo Balanceado com
  Ponderação de Caminhada");
- tempo de entrega incluído (igual em todas as receitas, não muda o ranking).

| | Teste A | Teste E |
|---|---|---|
| Seu roteiro, pelo laboratório | 937 m · 110 m a pé · score 1033 | 937 m · 129 m a pé · score 1084 |
| Agrupamento Dinâmico | **mesma partição e ordem** (3+6, 4+5, 1, 2) · 937 m · score 1009 (−2,3%) | 5 paradas · **1,77 km** · score 1076 (−0,7%) |
| Melhor individual (Inserção Mais Econômica) | 1,85 km · score 1068 (+3,3%) | 1,86 km · score **1064 (−1,9%)** |
| Busca Conjunta | não rodou: exige o motor A\* por tempo | não rodou: mesmo motivo |

### 7.1 Teste A: a receita acertou, mas parou a moto no cruzamento

O Agrupamento Dinâmico reproduziu exatamente as suas paradas e a sua ordem. A única diferença é a
âncora da P2: a receita parou em `-22.982937, -43.209142`, a **~1 m do nó do cruzamento** Barão da
Torre × Garcia d'Ávila (vértice `-22.982936, -43.209151` do trajeto). Você parou ~12 m depois dele.

Os 24 s de vantagem da receita sobre você vêm só daí: a caminhada fica menor porque ela para dentro
do cruzamento. **Esse é um caso de violação da R6**, e o modelo premia isso porque não conhece a
regra. Com a R6, a receita teria de escolher entre antes e depois do cruzamento, como você fez.

### 7.2 Teste E: o modelo da rodada prefere dirigir o dobro

Pelo score da rodada, seu roteiro (937 m) perde para uma rota individual de 1,86 km. As causas são de
calibragem, não de busca:

1. **Motor sem trânsito.** A 45 km/h constantes e sem conversões nem semáforos, os ~900 m a mais
   custam só ~74 s. Você disse que o tempo conta conversões e semáforos, e o desvio cruza a Visconde
   de Pirajá.
2. **Caminhada cara demais.** 1,39 m/s com peso 1,5 equivale a ~0,93 m/s, mas o peso 1,5 é penalidade
   de preferência e não tempo. Pela sua regra (R7: tempo total), o peso deveria ser 1.

Conta grosseira, sem o atendimento:

| Configuração | Seu roteiro | Inserção (1,86 km) | Quem ganha |
|---|---|---|---|
| Rodada atual (45 km/h, a pé 1,39 m/s × 1,5) | 75 + 140 + 150 = 365 s | 149 + 15 + 180 = 344 s | Inserção, por ~21 s |
| Motor por distância, a pé 1,0 m/s × 1 | 75 + 129 + 150 = 354 s | 149 + 14 + 180 = 343 s | Inserção, por ~11 s |
| **Motor por tempo** (25 km/h + conversões + semáforos), a pé 1,0 m/s × 1 | ~155 + 129 + 150 ≈ 434 s | ~310 + 14 + 180 ≈ 504 s | **você, por ~70 s** (estimativa) |

**Só o motor por tempo faz o modelo concordar com você.** A rodada por tempo confirmou isso (7.4).

### 7.3 Teste E: onde a receita dinâmica errou

- **Endereço 4:** a receita achou a âncora na Barão da Torre, igual a você. Mas de novo em cima do
  cruzamento (R6).
- **Endereços 5 e 6:** o vizinho mais próximo, que monta a sequência base, deixou os dois por
  último. A receita mantém a ordem base fixa, então só pôde agrupá-los, e os ancorou na **Garcia
  d'Ávila**: depois do endereço 1, a moto dá uma volta de 836 m (Redentor → Joana Angélica →
  Nascimento Silva → Garcia d'Ávila). É exatamente o desvio que você evitou.
- **Por quê:** como a ordem é fixa, a receita não pode mover 5+6 para entre o 2 e o 1, na Redentor.
  É o risco que eu tinha previsto para a sequência base, agora confirmado.

### 7.4 Rodada com o motor por tempo (A\* com conversões e semáforos)

Receitas: Agrupamento Dinâmico, Inserção Mais Econômica e Busca Conjunta, mais o seu roteiro como
referência. A caminhada continuou a 1,39 m/s com peso 1,5 (fórmula "Tempo Balanceado"). O resultado
do E não depende disso: seu roteiro venceu mesmo com a caminhada penalizada.

| | Teste A | Teste E |
|---|---|---|
| **Seu roteiro** | score 1115 · 17min 55s | **score 1166 · 18min 39s · o melhor** |
| Agrupamento Dinâmico | **1091 (−2,2%)**, mesmas paradas e ordem | 1248 (+7,0%) |
| Inserção Mais Econômica | 1234 (+10,7%) | 1242 (+6,5%) |
| Busca Conjunta | 1591 (+42,7%): **1 parada, 723 m a pé** | 1652 (+41,7%): **2 paradas, 741 m a pé** |

**E: o modelo agora concorda com você.** A Inserção, que vencia na rodada por distância, agora perde
por 76 s. Eu tinha estimado ~70 s. O desvio que você evitou aparece no dossiê do Agrupamento
Dinâmico: a volta de 836 m até a Garcia d'Ávila custa **2min 37s, com 3 conversões à esquerda (22 s)
e 1 semáforo (15 s)**. A R3 está confirmada pelo cálculo.

**A: a única diferença continua sendo a R6.** O Agrupamento Dinâmico tem as mesmas paradas, ordem e
trânsito que você (937 m, 2min 36s, 1 semáforo, 3 conversões). Os 24 s de vantagem vêm só da âncora
da P2 parada no nó do cruzamento. Com a R6, a receita e você ficariam praticamente empatados.

**E: o Agrupamento Dinâmico continua errando pela ordem fixa** (7.3). Ele leva 5+6 para a Garcia
d'Ávila, no fim da rota.

**Busca Conjunta: falha de busca, não de modelo.** Pelo próprio objetivo dela (veículo + paradas +
caminhada, sem atendimento), a solução que ela devolveu no A custa 60 + 30 + 521 = **611 s**. O seu
roteiro custa 156 + 120 + 79 = **355 s**, e o do Agrupamento Dinâmico, ~339 s. Ou seja, ela devolveu
uma solução muito pior do que outras que o próprio objetivo dela sabe avaliar. Os diagnósticos do
`experimento-lab-A-tempo.json` apontam a causa provável:

- "atingiu um limite de geração": **10.000 configurações agrupadas** geradas e só **55
  avaliações** de rota feitas;
- "não aplica os limites legados de distância/circuito a pé": sem limite de caminhada, o espaço de
  grupos é dominado por grupos enormes (até os 6 endereços numa parada só). O limite de geração
  esgota antes de chegar às soluções boas.

A R2 ("a pé só até o próximo cruzamento") resolveria as duas coisas: corta os grupos absurdos e
deixa o limite de geração para as candidatas plausíveis. Outra proteção barata é incluir **sempre**
como candidatas iniciais as soluções das receitas simples (todas individuais e o resultado do
Agrupamento Dinâmico), para a busca nunca devolver algo pior do que elas.

## 8. Como reproduzir com algoritmo

Os problemas acima têm nome na literatura:

- **Covering Tour Problem** (Gendreau, Laporte e Semet, 1997): visitar um subconjunto de pontos de
  parada de modo que todo cliente fique a até *r* de uma parada visitada.
- **Generalized TSP (GTSP):** escolher exatamente uma âncora de cada grupo e ordenar.
- **Park-and-loop:** o veículo estaciona e o entregador faz um circuito a pé. É o caso de P2 e P4.
- **Directed Rural Postman / arc routing:** o laço da R1, que cobre ruas e não pontos.

A R7 ("comparar a pé e de moto pelo tempo total, mesmo com várias rodadas") é exatamente uma
**avaliação contrafactual**: para cada endereço, a rota inteira é recalculada com cada opção e a
de menor tempo fica.

Do caminho mais barato para o mais caro:

### 8.1 Rodar de novo A e E com a calibragem certa (feito em parte, 7.4)

No laboratório, com o mesmo romaneio:

- motor **`local-time`** (A\* por tempo: conversões e semáforos);
- caminhada **1,0 m/s**;
- fórmula com caminhada de **peso 1**: "Tempo Operacional Modelado" ou "Tempo de Veículo + Paradas +
  Caminhada", que é a fórmula da busca conjunta;
- rota aberta e 30 s por parada.

A rodada da seção 7.4 trocou só o motor e já respondeu o principal: com o trânsito, seu roteiro tem
o menor tempo no E. Falta repetir com 1,0 m/s e peso 1 para confirmar o par 3+6 do A, que é o caso
mais sensível à caminhada (seção 4).

### 8.2 Busca Conjunta de Paradas, Ordem e Âncoras (em andamento)

O worktree `anchor-refinement` tem uma receita nova, ainda **não commitada**
(`algorithms/jointRouteSearch.ts`, `joint-route-search-v1`). Ela busca grupos, ordem e âncoras
**juntos**, com A\* por tempo e busca local (LNS). É a resposta direta à falha da 7.3, porque não
fixa a ordem base. Ela também já exclui o tempo de entrega do objetivo.

O que eu procurei e **não** encontrei nela:

- **R6:** nenhuma menção a cruzamento ou interseção. Vai parar no nó do cruzamento como a dinâmica.
- **R2:** nenhum limite de caminhada ("não aplica os limites legados"). Na rodada da seção 7.4 isso
  produziu uma parada única com 723 m a pé, pior do que o seu roteiro pelo próprio objetivo dela.

Não mexi nesse worktree, porque é trabalho de outra sessão.

### 8.3 Filtro de candidatas de âncora (pequeno, implementa R2, R3 e R6)

Vale para a Busca Conjunta e para a dinâmica, no ponto onde as âncoras são geradas
(`generateAnchorAlternatives`):

1. **R6, excluir o cruzamento.** Descartar candidatas dentro da área do cruzamento: perto de nós
   onde se encontram três ou mais ruas, numa distância da ordem da meia-largura da rua transversal.
   Sobram os pontos antes e depois, e o objetivo escolhe o que der menos caminhada, como você faz.
2. **R2, limitar a caminhada até o próximo cruzamento.** Para um endereço numa transversal, aceitar
   a âncora na rua do laço só se o caminho a pé até a frente do endereço não atravessar outro
   cruzamento daquela transversal. Isso substitui o raio fixo.
3. **R3 e R7, manter as duas hipóteses.** A âncora padrão (entrar de moto) continua candidata. O
   tempo total decide. Com vários pacotes na mesma transversal, a hipótese "entrar com todos"
   aparece sozinha como grupo.

A distância exata da área do cruzamento sai do grafo: os nós com grau ≥ 3 já existem na malha
(`prepareTimeSearch` os usa como `junctions` para cobrar conversão).

### 8.4 Exato para casos pequenos (referência, não produto)

Com 6 endereços dá para enumerar **todas** as partições e âncoras candidatas da 8.3 e resolver
ordem e escolha com CP-SAT, ou com o OR-Tools de roteamento usando **disjunções** (uma âncora por
parada candidata). O OR-Tools já roda no laboratório (`providers/ortoolsServer.py`).

Não escala para 60+ endereços. Serve como **ótimo de referência** para dizer se o humano e as
heurísticas estão no ótimo do modelo. A R7 diz que o humano pode errar, e é este passo que mostraria
isso.

### 8.5 Laço primeiro, pontos depois (só se o resto não bastar)

Resolver primeiro um **arc routing dirigido** sobre as ruas que têm entrega, e depois fazer
*linear referencing* de cada endereço na aresta do laço alcançável a pé até o próximo cruzamento. A
ordem sai da posição ao longo do laço. É o modelo mais fiel ao que os vídeos mostram (R1), mas é um
motor novo, sem biblioteca pronta no projeto.

### Recomendação

O modelo com o motor por tempo já concorda com você nos dois testes. O que falta é busca e
candidatas, em três correções pequenas e independentes:

1. **R6 na geração de âncoras** (8.3, item 1): nada de âncora dentro do cruzamento. É a única
   diferença entre você e o Agrupamento Dinâmico no A, e afeta a P2 do E.
2. **Busca Conjunta:** limite a pé até o próximo cruzamento (R2, 8.3, item 2) e soluções simples
   como ponto de partida, para ela nunca devolver algo pior do que as receitas simples. Com a ordem
   livre, ela é a candidata natural para acertar o 5+6 do E.
3. **Confirmar a calibragem** com 1,0 m/s e caminhada de peso 1, para o par 3+6 do A.

Com 1 e 2, a expectativa é reproduzir A e E inteiros. A 8.4 (exato) só se ainda houver divergência.
A Busca Conjunta está num worktree de outra sessão, sem commit; as correções 1 e 2 cabem melhor
lá, na mesma tarefa (TASK-BG-081) ou numa tarefa nova, quando você decidir.
