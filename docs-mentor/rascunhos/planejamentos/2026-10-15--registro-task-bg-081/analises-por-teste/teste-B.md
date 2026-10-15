> Arquivo histórico da TASK-BG-081 (Codex), preservado sem alterações de conteúdo em 15/10/2026. Os links locais viraram texto porque os arquivos de origem foram descartados. O resumo e o destino de cada ideia estão no `README.md` desta pasta.

# Teste B: do vídeo às hipóteses de algoritmo

## Fontes e estado final salvo

Análise restrita ao novo caso desta pasta, aplicando `analisar-raciocinio-de-roteirizacao`. Vídeo observado por amostragem de 1 quadro/s ao longo de toda a duração (41,97 s), com capturas e exportação final. Tempos da linha do tempo são aproximados. Dados exportados e resultados de laboratório não são novas execuções desta revisão.

| Fonte | Versão identificada | SHA-256 (prefixo) |
|---|---|---|
| `Dossie-B-distancia.md` | dossiê gerado da rodada | `822c5a7447d1` |
| `Dossie-B-tempo.md` | dossiê gerado da rodada | `842d5a9e4a90` |
| `experimento-lab-B-distancia.json` | 2026-10-15T02:44:13.397Z | `13f659072877` |
| `experimento-lab-B-tempo.json` | 2026-10-15T03:24:15.642Z | `7ad169be287d` |
| `romaneio-teste-b-5-paradas.xlsx` | arquivo fornecido | `196775fb2228` |
| `teste-B-dados.png` | arquivo fornecido | `9c7ec90fa00b` |
| `teste-B-video.webm` | arquivo fornecido | `643378383700` |
| `teste-B-visao.png` | arquivo fornecido | `d0641f19fbb0` |
| `teste-B.json` | 2026-10-15T01:10:28.749Z | `b1acad160dec` |

Partida salva: `-22.982263783413682, -43.20698887109757`. Término livre nos protocolos do laboratório. Exportação final: `2026-10-15T01:10:28.749Z`.

| Parada | Endereços na ordem salva | Âncora `(lat, lng)` | Origem da âncora no JSON |
|---|---|---|---|
| P1 | 1 | `-22.982622244, -43.206997516` | editada |
| P2 | 3, 4 | `-22.983049620, -43.207136745` | editada |
| P3 | 2, 5 | `-22.982995119, -43.208113403` | padrão |

Os números de endereço são as terminações dos IDs `addr:residencial|N`; P1/P2 são posições na sequência. As coordenadas acima são arredondadas apenas para leitura; a referência exata permanece no JSON.

## O que a demonstração ensina

**Observado:** o humano constrói `[1] → [3,4] → [2,5]`. Edita tanto a âncora do endereço 1 quanto a do grupo 3+4. A primeira fica na Maria Quitéria, ao sul da Redentor; a segunda fica na Barão da Torre, a oeste da Maria Quitéria. A última parada permanece na Barão. A capacidade de mudar âncora precisa existir também para um único endereço.

| Intervalo aproximado | Evidência visual | Decisão algorítmica correspondente |
|---|---|---|
| 0–7 s | Seleciona 1, cria parada com âncora na Redentor | Manter a hipótese de dirigir até a frente do endereço |
| 8–14 s | Move a âncora para Maria Quitéria; circuito mostrado com cerca de 87 m | Comparar outra rua de estacionamento e manter a descida do veículo |
| 17–20 s | Cria grupo 3+4 ao sul da Barão | Comparar grupo versus duas paradas |
| 21–25 s | Move o veículo desse grupo para Barão; caminhada mostrada com cerca de 71 m | Antecipar a conversão à direita e atender a transversal a pé |
| 27–30 s | Cria grupo 2+5 na Barão | Encadear a continuação favorecida pela segunda âncora |
| 31–41 s | Exibe totais, três paradas e roteiro completo | Conferir cobertura de cinco endereços e o resultado agregado |

**Hipótese, confiança alta sobre o mecanismo:** servir o endereço 1 a pé a partir da Maria Quitéria evita dirigir pela mão única da Redentor e fazer um laço. Depois, estacionar já na Barão para 3+4 evita avançar pela Maria Quitéria e permite continuar para 2+5. São duas decisões dependentes em sequência.

**Intenção ainda inferida:** o vídeo não revela se ambas as edições foram planejadas antes da primeira seleção ou descobertas pelas prévias. Essa diferença pode orientar uma heurística, mas não muda a necessidade de avaliar o custo completo.

## Formas de tentar reproduzir

| Hipótese de algoritmo | O que precisa oferecer | Contraprova útil |
|---|---|---|
| B1 — âncoras alternativas de singleton | Para `[1]`, gerar Maria Quitéria e Redentor, com os acessos a pé fixos | Se só grupos puderem mover âncora, a primeira decisão fica impossível |
| B2 — busca com vários futuros | Para cada primeira âncora, permitir próximos grupos e suas próprias âncoras; preservar mais de um estado parcial | Escolher a melhor primeira parada isoladamente pode eliminar a melhor continuação |
| B3 — refinamento coordenado | Alternar ordem/grupos e movimentos de uma ou duas âncoras, reutilizando o avaliador | Fixar ordem e grupos pode funcionar neste caso, mas não prova cobertura das outras letras |

