> Arquivo histórico da TASK-BG-081 (Codex), preservado sem alterações de conteúdo em 15/10/2026. Os links locais viraram texto porque os arquivos de origem foram descartados. O resumo e o destino de cada ideia estão no `README.md` desta pasta.

# Teste A: do vídeo às hipóteses de algoritmo

## Fontes e estado final salvo

Análise restrita ao novo caso desta pasta, aplicando `analisar-raciocinio-de-roteirizacao`. Vídeo observado por amostragem de 1 quadro/s ao longo de toda a duração (27,83 s), com capturas e exportação final. Tempos da linha do tempo são aproximados. Dados exportados e resultados de laboratório não são novas execuções desta revisão.

| Fonte | Versão identificada | SHA-256 (prefixo) |
|---|---|---|
| `Dossie-A-distancia.md` | dossiê gerado da rodada | `b769f95d177a` |
| `Dossie-A-tempo.md` | dossiê gerado da rodada | `b42feb81d8f5` |
| `experimento-lab-A-distancia.json` | 2026-10-15T02:44:57.824Z | `3e289888eb50` |
| `experimento-lab-A-tempo.json` | 2026-10-15T03:23:21.685Z | `e0619c4dd52d` |
| `teste-A-dados.png` | arquivo fornecido | `c3b98c1ca144` |
| `teste-A-video.webm` | arquivo fornecido | `951dd425236a` |
| `teste-A.json` | 2026-10-15T01:06:50.540Z | `5825ac80d7fa` |
| `teste-A.xlsx` | arquivo fornecido | `9d149796a599` |
| `teste-a-visao.png` | arquivo fornecido | `77b899819e90` |

Partida salva: `-22.98225637548131, -43.206982165575035`. Término livre nos protocolos do laboratório. Exportação final: `2026-10-15T01:06:50.540Z`.

| Parada | Endereços na ordem salva | Âncora `(lat, lng)` | Origem da âncora no JSON |
|---|---|---|---|
| P1 | 3, 6 | `-22.982992698, -43.208156770` | padrão |
| P2 | 4, 5 | `-22.982930778, -43.209266362` | editada |
| P3 | 1 | `-22.982391689, -43.209578646` | padrão |
| P4 | 2 | `-22.982486002, -43.207772370` | padrão |

Os números de endereço são as terminações dos IDs `addr:residencial|N`; P1/P2 são posições na sequência. As coordenadas acima são arredondadas apenas para leitura; a referência exata permanece no JSON.

## O que a demonstração ensina

**Observado:** o humano constrói `[3,6] → [4,5] → [1] → [2]`. Na segunda parada muda o veículo da Garcia d'Ávila para a Barão da Torre, a oeste da esquina, mantendo os dois endereços e a continuação para oeste. Os endereços 1 e 2 são atendidos depois pela Redentor. A gravação registra a construção; não mostra uma busca exaustiva de alternativas.

| Intervalo aproximado | Evidência visual | Decisão que o algoritmo precisa representar |
|---|---|---|
| 0–6 s | Seleção do 3 e criação da P1 com dois endereços próximos | Considerar juntar 3 e 6 em uma parada, além de atendê-los separadamente |
| 7–11 s | Criação da P2 com 4 e 5; prévia envolve a transversal | Permitir um grupo cujos acessos ficam em ruas distintas |
| 12–18 s | Edição da âncora da P2 para a Barão da Torre | Conservar o acesso dos prédios e recalcular caminhada, chegada e continuação do veículo |
| 19–22 s | Endereço 1 vira P3 na Redentor | Considerar visita posterior, aproveitando a passagem por outra rua |
| 23–27 s | Endereço 2 vira P4; rota completa | Comparar o roteiro inteiro em modo aberto |

**Hipótese, confiança alta sobre o benefício e média sobre a intenção:** a segunda âncora troca um desvio dirigido de veículo por um circuito curto a pé. A posição favorece a continuação para as entregas da Redentor. O vídeo é compatível com uma antecipação do laço Barão → Aníbal → Redentor, mas não prova que o humano resolveu primeiro esse laço como uma etapa independente.

**Hipótese concorrente:** o humano escolheu os grupos por proximidade e ajustou visualmente a âncora ao perceber o desvio da prévia. As duas explicações podem gerar o mesmo resultado; ambas exigem avaliar alternativas de âncora e futuro.

## Formas de tentar reproduzir

| Hipótese de algoritmo | Mudança proposta | Como distinguir acerto de coincidência |
|---|---|---|
| A1 — refinar uma partição e ordem boas | Reutilizar o refinamento de âncoras para comparar a frente do endereço e posições dos dois lados da esquina em vias adjacentes | Com `[3,6] → [4,5] → [1] → [2]` como controle, verificar se descobre sozinho uma posição operacional na Barão; isso valida apenas a etapa de âncora |
| A2 — escolher grupos e futuro conjuntamente | Gerar separações e fusões dos pares, múltiplas âncoras por grupo e sequências alternativas | Executar sem receber partição, ordem ou coordenadas humanas; obter a configuração ou outra válida com tempo igual/melhor |
| A3 — usar corredores como sementes | Criar uma semente que serve pontos próximos a ruas já percorridas; compará-la a sementes individuais e agrupadas | Mudar partida ou posição dos pontos; a semente deve se adaptar e pode perder para outra alternativa |

