> Arquivo histórico da TASK-BG-081 (Codex), preservado sem alterações de conteúdo em 15/10/2026. Os links locais viraram texto porque os arquivos de origem foram descartados. O resumo e o destino de cada ideia estão no `README.md` desta pasta.

# Teste D — opção 1 (melhor): do vídeo às hipóteses de algoritmo

## Fontes e estado final salvo

Análise restrita ao novo caso desta pasta, aplicando `analisar-raciocinio-de-roteirizacao`. Vídeo observado por amostragem de 1 quadro/s ao longo de toda a duração (24,96 s), com capturas e exportação final. Tempos da linha do tempo são aproximados. Dados exportados e resultados de laboratório não são novas execuções desta revisão.

| Fonte | Versão identificada | SHA-256 (prefixo) |
|---|---|---|
| `Dossie-D-opcao1-distancia.md` | dossiê gerado da rodada | `0c610d9284e8` |
| `Dossie-D-opcao1-tempo.md` | dossiê gerado da rodada | `b47a79e1fe15` |
| `experimento-D-opcao-1-tempo.json` | 2026-10-15T03:26:58.926Z | `faec99267348` |
| `experimento-lab-D-1-distancia.json` | 2026-10-15T02:46:37.186Z | `cb0014440925` |
| `teste-D-opcao-1-melhor.json` | 2026-10-15T01:20:01.903Z | `55318ade1afd` |
| `teste-D-opcao-1-visao.png` | arquivo fornecido | `b18d21255ec3` |
| `teste-D-opcap-1-dados.png` | arquivo fornecido | `88068910658f` |
| `teste-D-video-opcao1.webm` | arquivo fornecido | `f6465b0afd4f` |
| `../romaneio-teste-d-4-paradas.xlsx` | romaneio compartilhado pelas duas opções | `0072b21160e2` |

Partida salva: `-22.982248967548554, -43.20698350667954`. Término livre nos protocolos do laboratório. Exportação final: `2026-10-15T01:20:01.903Z`.

| Parada | Endereços na ordem salva | Âncora `(lat, lng)` | Origem da âncora no JSON |
|---|---|---|---|
| P1 | 3 | `-22.983050341, -43.207123379` | editada |
| P2 | 4, 2 | `-22.982985757, -43.208279453` | padrão |
| P3 | 1 | `-22.982486559, -43.207761712` | padrão |

Os números de endereço são as terminações dos IDs `addr:residencial|N`; P1/P2 são posições na sequência. As coordenadas acima são arredondadas apenas para leitura; a referência exata permanece no JSON.

## O que a demonstração ensina

**Observado:** o humano constrói `[3] → [4,2] → [1]`. Move a âncora do endereço 3 da Maria Quitéria, ao sul da Barão, para a Barão da Torre a oeste do cruzamento. Agrupa 4+2 na Barão e deixa o endereço 1 para a passagem posterior pela Redentor. A opção 2 usa o mesmo conjunto de entregas e a mesma partição, mas atende 1 primeiro a pé a partir da Maria Quitéria.

| Intervalo aproximado | Evidência visual | Decisão que precisa estar disponível |
|---|---|---|
| 0–5 s | Seleciona 3 e cria a primeira parada | Permitir que um endereço aparentemente próximo da partida, o 1, seja adiado |
| 7–12 s | Edita a âncora de 3 para Barão; caminhada em torno de 40 m | Comparar parar após virar e servir a transversal a pé |
| 13–15 s | Forma grupo 4+2 | Comparar fusão com duas paradas na mesma rua |
| 16–19 s | Seleciona 1 e fecha a rota pela Redentor | Trocar uma caminhada longa inicial por uma visita posterior de veículo |
| 20–24 s | Exibe três paradas e totais | Comparar alternativa completa com D/opção 2 |

**Hipótese de raciocínio, confiança alta sobre o mecanismo:** o humano percebe que o veículo pode passar depois pela rua do endereço 1 e reserva essa visita. Assim, andar até 1 desde a Maria Quitéria perde atratividade quando considerado o roteiro inteiro. Ainda não foi confirmado nesta revisão se antecipou a passagem ou descobriu a ordem comparando as duas soluções completas.

## Comparação que impede uma regra simplista

