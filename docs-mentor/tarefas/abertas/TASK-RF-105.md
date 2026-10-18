# TASK-RF-105 · Calcular referência cinemática e equivalências no inspetor do Lab

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-18--calibracao-de-tempos-referencia-no-laboratorio-revisao-d/fatias/d-modelo-cinematico.md
<!-- mentor:plano:inicio sha256="40b636b2671a6d0c0f56ff500e8556c454e798c44d4fa8a05afc399f4bcbca64" -->

# Fatia D — Cálculo cinemático de referência no inspetor

## Estado e autorização

A, B e C fornecem régua, persistência de observações e comparação empírica. Esta fatia acrescenta a estimativa cinemática que faltava no objetivo original: calcular, para o trecho atualmente inspecionado, o tempo de movimento com aceleração e frenagem, somar as mesmas penalidades de eventos que o motor já recebe e derivar velocidades constantes equivalentes.

Em 18/10/26, o usuário pediu que o plano fosse atualizado e autorizou prosseguir. O corpo do card deve exibir automaticamente o cálculo; o cadastro e a consulta de registros observados ficam exclusivamente no modal aberto por um botão no cabeçalho, ao lado de Copiar.

A TASK-RF-104/C está concluída, integrada e enviada no commit 3189e52. D foi cadastrada como RF-75/TASK-RF-105 e será executada em ramo/worktree próprios. A limpeza automática do worktree antigo de C ficou pendente devido a um experimento de outra sessão na pasta principal; isso não bloqueia D.

## Problema

O tempo do motor representa o modelo atual do Lab. O registro observado oferece uma referência empírica quando houver medição. Falta uma terceira referência calculada com uma hipótese cinemática explícita: partindo e terminando parado, a moto acelera, pode manter velocidade de cruzeiro e freia; depois recebe os eventos temporais que o trecho já conhece.

O propósito é comparar três perguntas diferentes, sem confundir movimento com espera:

1. Qual velocidade constante, em km/h, reproduz o tempo de deslocamento do motor, excluindo semáforos e conversões?
2. Quanto tempo leva o modelo cinemático para o movimento e, depois, qual é o total com as penalidades existentes do motor?
3. Qual velocidade constante reproduz apenas o tempo de movimento do modelo cinemático, excluindo essas penalidades?

O card mantém a previsão total do motor que já exibe. A nova seção não grava resultado nem alimenta custos, ranking ou solvers.

## Descoberta no código existente

- RouteLeg já fornece vehicleDistanceMeters, vehicleDurationSeconds e, para A* por tempo/Valhalla, timeBreakdown e timeEvents em core/types.ts.
- timeBreakdown.travel.seconds representa movimento sem os eventos listados nas parcelas; o screenshot validado mostrou 19 s de movimento em 262 m, com 15 s de semáforo e 34 s de total do motor.
- core/timeAudit.ts documenta parcelas e expõe parcelsSeconds. Proteções contam para escolha de caminho e ficam fora do tempo.
- Para Valhalla, o código documenta que semáforos aparecem com zero segundo no breakdown; a fatia usará a parcela reportada pelo motor sem inventar espera.
- LegInspector já exibe o tempo estimado, distância, decomposição de eventos e atualmente contém o cadastro e a lista de observações.
- A comparação observada de C mantém registros e sua persistência. D só desloca a interface desse fluxo para um modal; não cria armazenamento ou formato de dados novos.

## Fórmulas e parâmetros

Trabalhar em metros, segundos e m/s. Perfil inicial demonstrativo:

- distância viária do trecho: D = vehicleDistanceMeters;
- velocidade limite de referência: Vmax = 40 / 3,6 = 11,111... m/s;
- velocidade inicial e final: v0 = vf = 0;
- aceleração constante: a = 2 m/s²;
- desaceleração de frenagem, informada como magnitude positiva: b = 4 m/s².

Esses valores são hipóteses visíveis do modelo, escolhidas para produzir uma primeira régua comparável ao exemplo discutido. Não são medições oficiais de uma Honda CG 160 nem garantia de que cada condutor acelere ou freie assim. A função pura receberá os parâmetros como objeto para permitir comparação e futura calibração; a interface da fatia usa os valores iniciais fixos e identifica o perfil/hipóteses.

### Trecho suficiente para alcançar Vmax

Distância de aceleração:

d_acel = (Vmax² - v0²) / (2a)

Distância de frenagem:

d_freio = (Vmax² - vf²) / (2b)

Se D >= d_acel + d_freio:

d_cruzeiro = D - d_acel - d_freio

T_movimento = (Vmax - v0)/a + d_cruzeiro/Vmax + (Vmax - vf)/b

### Trecho curto, sem cruzeiro

Se D < d_acel + d_freio e v0 = vf = 0, a velocidade de pico abaixo de Vmax é:

v_pico = sqrt(2 D a b / (a + b))

T_movimento = v_pico/a + v_pico/b

D = 0 produz tempo e distâncias iguais a zero. A velocidade equivalente fica indisponível quando distância ou tempo de movimento não permitem uma divisão definida. Entradas negativas, não finitas ou parâmetros não positivos produzem estado indisponível/erro de domínio; não devem renderizar Infinity ou NaN.

### Três valores comparáveis

1. Equivalente constante do motor, só movimento:
   V_motor_eq = 3,6 × D / T_motor_movimento
   T_motor_movimento vem exclusivamente de timeBreakdown.travel.seconds. Não derivar por subtração de vehicleDurationSeconds, pois arredondamentos e fontes dos motores podem divergir. Não usar o total estimado do card.

2. Modelo dinâmico:
   T_dinâmico_total = T_dinâmico_movimento + T_eventos_motor

   T_eventos_motor é a soma única das parcelas seconds de signals, straight, rightTurns, leftTurns e uTurns de timeBreakdown. A parcela protections é excluída. Não somar também timeEvents: eles detalham os mesmos eventos e causariam duplicidade.

3. Equivalente constante do modelo dinâmico, só movimento:
   V_dinâmico_eq = 3,6 × D / T_dinâmico_movimento

Mostrar a decomposição do movimento (aceleração, cruzeiro se houver, frenagem), as penalidades por tipo e o total cinemático. Arredondar só na apresentação, sem arredondar intermediários. O tempo total calculado deve ser comparável ao vehicleDurationSeconds que já aparece no cabeçalho do inspetor.

Se o trecho não trouxer timeBreakdown, não assumir que penalidades são zero: declarar que o total dinâmico não pode ser calculado com os dados deste motor. A função pode retornar movimento isolado quando D for válido, mas deve deixar claramente indisponível a soma total e o item 1 sem T_motor_movimento.

## Conferência numérica de referência

Com D = 262 m, Vmax = 40 km/h, a = 2 m/s² e b = 4 m/s²:

- d_acel = 30,86 m e T_acel = 5,56 s;
- d_freio = 15,43 m e T_freio = 2,78 s;
- d_cruzeiro = 215,70 m e T_cruzeiro = 19,41 s;
- T_dinâmico_movimento = 27,75 s;
- se o motor informa 19 s de movimento e 15 s de eventos: V_motor_eq = 49,64 km/h;
- T_dinâmico_total = 42,75 s;
- V_dinâmico_eq = 33,99 km/h.

A diferença entre esse total e os 34 s do motor é uma comparação, não uma afirmação de qual valor é real. A observação persistida pode oferecer evidência de campo para essa pergunta.

## Interface

### Corpo do card Inspeção de trecho

- Calcular sempre que o trecho selecionado mudar; não exigir botão “calcular”.
- Substituir integralmente a área atual de registro/listagem “Tempo observado” por uma seção de cálculo automático.
- Mostrar os três itens com rótulos que distingam tempo de movimento, penalidades e total; mostrar as duas velocidades constantes equivalentes.
- Exibir hipóteses, decomposição de aceleração/cruzeiro/frenagem e origem/valores das penalidades para tornar o cálculo auditável.
- Em estado sem dados, rota desconectada ou breakdown ausente, explicar o que não pôde ser calculado; não tratar dado ausente como zero.
- Nenhum tempo observado, formulário, histórico ou resultado individual de registro deve aparecer no corpo do card.

### Cabeçalho e modal de observações

- Adicionar junto a Copiar um botão “Registrar tempo observado”.
- O botão abre modal acessível, com título, foco inicial e fechamento por teclado; usar as primitivas Dialog/Button/Input já existentes.
- Mover para esse modal o formulário e a visualização dos registros observados do caminho selecionado. Preservar as ações de adicionar/remover e a persistência já implementada em C.
- Fechar e abrir de novo deve mostrar os registros persistidos. O modal nunca altera a conta do motor nem o novo cálculo cinemático.
- Sem modal aberto, nada sobre registro observado é exibido no card. O cálculo automático permanece visível.

## Limites e riscos

- A hipótese calcula apenas a aceleração inicial e a frenagem final da perna. Não modela paradas/reacelerações por semáforos, velocidade de curva, troca de marcha, inclinação, aderência, resistência ao rolamento, aerodinâmica, carga variável ou comportamento individual. Eventos entram como penalidades já estimadas pelo motor, uma única vez.
- A massa seca de 119 kg da CG e os 70 kg do piloto totalizam cerca de 189 kg antes de combustível/equipamento, mas massa não participa da fórmula enquanto a e b forem entradas assumidas. Não inferir a aceleração real apenas da massa e potência nominal.
- Uma velocidade equivalente é específica desse trecho/configuração; não é automaticamente uma velocidade global correta para todas as classes de via.
- Penalidades de evento mantêm a cobertura/fidelidade do breakdown atual do motor. O cálculo não detecta semáforos ausentes no OSM nem corrige a implementação do Valhalla.
- Não alterar solvers, rankings, tempo previsto do motor, configuração global, persistência, snapshots ou serviço externo. Sem trânsito, animação ou simulador nesta fatia.

