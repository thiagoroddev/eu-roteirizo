# TASK-BG-108 · No traco, portas da mesma calçada entram na parada em escada de 30, 15 e 5 metros

<!-- mentor:plano:inicio -->

A parada nasce na primeira porta que o carro passa. Na mesma rua e do mesmo lado, a porta seguinte entra se a distância até a anterior for menor que o degrau da vez: 30 m, depois 15 m, depois 5 m. A quinta porta abre outra parada, e o degrau volta a 30 m. Um salto maior que o degrau atual faz o mesmo.

O outro lado entra na mesma parada se estiver a menos de 30 m da última porta do mesmo lado. Essa travessia não gasta degrau e não vira a referência do próximo número do lado original. Uma travessia de 30 m ou mais, ou mudar o nome da rua, fecha a parada. A porta seguinte começa outra, com o primeiro degrau de novo em 30 m. Porta a menos de 3 m do eixo da via não conta como troca de lado.

O carro fica na primeira porta do grupo. Recuar o traço tira a última porta. Grupo feito no laço não entra nessa conta. Endereço posto à mão na parada permanece.

A extensão da parada é a distância da primeira porta até a última. Os três degraus, no limite, somam pouco menos de 50 m. Somar as posições das portas (0 + 20 + 32 + 36 = 88) não é a extensão: nesse exemplo a parada tem 36 m.

Arquivos: `src/utils/routing/gestureCapture.ts`, `src/components/map/GestureRouteOverlay.tsx`, `src/utils/routing/builder.ts`, `src/pages/MapPage.tsx` e os testes da captura e do redutor.

<!-- mentor:plano:fim -->

## Resumo da correcao

O traçado deixava uma parada por porta. Agora as portas seguidas da mesma calçada entram na última parada pela escada 30, 15 e 5. O outro lado entra se a travessia tiver menos de 30 m. Outra rua abre parada nova.

## Aprendizados ou armadilhas

A extensão é da primeira porta até a última, não a soma das posições. O laboratório de agrupamento não foi mexido.

Nada a reportar em segurança, dado pessoal, performance, requisito contradito ou gate vazio.

## Roteiro Sugerido de Validacao Manual (Usuario)

```
npm --prefix /run/media/thiagorod/HD-Ubuntu/repo-meus-ubuntu/eu-roteirizo-wt/task-TASK-BG-108 run dev
```

1. No Meu roteiro, puxe o carro por uma calçada com portas próximas. As quatro primeiras, dentro de 30, 15 e 5 m, ficam numa parada só. O carro permanece na primeira.
2. A quinta porta, ou um vão maior que o degrau, abre outra parada.
3. Uma porta do outro lado a menos de 30 m entra na parada. A 30 m ou mais, ou depois de entrar noutra rua, abre outra parada.
4. Recue o carro. A última porta sai da parada. A parada some quando o traço volta antes da porta que a criou.
5. Inclua um endereço à mão numa parada já feita e continue o traço. Esse endereço continua nela.

## Desfecho e Validacao Real

O agrupamento automático ocorre, mas não do jeito esperado na rua. Na Francisco Otaviano, o 15 e o 17 entraram juntos e o 23 ficou sozinho. O 20, do outro lado, era a suspeita: ele virava a porta de referência e gastava o degrau. A conta passou a medir o próximo número do mesmo lado a partir do 17, e a travessia subiu de 20 para 30 metros. Mesmo assim o trecho continuou igual na tela. As paradas da Nossa Senhora de Copacabana 1344 e 1335 também continuaram separadas.

O operador pediu para fechar e só registrar essa pendência, sem mais ajuste nesta tarefa. Ela ficou na reserva como `TASK-BG-109`. A parada já salva não se reagrupa até o carro passar de novo, e o servidor precisa ser o desta pasta de trabalho.

Os 25 testes da captura, incluindo a escada, o outro lado, a outra rua e o laço, passaram. Tipos, lint, suíte inteira e build não foram rodados como gate. Nada a reportar em segurança, dado pessoal, performance, requisito contradito ou gate vazio.