Um estado parcial deve conter pelo menos entregas atendidas e posição/estado de saída do veículo. Dois estados que cobrem as mesmas entregas, mas deixam o veículo em ruas diferentes, não são intercambiáveis. A redução por dominância só é segura quando o futuro é o mesmo e o estado conserva tudo que afeta as transições.

## O que os resultados já permitem afirmar

Na rodada A* por tempo, a referência usa cerca de 200 m de veículo; a dinâmica usa cerca de 984 m, embora ambas tenham três paradas. O score comum ponderado deixa as duas quase empatadas. Pelo tempo físico exportado, retirando o serviço constante, a referência é mais rápida. Portanto, dizer que a dinâmica reproduziu B porque seu score foi ligeiramente menor seria incorreto.

O export mostra a dinâmica na ordem `[3,4] → [2,5] → [1]`, enquanto o humano atende `[1]` primeiro. Em D, adiar 1 ajuda; em B, a combinação humana de atendê-lo cedo e mudar a âncora é melhor que essa saída da dinâmica. As duas letras são uma contraprova conjunta de qualquer regra universal de priorizar ou adiar esse tipo de endereço.

A Busca Conjunta tem duas paradas e 383 m de caminhada no registro. Ela não demonstra a reprodução das duas âncoras humanas encadeadas. A truncagem de geração e vizinhança exige localizar quais alternativas de grupo/rua foram geradas, avaliadas e descartadas. Uma nota textual dizendo apenas que a receita “suporta âncoras” não é evidência de que explorou a combinação certa.

## Experimentos propostos — não executados nesta revisão

1. Comparar quatro controles: nenhuma âncora editável; apenas a primeira; apenas a segunda; ambas. Em cada controle, avaliar o roteiro completo e registrar veículo, caminhada e overhead.
2. Com grupos humanos fixos apenas para diagnóstico, variar as duas âncoras e a ordem. Depois repetir a busca livre, sem alimentar a solução humana.
3. Comparar busca com uma continuação por estado e busca com várias continuações. Manter sementes individuais e de agrupamento, todas reavaliadas na mesma régua.
4. Aferir viabilidade fora das áreas de cruzamento, chegada dirigida, saída e caminhada de retorno ao veículo, inclusive na última parada.

**Critério de aceite:** cinco endereços atendidos uma única vez; solução gerada automaticamente com paradas operacionais e tempo igual/melhor que a referência reavaliada. Ter exatamente três paradas e as mesmas coordenadas é uma medida de semelhança, não a única solução aceitável.

**Dado útil:** exportação ou registro dos estados imediatamente anteriores às duas edições, com custo completo de sua continuação. O vídeo oferece a geometria aproximada anterior; os JSONs finais não preservam todos esses estados intermediários.


## Evidência quantitativa da rodada fornecida

Fonte: `experimento-lab-B-tempo.json`. Motor `local-time`; caminhada `1.388889 m/s`; overhead `30 s/parada`; fórmula comum `preset-balanced-time` com peso 1,5 de caminhada e serviço incluído. Fingerprint de grafo: `597283d4f5373db29845f93de2e99df8de1a28368193fe7bf44aa9aee6a6a694:time`.

`J exportado = trânsito + caminhada + overhead`, sem serviço e sem peso extra. É aritmética sobre métricas fornecidas; não substitui uma rodada a 1 m/s, nem prova viabilidade operacional de uma âncora.

| Resultado | Veículo (m) | Caminhada total (m) | Paradas | Trânsito (s) | Caminhada (s) | Overhead (s) | J exportado (s) | Score comum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Referência humana | 199.67 | 204.00 | 3 | 45.85 | 147.00 | 90.00 | 282.85 | 956.35 |
| Agrupamento Dinâmico | 984.47 | 97.00 | 3 | 161.20 | 70.00 | 90.00 | 321.20 | 956.20 |
| Busca Conjunta | 206.87 | 383.00 | 2 | 46.90 | 276.00 | 60.00 | 382.90 | 1120.90 |
| Inserção Mais Econômica | 1658.08 | 10.00 | 5 | 331.99 | 7.20 | 150.00 | 489.19 | 1092.79 |

Diagnósticos exportados da Busca Conjunta:

- Vizinhança da iteração 1 limitada a 492 movimentos para manter a busca em orçamento.
- Vizinhança da iteração 2 limitada a 2 movimentos para manter a busca em orçamento.
- O conjunto de âncoras ou grupos atingiu um limite de geração; o modo heurístico não garante ótimo global.
- Busca lns: 498 avaliação(ões), 472 âncora(s) viária(s), 10000 configuração(ões) agrupada(s).
- Objetivo da busca: tempo A* veicular + overhead variável das paradas + caminhada; atendimento e distância não entram no score.
- A receita conjunta não aplica os limites legados de distância/circuito a pé; conserva o limite de pacotes por parada.

## Protocolo comum e escopo

Ver análise geral (`../analise-raciocinio-A-E.md`) para objetivo humano, respostas já registradas, capacidades do código e variantes de busca propostas. Nenhum algoritmo foi implementado ou executado nesta revisão documental. A receita anterior serve de consulta; estas hipóteses podem levar à adaptação, combinação ou criação de outros componentes conforme a evidência.
