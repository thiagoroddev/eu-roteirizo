> Arquivo histórico da TASK-BG-081 (Codex), preservado sem alterações de conteúdo em 15/10/2026. Os links locais viraram texto porque os arquivos de origem foram descartados. O resumo e o destino de cada ideia estão no `README.md` desta pasta.

# Teste C: do vídeo às hipóteses de algoritmo

## Fontes e estado final salvo

Análise restrita ao novo caso desta pasta, aplicando `analisar-raciocinio-de-roteirizacao`. Vídeo observado por amostragem de 1 quadro/s ao longo de toda a duração (35,17 s), com capturas e exportação final. Tempos da linha do tempo são aproximados. Dados exportados e resultados de laboratório não são novas execuções desta revisão.

| Fonte | Versão identificada | SHA-256 (prefixo) |
|---|---|---|
| `Dossie-C-distancia.md` | dossiê gerado da rodada | `c9bb1884e1e9` |
| `Dossie-c-tempo.md` | dossiê gerado da rodada | `3afe7e32547f` |
| `experimento-lab-C-distancia.json` | 2026-10-15T02:45:45.981Z | `4d25afb4bd56` |
| `experimento-lab-C-tempo.json` | 2026-10-15T03:25:33.236Z | `f9b46b89f13c` |
| `romaneio-teste-c-7-paradas.xlsx` | arquivo fornecido | `040f67e00ab5` |
| `teste-C-dados.png` | arquivo fornecido | `883511760f87` |
| `teste-C-video.webm` | arquivo fornecido | `0036727df04f` |
| `teste-C-visao.png` | arquivo fornecido | `bef8d87646d1` |
| `teste-C.json` | 2026-10-15T01:13:22.921Z | `315c77f1f272` |

Partida salva: `-22.982258844792145, -43.206971436738975`. Término livre nos protocolos do laboratório. Exportação final: `2026-10-15T01:13:22.921Z`.

| Parada | Endereços na ordem salva | Âncora `(lat, lng)` | Origem da âncora no JSON |
|---|---|---|---|
| P1 | 2, 1 | `-22.982599362, -43.206996026` | editada |
| P2 | 3, 6, 4 | `-22.983050175, -43.207126456` | padrão |
| P3 | 5 | `-22.982995712, -43.208102771` | padrão |
| P4 | 7 | `-22.983023232, -43.209156594` | padrão |

Os números de endereço são as terminações dos IDs `addr:residencial|N`; P1/P2 são posições na sequência. As coordenadas acima são arredondadas apenas para leitura; a referência exata permanece no JSON.

## O que a demonstração ensina

**Observado:** a sequência final é `[2,1] → [3,6,4] → [5] → [7]`. A primeira parada atende dois lados da Redentor e tem sua âncora movida para a Maria Quitéria. A segunda serve três endereços distribuídos nos braços do cruzamento Barão × Maria Quitéria e mantém a âncora padrão. As duas últimas são individuais na Barão.

| Intervalo aproximado | Evidência visual | Tradução para o algoritmo |
|---|---|---|
| 0–7 s | Seleciona 2 e cria a primeira parada com dois endereços | Permitir grupos com acessos em lados distintos do cruzamento |
| 8–13 s | Move âncora de Redentor para Maria Quitéria; caminhada passa de cerca de 61 para 77 m | Aceitar mais caminhada quando a chegada e a continuação veiculares compensam |
| 16–20 s | Cria a segunda parada com três endereços; caminhada mostrada de cerca de 75 m | Formar grupos maiores que pares, com circuito pedestre pela rede |
| 21–24 s | Endereço 5 vira parada individual | Não fundir automaticamente todos os pontos próximos ao corredor |
| 26–31 s | Endereço 7 vira a última parada | Manter a opção de novas paradas enquanto o veículo passa pela rua |
| 32–35 s | Rota completa com quatro paradas | Conferir cobertura e sequência final |

**Hipótese, confiança alta sobre o benefício:** a primeira edição aceita um circuito um pouco maior para conservar o veículo descendo pela Maria Quitéria, em direção ao conjunto seguinte. A segunda parada concentra entregas em diferentes braços da esquina e deixa o veículo seguir pela Barão. O benefício vem da combinação dos acessos, e não só da distância entre pinos.

**Hipótese concorrente:** a formação dos grupos pode ter sido conduzida pelo raio visual da interface, seguida de avaliação manual. O círculo é um auxílio de seleção configurável; não justifica congelar o raio no solver. Também não há evidência de que toda parada boa precise de âncora editada: três paradas do resultado mantêm a padrão.

## Formas de tentar reproduzir

| Hipótese de algoritmo | Mudança mínima a investigar | Como pode falhar |
|---|---|---|
| C1 — grupos por acesso na rede | Gerar os pares e o trio como opções de cobertura de uma âncora, com entradas dos prédios fixas | Proximidade em linha reta pode juntar pontos separados por prédio ou acesso incorreto |
| C2 — avaliar edição com continuação | Comparar o circuito da primeira parada mais o custo de chegar à seguinte, além do resto da rota | Minimizar só a caminhada preservaria a âncora anterior e perderia a economia veicular |
| C3 — busca conjunta sem viés por tamanho | Manter opções singleton, pares, trios e grupos maiores quando plausíveis; distribuir o orçamento de exploração | Enumerar permutações de grupos grandes primeiro pode consumir o limite antes dos grupos úteis |