As duas opções editam âncoras e mantêm três paradas. A primeira anda mais de veículo e muito menos a pé. A opção 1 tem cerca de 939 m de veículo e 72 m de caminhada no laboratório; a opção 2, cerca de 205 m e 244 m. Seus exports por tempo usam o mesmo fingerprint de grafo, partida, final livre e premissas.

| Comparação dos registros A* por tempo | Opção 1 | Opção 2 |
|---|---:|---:|
| Veículo + caminhada + overhead, sem serviço constante | 298,72 s | 312,61 s |
| Score comum, com caminhada ×1,5 e serviço | 804,72 | 880,61 |

Esses valores vêm das rodadas já exportadas, a 1,3889 m/s de caminhada. Não são uma execução nova na configuração solicitada de 1 m/s. A opção 1 vence ambas as métricas desse par de registros. Isso não prova ótimo nem autoriza “sempre dar a volta de veículo”.

**Diferença entre fontes:** o vídeo termina mostrando 79 m a pé; a captura de dados e a referência recalculada reportam 72 m. A linha do tempo descreve a gravação; as métricas do laboratório descrevem a exportação final. Não combinar as coordenadas de uma versão com o custo exato da outra.

## Formas de tentar reproduzir

| Hipótese de algoritmo | Intervenção a investigar | Evidência discriminatória |
|---|---|---|
| D1 — ordem e âncora livres em conjunto | Ao escolher 3 primeiro, manter 1 para depois; ao escolher 1 primeiro, permitir outra âncora e custo de caminhada | Refinar apenas as âncoras da ordem `[1] → [3] → [2,4]` não alcança a decisão principal |
| D2 — busca com antecipação de passagem | Gerar inserções de 1 em trechos posteriores, quando o veículo passa próximo de seu acesso | Deve descobrir a oportunidade sem receber a rua/posição final humanas |
| D3 — enumeração limitada como referência | Com a partição fixa apenas no controle, enumerar ordens e âncoras discretizadas; depois liberar a partição | Mede se a heurística perdeu a combinação, mas o ótimo só vale dentro do conjunto e do estado modelado |

Não confundir otimização de caminho entre duas âncoras com escolha dessas âncoras e da sequência. A* pode resolver cada perna e ainda receber uma sequência de paradas ruim.

## Experimentos propostos — não executados nesta revisão

1. Comparar as duas referências na configuração alinhada ao humano: A* por tempo, caminhada 1 m/s, peso 1, overhead 30 s, final livre.
2. Usar a mesma partição dos dois vídeos para isolar ordem e âncora: ordens livres/âncoras fixas, ordens fixas/âncoras livres e ambas livres. A quarta configuração libera também os grupos.
3. Semear a busca com várias soluções independentes e conservar a melhor válida pelo mesmo objetivo. A referência humana fica reservada à avaliação.
4. Examinar as áreas de parada e a continuidade veicular nas esquinas; o modelo não pode ganhar tempo apagando a conversão entre duas pernas.

**Critério de aceite:** escolher a configuração de menor tempo total entre alternativas válidas completas; admitir outra solução melhor que as duas humanas. Nenhum pressuposto de que a menor distância de veículo ou a menor caminhada, isoladamente, determine o resultado.

**Pergunta pendente:** a passagem posterior pela Redentor foi antecipada ou descoberta comparando os roteiros? A resposta muda a explicação do raciocínio humano, sem bloquear os controles algorítmicos acima.


## Evidência quantitativa da rodada fornecida

Fonte: `experimento-D-opcao-1-tempo.json`. Motor `local-time`; caminhada `1.388889 m/s`; overhead `30 s/parada`; fórmula comum `preset-balanced-time` com peso 1,5 de caminhada e serviço incluído. Fingerprint de grafo: `597283d4f5373db29845f93de2e99df8de1a28368193fe7bf44aa9aee6a6a694:time`.

`J exportado = trânsito + caminhada + overhead`, sem serviço e sem peso extra. É aritmética sobre métricas fornecidas; não substitui uma rodada a 1 m/s, nem prova viabilidade operacional de uma âncora.

| Resultado | Veículo (m) | Caminhada total (m) | Paradas | Trânsito (s) | Caminhada (s) | Overhead (s) | J exportado (s) | Score comum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Referência humana | 938.87 | 72.00 | 3 | 156.72 | 52.00 | 90.00 | 298.72 | 804.72 |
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
