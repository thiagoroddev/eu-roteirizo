# Medição da receita em Rust

A receita Âncoras na Rota do Operador, com o motor A* por tempo, tem duas partes quentes: a matriz (A* um-para-muitos) e a busca local de 200.000 avaliações. As duas estão em Rust, no mesmo WASM. A rota mostrada continua sendo a do TypeScript.

O relógio da rodada inteira soma os dois motores. A linha que vale é `Relógio Rust (os dois)`, e ela só aparece quando a matriz e o caminho coincidiram.

## Os dois juntos

| Romaneio | Malha em cache | TypeScript (A* + busca) | Rust (A* + busca) |
|---|---|---|---|
| 27/11, `run_2026-12-01T21-34-39-281Z` | 1.346 nós | 759 ms + 59.342 ms | **137 ms + 1.395 ms = 1,5 s** |
| 25/11, `run_2026-12-01T21-37-05-919Z` | 5.931 nós | 6.786 ms + 76.244 ms | **1.849 ms + 1.268 ms = 3,1 s** |

Nas duas, as durações da matriz coincidiram (22.952 e 33.672 pares) e o caminho coincidiu, com as mesmas 200.000 avaliações. Scores 12245,39 s e 15400,34 s, a mesma rota das rodadas anteriores.

A busca cai cerca de 40 a 60 vezes. O A* cai menos: 5,5 vezes na malha de 1.346 nós (759 ms para 137 ms) e 3,7 vezes na de 5.931 nós (6,8 s para 1,8 s). Na malha maior, o A* em Rust (1,8 s) passa a busca (1,3 s).

Sem o TypeScript, essas duas partes ficariam em 1,5 s e 3,1 s. A rodada inteira ainda levou 62 s e 91 s porque os dois motores rodaram.

## Busca local, antes do A* em Rust

| Romaneio | Busca em TypeScript | Busca em Rust |
|---|---|---|
| 27/11, `run_2026-12-01T21-11-15-543Z` | 62.099 ms | 1.375 ms |
| 25/11, `run_2026-12-01T21-08-28-522Z` | 79.039 ms | 1.262 ms |

O A* ainda era TypeScript: 800 ms e 7.297 ms.

## Fora do navegador

Caso sintético, 63 endereços e 200.000 avaliações, Rust nativo no PC: 633 ms. Não é um romaneio.