O trio permite diagnosticar a diferença entre “capaz de fundir” e “capaz de escolher a partição”. A busca deve poder separar 3, 6 e 4, movê-los entre grupos e reavaliar a sequência, além de aceitar o trio humano se for vantajoso.

## O que os resultados já permitem afirmar

Na rodada A* por tempo, a dinâmica chega aos mesmos quatro grupos e à mesma distância veicular da referência. A caminhada e cerca de dois segundos de trânsito diferem. É necessário inspecionar suas âncoras e a contabilização das conversões nas fronteiras das paradas antes de atribuir toda a vantagem à caminhada.

A ordem pedestre do trio também difere: a dinâmica salva `[6,3,4]` e o humano `[3,6,4]`. Portanto, a igualdade de partição e ordem veicular não equivale à igualdade de circuito pedestre. Comparar separadamente âncora e ordem a pé evita atribuir o ganho à causa errada.

A Busca Conjunta devolve duas paradas e 485 m de caminhada no registro. A referência tem quatro paradas e 153 m na mesma rodada. O tempo físico sem serviço é pior na solução conjunta. Isso pede diagnóstico de geração, sementes e movimentos efetivamente explorados; não autoriza concluir que grupos maiores são sempre errados.

## Experimentos propostos — não executados nesta revisão

1. Fixar grupos/ordem humanos apenas como controle e comparar âncora padrão versus editada da primeira parada, reavaliando toda a rota.
2. Liberar a partição e medir se o trio 3+6+4 aparece no conjunto de candidatos e nas avaliações. Registrar o motivo quando não aparecer ou for podado.
3. Comparar o trio com pares+singleton e três singletons. Separar economia de parada, caminhada e trânsito; incluir volta a pé ao veículo.
4. Retirar nós de cruzamento das âncoras operacionais com representação explícita da área proibida e reavaliar, sem alterar os acessos dos endereços.
5. Verificar continuidade de direção entre as pernas: uma parada não pode apagar uma conversão ou restrição porque uma nova busca começou sem histórico.

**Critério de aceite:** solução independente com as sete entregas cobertas, caminhos conectados e paradas operacionais, sem custo superior à referência na mesma régua. A partição humana é um alvo de diagnóstico, não uma restrição permanente.

**Dado útil:** uma prévia completa com o trio separado, mantendo as outras paradas. Ela distingue a economia por agrupamento da economia obtida pela primeira edição de âncora.


## Evidência quantitativa da rodada fornecida

Fonte: `experimento-lab-C-tempo.json`. Motor `local-time`; caminhada `1.388889 m/s`; overhead `30 s/parada`; fórmula comum `preset-balanced-time` com peso 1,5 de caminhada e serviço incluído. Fingerprint de grafo: `f0ab9036f2d9ffff58aaf76aaaf2a8b9528ac093a24d52904558cfef78adc39e:time`.

`J exportado = trânsito + caminhada + overhead`, sem serviço e sem peso extra. É aritmética sobre métricas fornecidas; não substitui uma rodada a 1 m/s, nem prova viabilidade operacional de uma âncora.

| Resultado | Veículo (m) | Caminhada total (m) | Paradas | Trânsito (s) | Caminhada (s) | Overhead (s) | J exportado (s) | Score comum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Referência humana | 316.42 | 153.00 | 4 | 70.01 | 110.00 | 120.00 | 300.01 | 1195.01 |
| Agrupamento Dinâmico | 316.42 | 138.00 | 4 | 67.93 | 99.00 | 120.00 | 286.93 | 1176.43 |
| Busca Conjunta | 316.42 | 485.00 | 2 | 70.01 | 349.00 | 60.00 | 479.01 | 1493.51 |
| Inserção Mais Econômica | 2752.25 | 8.00 | 7 | 565.33 | 5.76 | 210.00 | 781.09 | 1623.97 |

Diagnósticos exportados da Busca Conjunta:

- Vizinhança da iteração 1 limitada a 492 movimentos para manter a busca em orçamento.
- Vizinhança da iteração 2 limitada a 2 movimentos para manter a busca em orçamento.
- O conjunto de âncoras ou grupos atingiu um limite de geração; o modo heurístico não garante ótimo global.
- Busca lns: 498 avaliação(ões), 579 âncora(s) viária(s), 10000 configuração(ões) agrupada(s).
- Objetivo da busca: tempo A* veicular + overhead variável das paradas + caminhada; atendimento e distância não entram no score.
- A receita conjunta não aplica os limites legados de distância/circuito a pé; conserva o limite de pacotes por parada.

## Protocolo comum e escopo

Ver análise geral (`../analise-raciocinio-A-E.md`) para objetivo humano, respostas já registradas, capacidades do código e variantes de busca propostas. Nenhum algoritmo foi implementado ou executado nesta revisão documental. A receita anterior serve de consulta; estas hipóteses podem levar à adaptação, combinação ou criação de outros componentes conforme a evidência.
