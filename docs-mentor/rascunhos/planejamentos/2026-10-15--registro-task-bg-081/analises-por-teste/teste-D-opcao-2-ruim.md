> Arquivo histórico da TASK-BG-081 (Codex), preservado sem alterações de conteúdo em 15/10/2026. Os links locais viraram texto porque os arquivos de origem foram descartados. O resumo e o destino de cada ideia estão no `README.md` desta pasta.

# Teste D — opção 2 (ruim): do vídeo às hipóteses de algoritmo

## Fontes e estado final salvo

Análise restrita ao novo caso desta pasta, aplicando `analisar-raciocinio-de-roteirizacao`. Vídeo observado por amostragem de 1 quadro/s ao longo de toda a duração (36,93 s), com capturas e exportação final. Tempos da linha do tempo são aproximados. Dados exportados e resultados de laboratório não são novas execuções desta revisão.

| Fonte | Versão identificada | SHA-256 (prefixo) |
|---|---|---|
| `Dossie-D-opcao2-distancia.md` | dossiê gerado da rodada | `89665941bcb5` |
| `Dossie-D-opcao2-tempo.md` | dossiê gerado da rodada | `d4fc6d0aaad2` |
| `Teste-D-opcao-2.json` | 2026-10-15T01:15:36.384Z | `7272d4bc7c22` |
| `experimento-D-opcao-2-tempo.json` | 2026-10-15T03:28:04.609Z | `bec8a70798e0` |
| `experimento-lab-D-2-distancia.json` | 2026-10-15T02:49:02.137Z | `c3540daa5abb` |
| `teste-D-opcao-2-ruim.webm` | arquivo fornecido | `af7fb959afd7` |
| `teste-D-opcao2-dados.png` | arquivo fornecido | `38fb409b192f` |
| `teste-D-opcao2-visao.png` | arquivo fornecido | `0c0743940af0` |
| `../romaneio-teste-d-4-paradas.xlsx` | romaneio compartilhado pelas duas opções | `0072b21160e2` |

Partida salva: `-22.982248967548554, -43.20698350667954`. Término livre nos protocolos do laboratório. Exportação final: `2026-10-15T01:15:36.384Z`.

| Parada | Endereços na ordem salva | Âncora `(lat, lng)` | Origem da âncora no JSON |
|---|---|---|---|
| P1 | 1 | `-22.982604726, -43.206996375` | editada |
| P2 | 3 | `-22.983051239, -43.207106715` | editada |
| P3 | 2, 4 | `-22.982993161, -43.208148472` | padrão |

Os números de endereço são as terminações dos IDs `addr:residencial|N`; P1/P2 são posições na sequência. As coordenadas acima são arredondadas apenas para leitura; a referência exata permanece no JSON.

## O que a alternativa ruim revela

**Observado:** a sequência é `[1] → [3] → [2,4]`. O endereço 1 é atendido primeiro, mas o veículo é retirado da Redentor e colocado na Maria Quitéria. Depois, a âncora do 3 também é movida para a Barão da Torre. A edição de âncora consegue economizar percurso veicular; a ordem inicial ainda pode produzir caminhada desnecessária no total.

| Intervalo aproximado | Evidência visual | Interpretação limitada pela evidência |
|---|---|---|
| 0–10 s | Seleciona 1 e cria P1 na Redentor; prévia mostra laço | O endereço 1 foi priorizado nesta hipótese |
| 11–15 s | Move âncora para Maria Quitéria; circuito de cerca de 178 m | Evita o laço inicial trocando-o por caminhada de ida e volta |
| 17–21 s | Seleciona 3 e cria P2 | Continua descendo em direção à Barão |
| 22–26 s | Move âncora de 3 para Barão; caminhada de cerca de 36 m | A mesma ideia de servir uma transversal a pé volta a aparecer |
| 27–31 s | Cria P3 com 2+4 | Fecha a rota curta de veículo na Barão |
| 32–36 s | Mostra cerca de 206 m de veículo e 244 m a pé | Custo final permite confrontar a opção 1 |

**Hipótese, confiança alta sobre o mecanismo e média sobre a intenção:** a decisão inicial parece vantajosa comparada apenas ao acesso imediato de veículo ao endereço 1. Entretanto, a opção 1 deixa esse endereço para quando o carro chega à Redentor pelo outro lado. Não há confirmação de que o humano tenha seguido uma regra gulosa ao montar a opção ruim; ela pode ter sido criada deliberadamente como contraprova.

## O que o algoritmo deve aprender com a comparação

O grupo `{2,4}` existe nas duas alternativas; a ordem interna e a âncora representante mudam, mas a grande diferença é quando e de onde atender 1. Uma melhoria local de âncora pode estar correta dentro da sequência escolhida e ainda perder para outra sequência. O teste exige que a busca consiga abandonar uma primeira escolha e reexaminar o roteiro.

