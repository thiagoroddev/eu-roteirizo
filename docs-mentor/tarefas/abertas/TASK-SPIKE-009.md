# TASK-SPIKE-009 · Medir o calculo da receita Ancoras em Rust compilado para WASM contra o TypeScript no mesmo romaneio

<!-- mentor:plano:inicio -->

O teste aprovado e a receita Ancoras na Rota do Operador com o motor A* por tempo. Nao e o A* por distancia e nao e o Valhalla.

As 200.000 operacoes da tabela sao avaliacoes da busca local sobre a matriz ja pronta. O A* por tempo roda antes, no preparar do motor. A receita agora grava os tres relogios no diagnostico. O Rust entra na parte que esse relogio mostrar como o minuto.

O caso medido e o romaneio `__utilidades-back-office__/romaneios/27-11-2026 THIAGO SILVA RODRIGUES.xlsx`, receita Ancoras na Rota do Operador, motor A* por tempo, rota aberta, partida `-22.983313, -43.191906`. A rodada `run_2026-12-01T20-13-26-058Z` levou 58,3 s e 200.000 operacoes. Esse e o piso no PC.

<!-- mentor:plano:fim -->

## A resposta

A busca local e o A* por tempo rodaram em Rust no navegador. Nas duas malhas as duracoes da matriz coincidiram e o caminho coincidiu, com as mesmas 200.000 avaliacoes.

- 27/11, `run_2026-12-01T21-34-39-281Z`, 1346 nos: TypeScript 759 ms + 59342 ms. Rust 137 ms + 1395 ms = 1532 ms. Score 12245,39 s. 22952 pares.
- 25/11, `run_2026-12-01T21-37-05-919Z`, 5931 nos: TypeScript 6786 ms + 76244 ms. Rust 1849 ms + 1268 ms = 3117 ms. Score 15400,34 s. 33672 pares.

A busca cai cerca de 40 a 60 vezes. O A* cai 5,5 vezes na malha pequena e 3,7 vezes na grande. Na malha de 5931 nos o A* em Rust (1,8 s) fica maior que a busca (1,3 s). O relogio da rodada inteira ainda soma o TypeScript: 62 s e 91 s.

## O que foi descartado

Valhalla e OSRM: outro motor e outro resultado. Rust nativo so no PC: mede o teto, nao o celular.

## A tarefa que isto destrava

Nenhuma ainda. Se o WASM ficar abaixo do piso com o mesmo caminho, a troca do miolo vira outra tarefa. Se nao, o solver continua em TypeScript.

## Desfecho e Validacao Real

Medido no laboratorio, porta 5182, com a receita Ancoras e o motor A* por tempo. O WASM devolveu a mesma matriz e o mesmo caminho nas duas malhas quando a caminhada ja estava calculada: 1,5 s na malha de 1346 nos e 3,1 s na de 5931 nos. Esse numero nao inclui o circuito a pe. Na rodada `run_2026-12-01T21-59-45-915Z` o A* ficou em 152 ms e a busca, chamando o circuito a pe em JavaScript, ficou em 64282 ms. A matriz de caminhada passou para o Rust; a busca deixa de chamar o TypeScript a cada grupo. Os 11 testes da receita passaram.