## Reuso e arquivos previstos

Arquivos de produção (4):

- __utilidades-back-office__/routing-lab/core/kinematicTravelTime.ts — função pura, validação de domínio e segmentos do movimento.
- __utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx — cálculo derivado, substituição do conteúdo inline e botão no cabeçalho.
- __utilidades-back-office__/routing-lab/browser/components/ObservedTravelDialog.tsx — registro/lista no modal usando callbacks e persistência existentes.
- __utilidades-back-office__/routing-lab/browser/labels.ts — rótulos de velocidade, tempo e hipóteses.

Testes (4):

- __utilidades-back-office__/routing-lab/core/kinematicTravelTime.test.ts — fórmulas, curto/longos, limites e valores conhecidos.
- __utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx — itens 1–3, eventos sem duplicidade, atualização por trecho e corpo sem registros.
- __utilidades-back-office__/routing-lab/browser/components/ObservedTravelDialog.test.tsx — modal, formulário/lista restritos ao modal e persistência/reabertura.
- __utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx — adaptar o teste integrado existente de IndexedDB e histórico para fechar/reabrir o modal e confirmar que a medição não vaza para o card.

Reutilizar RouteLeg/TimeBreakdown/timeEvents em core/types.ts, labels e utilitários de core/timeAudit.ts, o formato observado existente, callbacks do LegInspector, formatação de duração vigente, Dialog/Button/Input, ADR-012/013 e padrões React/Tailwind/Vitest. Não adicionar dependência. Revisar a superfície dos arquivos após integrar C; se os caminhos ou props diferirem, atualizar o plano da tarefa antes de codificar.

## Decisões, habilidades e avaliação

- ADR-012: oito arquivos mantidos, carga G (5–12); coeso porque o cálculo, a apresentação e a separação modal/card entregam uma única comparação verificável.
- ADR-013: testes determinísticos sem rede; o cálculo é puro e persistência recebe doubles locais.
- React/estados de UI: docs-mentor/padroes-de-stack/react.md e tailwind.md; reutilizar Dialog existente, sem criar primitiva.
- Solvers de roteirização: separar custo do solver, modelo de referência e ranking; não editar o motor de produção.
- test-design: oráculos numéricos, limites e teste discriminatório contra soma dupla ou uso de tempo total.
- ui-design: estados vazio/dado inválido/sucesso, foco e modal acessível.

Avaliação:
- Planejamento: carga M, complexidade moderada, dimensão dominante incerteza, perfil geral, effort médio.
- Execução: carga G, complexidade alta, dimensão dominante validação_discriminatoria, perfil avançado, effort alto.

## Critérios de aceite e validação

1. Com 100 m e os parâmetros padrão, calcular cerca de 13,17 s de movimento, sem penalidades quando breakdown presente e zerado.
2. Com 200 m e os parâmetros padrão, calcular cerca de 22,17 s de movimento.
3. Com 262 m, 19 s de movimento do motor e 15 s de penalidades, exibir 49,64 km/h no item 1, 42,75 s no item 2 e 33,99 km/h no item 3.
4. Itens 1 e 3 excluem todas as penalidades. Item 2 inclui uma vez semáforos/conversões/cruzamentos informados, exclui protections e não soma timeEvents de novo.
5. Em trecho curto, não inventar trecho de cruzeiro e limitar v_pico a Vmax; testar fronteira onde o cruzeiro é zero.
6. Entradas inválidas, distância zero, movimento ausente e breakdown ausente têm saídas explícitas, sem NaN/Infinity e sem converter falta de dados em zero.
7. Ao selecionar outro trecho, todos os valores são recalculados para seus dados; mostrar resultado não dispara roteamento nem muda tentativa/ranking.
8. O corpo contém o cálculo e nenhuma amostra, formulário ou texto de registro observado. O botão ao lado de Copiar abre o modal; registros e formulário só aparecem dentro dele e continuam persistidos ao fechar/reabrir.
9. Registrar validação manual no navegador: conferir o trecho de 262 m com parcelas conhecidas, abrir e fechar o modal, criar/consultar um registro e confirmar que o corpo do card continua apenas com a seção cinemática.

## Refinamento de validação após implementar o modal