A análise e os valores comparativos do par estão em opção 1 (`../opcao-1-melhor/analise-algoritmica.md`). Os dois registros por tempo têm o mesmo grafo, partida, término e premissas. O tempo físico sem serviço constante é 312,61 s nesta opção contra 298,72 s na opção 1, na configuração exportada a 1,3889 m/s. A ponderação da caminhada amplia a diferença de score; não deve substituir o objetivo humano de tempo puro.

## Formas de tentar reproduzir a escolha correta

| Hipótese | Mudança proposta | Critério que pode refutá-la |
|---|---|---|
| D4 — reordenação com reotimização das âncoras | Mover `[1]` do início para o fim e recalcular sua melhor âncora e todas as pernas afetadas | Mudar a ordem mantendo a âncora na Maria Quitéria pode esconder a oportunidade e concluir errado que adiar não ajuda |
| D5 — busca com mais de uma trajetória parcial | Conservar alternativas que deixam 1 pendente e outras que o atendem já, avaliando o custo de completar ambas | Parar na melhor primeira parada pode eliminar a opção boa antes da comparação completa |
| D6 — limite inferior para podar | Só descartar uma alternativa quando o menor custo possível de sua conclusão já não puder vencer a melhor solução completa | “Caminhada longa” ou “passa de um cruzamento” por si só não é uma prova de dominância |

## Experimentos propostos — não executados nesta revisão

1. Começar da opção 2 apenas como diagnóstico e aplicar quatro movimentos: mover 1 para o fim; mudar sua âncora; fazer ambos; liberar também os demais grupos. Medir cada delta com o mesmo avaliador.
2. Comparar a escolha inicial por custo imediato com uma busca que complete várias opções. A melhora deve aparecer no resultado total e poder ser explicada pelas parcelas de custo.
3. Investigar se a busca atual consegue representar o movimento combinado e se ele chega a ser avaliado antes do orçamento terminar. Se não chegar, tratar geração/ordem de exploração; se chegar e perder por erro de custo, tratar avaliação.

**Critério de aceite:** a opção ruim funciona como controle negativo da regra “mover para a rua vizinha e evitar volta é sempre melhor”. O solver deve compará-la com a opção boa, e não ter uma condição codificada que reconheça este romaneio.

**Pergunta pendente:** esta opção foi montada para comparar conscientemente com a primeira ou foi sua primeira tentativa? Sem resposta, a intenção permanece hipótese. A possibilidade de comparar as duas rotas completas já está sustentada pelos arquivos.


## Evidência quantitativa da rodada fornecida

Fonte: `experimento-D-opcao-2-tempo.json`. Motor `local-time`; caminhada `1.388889 m/s`; overhead `30 s/parada`; fórmula comum `preset-balanced-time` com peso 1,5 de caminhada e serviço incluído. Fingerprint de grafo: `597283d4f5373db29845f93de2e99df8de1a28368193fe7bf44aa9aee6a6a694:time`.

`J exportado = trânsito + caminhada + overhead`, sem serviço e sem peso extra. É aritmética sobre métricas fornecidas; não substitui uma rodada a 1 m/s, nem prova viabilidade operacional de uma âncora.

| Resultado | Veículo (m) | Caminhada total (m) | Paradas | Trânsito (s) | Caminhada (s) | Overhead (s) | J exportado (s) | Score comum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Referência humana | 204.94 | 244.00 | 3 | 46.61 | 176.00 | 90.00 | 312.61 | 880.61 |
| Agrupamento Dinâmico | 938.87 | 52.00 | 3 | 154.63 | 37.00 | 90.00 | 281.63 | 780.13 |
| Busca Conjunta | 938.87 | 283.00 | 2 | 156.72 | 204.00 | 60.00 | 420.72 | 1002.72 |
| Inserção Mais Econômica | 1612.48 | 6.00 | 4 | 325.42 | 4.32 | 120.00 | 449.74 | 931.90 |

Diagnósticos exportados da Busca Conjunta:

- Vizinhança da iteração 1 limitada a 492 movimentos para manter a busca em orçamento.
- Vizinhança da iteração 2 limitada a 2 movimentos para manter a busca em orçamento.
- O conjunto de âncoras ou grupos atingiu um limite de geração; o modo heurístico não garante ótimo global.
- Busca lns: 500 avaliação(ões), 437 âncora(s) viária(s), 6742 configuração(ões) agrupada(s).
- Objetivo da busca: tempo A* veicular + overhead variável das paradas + caminhada; atendimento e distância não entram no score.
- A receita conjunta não aplica os limites legados de distância/circuito a pé; conserva o limite de pacotes por parada.

## Protocolo comum e escopo

Ver análise geral (`../../analise-raciocinio-A-E.md`) para objetivo humano, respostas já registradas, capacidades do código e variantes de busca propostas. Nenhum algoritmo foi implementado ou executado nesta revisão documental. A receita anterior serve de consulta; estas hipóteses podem levar à adaptação, combinação ou criação de outros componentes conforme a evidência.