O par 3+6 permite investigar o equilíbrio entre caminhada adicional e uma parada evitada. A aproximação `2 × distância / velocidade < overhead` só vale quando chegada, continuação e demais acessos não mudam. Os 15 m entre pinos e a estimativa de vantagem de 3 s da análise anterior não constituem um limiar universal. O circuito pela malha e os custos efetivos devem decidir.

## O que os resultados já permitem afirmar

Na rodada por tempo, o Agrupamento Dinâmico reproduziu a partição e a ordem humanas, mas deslocou a âncora da P2 para junto do nó Barão × Garcia. O roteiro tem o mesmo trânsito e menos caminhada no modelo. Isso demonstra que há geração útil de alternativas; não demonstra reprodução operacional, pois o requisito humano proíbe parar dentro do cruzamento.

A âncora reportada junto ao nó é um indício forte a inspecionar com a área física do cruzamento. Grau do nó e distância ao seu centro não definem a área proibida. Se o modelo não tiver largura/contorno das vias, deve declarar a aproximação adotada, sem inventar um afastamento fixo como regra humana.

A Busca Conjunta devolveu uma parada com 723 m de caminhada na rodada exportada. Seu próprio objetivo físico é pior que o da referência e que o da dinâmica. O diagnóstico registra 10.000 configurações agrupadas, conjunto truncado e apenas 55 avaliações. **Hipótese de causa:** a geração e as sementes deixam de oferecer diversidade útil antes da busca. Verificar quais grupos e segmentos sobreviveram aos cortes é necessário para atribuir a causa; o contador sozinho não prova por que a referência foi perdida.

## Experimentos propostos — não executados nesta revisão

1. Reavaliar referência e candidatas com A* por tempo, caminhada 1 m/s, peso 1, overhead 30 s e a mesma partida/final livre.
2. Separar o controle de âncora fixa/ordem fixa da execução livre. Manter uma candidata na rua de acesso e alternativas na Barão antes/depois da área de cruzamento.
3. Comparar a busca conjunta com sementes válidas de outras receitas, sob o mesmo objetivo. Preservar a melhor semente evita piora frente às sementes efetivamente fornecidas; não garante ótimo.
4. Auditar candidatos por cardinalidade do grupo e por segmento, antes/depois do limite. Reservar diversidade e podar por limites inferiores de custo é uma hipótese melhor que proibir toda caminhada além do próximo cruzamento.

**Dado de maior valor:** custos separados de `[3] + [6]` e `[3,6]`, na mesma rodada, para entender se o agrupamento é robusto ou sensível a poucos segundos. Não é necessária outra descrição do objetivo humano, já registrado na análise geral.


## Evidência quantitativa da rodada fornecida

Fonte: `experimento-lab-A-tempo.json`. Motor `local-time`; caminhada `1.388889 m/s`; overhead `30 s/parada`; fórmula comum `preset-balanced-time` com peso 1,5 de caminhada e serviço incluído. Fingerprint de grafo: `55a83e9e02d7f3a42dbd8c43f3fb15533cf37fd6929a590a34b8ba661b5fd8f7:time`.

`J exportado = trânsito + caminhada + overhead`, sem serviço e sem peso extra. É aritmética sobre métricas fornecidas; não substitui uma rodada a 1 m/s, nem prova viabilidade operacional de uma âncora.

| Resultado | Veículo (m) | Caminhada total (m) | Paradas | Trânsito (s) | Caminhada (s) | Overhead (s) | J exportado (s) | Score comum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Referência humana | 936.96 | 110.00 | 4 | 156.44 | 79.00 | 120.00 | 355.44 | 1114.94 |
| Agrupamento Dinâmico | 936.96 | 88.00 | 4 | 156.44 | 63.00 | 120.00 | 339.44 | 1090.94 |
| Busca Conjunta | 296.05 | 723.00 | 1 | 59.73 | 521.00 | 30.00 | 610.73 | 1591.23 |
| Inserção Mais Econômica | 1853.00 | 18.00 | 6 | 314.25 | 12.96 | 180.00 | 507.21 | 1233.69 |

Diagnósticos exportados da Busca Conjunta:

- O conjunto de âncoras ou grupos atingiu um limite de geração; o modo heurístico não garante ótimo global.
- Busca lns: 55 avaliação(ões), 536 âncora(s) viária(s), 10000 configuração(ões) agrupada(s).
- Objetivo da busca: tempo A* veicular + overhead variável das paradas + caminhada; atendimento e distância não entram no score.
- A receita conjunta não aplica os limites legados de distância/circuito a pé; conserva o limite de pacotes por parada.

## Protocolo comum e escopo

Ver análise geral (`../analise-raciocinio-A-E.md`) para objetivo humano, respostas já registradas, capacidades do código e variantes de busca propostas. Nenhum algoritmo foi implementado ou executado nesta revisão documental. A receita anterior serve de consulta; estas hipóteses podem levar à adaptação, combinação ou criação de outros componentes conforme a evidência.