O teste integrado existente de LaboratoryPage pressupunha cadastro e mediana visíveis na bancada. O modal torna o restante da página inerte enquanto aberto; o teste passa a fechá-lo antes de usar exportação/histórico e a reabri-lo para consultar a medição persistida. Acrescenta-se apenas esse arquivo de teste ao escopo, mantendo a autorização e o comportamento de produto já aprovados.

<!-- mentor:plano:fim -->

## Desfecho e Validação Real

Implementação entregue para validação, tarefa permanece aberta. O inspetor calcula automaticamente as três referências previstas e usa somente a parcela travel do motor nas velocidades equivalentes. A soma temporal inclui uma única vez signals/straight/rightTurns/leftTurns/uTurns; protections e timeEvents não são somados. O resultado é derivado, sem alterar motor, solver ou ranking.

O registro observado foi movido integralmente ao modal Registro no cabeçalho, ao lado de Copiar, preservando os callbacks e IndexedDB existentes. O corpo não contém formulário, amostras ou comparação manual.

### Evidências observadas

- Gates do Mentor: tipos, lint, testes e build aprovados. Suíte completa: 191 arquivos e 2299 testes aprovados.
- Oráculos numéricos: 100 m = 13,1667 s; 200 m = 22,1667 s. Perfil padrão 40 km/h, aceleração 2 m/s² e frenagem 4 m/s².
- Navegador local em porta 5185, com pacote sintético importado pela interface: distância 262 m, movimento do motor 19 s e semáforo 15 s. A interface mostrou 49,64 km/h para motor, movimento calculado 27,75 s, total 42,75 s e equivalente do modelo 33,99 km/h.
- Criada amostra explicitamente fictícia de 31,75 s, perfil “Teste sintético da interface”. Após fechar e reabrir o modal, a amostra e comparação continuaram presentes; corpo do inspetor permaneceu apenas com cálculo automático. Evidências visuais locais: /tmp/task-rf105-card.jpg e /tmp/task-rf105-modal.jpg.
- Revisão leve da própria sessão registrada sem achados concretos; não constitui revisão independente.
- Validação humana recebida em 18/10/2026: o usuário confirmou “ok, validado” após a conferência matemática de 90 m e enviou captura da interface atual com os três itens e o botão Registro. Sugestão: selecionar um trecho conhecido, conferir os três itens, abrir Registro ao lado de Copiar e fechar/reabrir para consultar uma medição.

### Armadilhas e limites

O teste integrado anterior pressupunha dados manuais inline e interação com o fundo enquanto o modal permanecia aberto. Foi atualizado para fechar o modal antes de usar histórico/exportação e reabrir para consultar persistência. O escopo de validação passou a oito arquivos, registrado no plano antes dos gates finais.

A porta 5174 já estava ocupada; o Lab desta fatia ficou em 5185 sem encerrar outro servidor. O serviço OSM retornou 502 durante a conferência; foi usado cenário sintético com parcelas conhecidas, sem afirmar validação do grafo ou do comportamento físico. A importação usa alerta nativo de confirmação; esse alerta precisou ser dispensado para continuar a inspeção.

Os parâmetros são hipóteses explícitas, não medições de desempenho da CG 160. Aceleração e frenagem ocorrem nos extremos da perna; não há simulação de parada/retomada em cada evento. A velocidade equivalente vale para a distância e perfil daquele trecho. Dados ausentes não se tornam penalidades zero.

Varredura obrigatória: nenhum novo problema concreto de segurança, exposição de dados pessoais, performance, requisito contradito ou gate vazio identificado no escopo desta mudança.

```json mentor:memoria
{
  "resultado": "Referência cinemática automática e duas velocidades equivalentes no inspetor; registros manuais restritos ao modal. Quatro gates aprovados; entrega validada pelo usuário e aberta aguardando autorização de fechamento.",
  "aprendizados": [
    "O tempo de movimento vem de timeBreakdown.travel.seconds, sem subtrair o total arredondado.",
    "Modal torna o fundo inerte; testes de histórico devem fechá-lo antes de interagir com a bancada.",
    "A validação visual sintética confere valores e persistência, sem medir precisão física."
  ],
  "limites_conhecidos": [
    "Perfil assumido 40 km/h, a=2 m/s², b=4 m/s²; saída/chegada paradas.",
    "Não simula frenagem e retomada em cada evento; usa penalidades atuais do motor.",
    "Equivalência de velocidade é específica do trecho; validação humana recebida; fechamento ainda não autorizado."
  ]
}
```

### Confirmação humana

Usuário: “ok, validado”. A captura atual exibe os três itens, incluindo motor 25 km/h, total calculado 33,77 s e equivalente do modelo 35,04 km/h. A outra captura mostra a interface anterior como referência; não é evidência de mudança adicional solicitada. A tarefa permanece aberta, sem novo commit, integração ou push nesta etapa.
