# TASK-BG-071 · Laboratorio: achados da revisao leve da TASK-BG-068 (ordem da secao de caminhada, velocidade padrao, texto do mapa)

<!-- mentor:plano:inicio sha256="e6a7dcdaadeb55fcf4731ebcd6f30a501fd8f638706a4445cd5c1c77101390c4" -->

## Plano (08/10/26)

Achados da revisao leve da TASK-BG-068 (`node mentor.mjs task revisar TASK-BG-068`, feita depois do fechamento; o registro so aceita tarefa aberta, por isso os achados vieram para esta tarefa):

1. **Recomendacao** · `__utilidades-back-office__/routing-lab/core/exportReport.ts` (~601): a secao de caminhada ordenava as paradas pelos digitos do rotulo ("Parada #N"); se o rotulo ganhasse o endereco, "Parada #3 · Rua X, 450" viraria 3450. Correcao: ordenar pela `routeSequence` gravada.
2. **Recomendacao** · `__utilidades-back-office__/routing-lab/core/runner.ts` (~455): tempo do trecho final caia em 1 m/s com velocidade 0; o resto do laboratorio usa o padrao (1,39 m/s). Correcao: `DEFAULT_OPERATIONAL_ASSUMPTIONS.walkingSpeedMps`.
3. **Observacao** · `__utilidades-back-office__/routing-lab/core/exportReport.ts` (~606): "No mapa, so o 1o e o ultimo endereco... coincidem" fica falso com a BG-070 (popup de todo endereco). Correcao: frase sobre o circuito a pe, verdadeira antes e depois.

Descartados na revisao: RNF-21 (o laboratorio nao tem modulo de log; lacuna anterior) e RNF-20 (o rotulo gravado e o mesmo texto de notas que ja esta no cenario e no dossie, local).

- `__utilidades-back-office__/routing-lab/core/exportReport.ts` - secao 'Caminhada da ancora ate cada endereco' ordena pela routeSequence gravada (nao pelos digitos do rotulo); texto troca 'No mapa, so o 1o e o ultimo...' por frase sobre o circuito a pe, que continua verdadeira depois da BG-070
- `__utilidades-back-office__/routing-lab/core/runner.ts` - tempo do trecho final cai na velocidade a pe padrao do laboratorio (DEFAULT_OPERATIONAL_ASSUMPTIONS) em vez de 1 m/s quando a velocidade vem 0
- `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` - ordem da secao segue a rota mesmo com a evidencia fora de ordem

Avaliacao: P/P, baixa. Habilidades: `test-design`. Gates via `node mentor.mjs task gates TASK-BG-071`; revisao leve antes do Portao 2.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- Achado 3 resolvido agora, nao na BG-070: a frase nova ("o circuito a pe so passa por ela no 1o e no ultimo endereco") e verdadeira com ou sem os popups, entao nao ha motivo para deixar texto que vai envelhecer.
- Achado 2 sem teste proprio: as premissas ja chegam mescladas com o padrao (`runner.ts` ~166); o ramo so ativa com velocidade 0 explicita e a troca e de constante por constante do projeto.

## O que nao foi feito, e por que
- RNF-21 (log estruturado) e RNF-20 (rotulo com texto de notas): descartados na revisao, lacuna anterior e nenhum canal novo de dado.

## Testes de descoberta
Nenhuma.

## Aprendizados
Ver bloco de memoria.

## Roteiro Sugerido de Validacao Manual (Usuario)
Copiar o dossie de uma rodada agrupada e conferir que a secao "Caminhada da ancora ate cada endereco" segue Parada #1, #2, ... e abre com a frase sobre o circuito a pe. Orientativo, sem bloqueio.

## Desfecho e Validacao Real
Sem validacao manual (protótipo, mudanca de ordem e texto coberta por teste). Gates: tipos, lint, testes (suite inteira) e build aprovados via `task gates`. Revisao leve registrada antes do Portao 2.

```json mentor:memoria
{
  "resultado": "Achados da revisao leve da BG-068 resolvidos: secao de caminhada ordenada pela rota, velocidade padrao do laboratorio no trecho final, frase do dossie sem afirmacao sobre o mapa.",
  "aprendizados": [
    "task revisar --registrar so aceita tarefa aberta: a revisao leve tem de rodar antes do Portao 2; achado de tarefa fechada vira tarefa nova.",
    "plano.habilidades e lista de objetos { nome, motivo, origem }; lista de strings passa calada pela validacao e a revisao imprime 'undefined'."
  ],
  "limites_conhecidos": []
}
```
