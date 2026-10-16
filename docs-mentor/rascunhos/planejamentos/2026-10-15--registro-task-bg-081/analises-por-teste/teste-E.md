> Arquivo histórico da TASK-BG-081 (Codex), preservado sem alterações de conteúdo em 15/10/2026. Os links locais viraram texto porque os arquivos de origem foram descartados. O resumo e o destino de cada ideia estão no `README.md` desta pasta.

# Teste E: do vídeo às hipóteses de algoritmo

## Fontes e estado final salvo

Análise restrita ao novo caso desta pasta, aplicando `analisar-raciocinio-de-roteirizacao`. Vídeo observado por amostragem de 1 quadro/s ao longo de toda a duração (42,34 s), com capturas e exportação final. Tempos da linha do tempo são aproximados. Dados exportados e resultados de laboratório não são novas execuções desta revisão.

| Fonte | Versão identificada | SHA-256 (prefixo) |
|---|---|---|
| `Dossie-E-distancia.md` | dossiê gerado da rodada | `f17540d1142b` |
| `Dossie-E-tempo.md` | dossiê gerado da rodada | `21c7843d9413` |
| `experimento-lab-E-distancia.json` | 2026-10-15T02:50:21.354Z | `bcfd38e28260` |
| `romaneio-teste-e-6-paradas.xlsx` | arquivo fornecido | `14c8100c54eb` |
| `teste-E-dados.png` | arquivo fornecido | `a79a01850a85` |
| `teste-E-video.webm` | arquivo fornecido | `f4b6bd9f7c95` |
| `teste-E-visao.png` | arquivo fornecido | `0fd49353b345` |
| `teste-E.json` | 2026-10-15T02:31:59.820Z | `d3a887a37a9a` |

Partida salva: `-22.982224274436412, -43.20697277784348`. Término livre nos protocolos do laboratório. Exportação final: `2026-10-15T02:31:59.820Z`.

| Parada | Endereços na ordem salva | Âncora `(lat, lng)` | Origem da âncora no JSON |
|---|---|---|---|
| P1 | 3 | `-22.982995111, -43.208113534` | padrão |
| P2 | 4 | `-22.982930804, -43.209265805` | editada |
| P3 | 2 | `-22.982386131, -43.209684995` | padrão |
| P4 | 5, 6 | `-22.982422561, -43.208987771` | editada |
| P5 | 1 | `-22.982484178, -43.207807319` | padrão |

Os números de endereço são as terminações dos IDs `addr:residencial|N`; P1/P2 são posições na sequência. As coordenadas acima são arredondadas apenas para leitura; a referência exata permanece no JSON.

## O que a demonstração ensina

**Observado:** a sequência final é `[3] → [4] → [2] → [5,6] → [1]`. Há duas edições de âncora em ruas distintas: para atender 4, o veículo sai da Garcia d'Ávila e fica na Barão da Torre; para 5+6, sai da Garcia e fica na Redentor, a leste da esquina. O novo `teste-E.json` permite conferir as coordenadas finais, antes ausentes da pasta.

| Intervalo aproximado | Evidência visual | Capacidade algorítmica exigida |
|---|---|---|
| 0–2 s | Cria P1 para 3 | Admitir singleton padrão quando já atende bem à continuação |
| 3–7 s | Cria P2 para 4; prévia de veículo desce pela Garcia e dá um laço maior | Manter a hipótese de entrar de veículo na transversal para comparação |
| 8–11 s | Move a âncora da P2 para Barão; circuito mostrado de cerca de 54 m | Mudar âncora de singleton, conservando entrada do endereço |
| 12–16 s | Endereço 2 vira P3 na Redentor | Avaliar o trecho de ligação que contorna a quadra |
| 17–28 s | Forma P4 com 5+6; a âncora inicial permanece na Garcia | Gerar grupo com alternativas de estacionamento em outra via |
| 29–34 s | Move veículo desse grupo para Redentor; circuito passa a cerca de 67 m | Escolher âncora junto da continuação favorável para o endereço 1 |
| 35–38 s | Endereço 1 vira P5 | Inserir o grupo 5+6 antes dessa última visita |
| 39–42 s | Exibe seis entregas e cinco paradas completas | Conferir cobertura e reconciliar com o JSON final |

Durante a edição da P4, o formulário exibe “Parada 5 (rascunho)”. A contagem e o estado salvo continuam sendo da quarta parada; o quinto atendimento é criado depois. Também há atualização tardia do nome da rua durante o arrasto. Esses rótulos transitórios não são evidência de uma sexta parada ou de âncora final na Garcia.

**Hipótese, confiança alta sobre o mecanismo:** a pessoa mantém o veículo num percurso que já vai servir as entregas seguintes e atende pequenos desvios nas transversais a pé. A âncora da P4 só mostra sua vantagem quando avaliada junto com a posição de 5+6 entre 2 e 1. Refazer apenas a âncora, com o grupo preso depois de 1, pode não descobrir esse resultado.

**Hipótese concorrente:** o percurso foi construído incrementalmente e as duas voltas grandes foram removidas ao aparecerem na prévia. O vídeo não comprova uma etapa prévia e rígida de “resolver o laço”. Ambas as interpretações pedem alternativas conjuntas de âncora e sequência.

## Formas de tentar reproduzir

| Hipótese de algoritmo | Mudança a investigar | Evidência discriminatória |
|---|---|---|
| E1 — âncoras fora da rua do endereço | Gerar posições operacionais em Barão e Redentor, além da frente na Garcia | A alternativa precisa existir para singleton e para grupo, sem mover os acessos dos prédios |
| E2 — mover grupo e sua âncora juntos | Transferir `[5,6]` para entre `[2]` e `[1]`, reavaliando entrada, caminhada e saída | Fixar a ordem base e otimizar só a âncora deve ser tratado como controle limitado |
| E3 — sementes por continuação | Além das ordens individuais, produzir soluções que atendam grupos acessíveis a pé ao longo de uma passagem do veículo | A semente não pode receber o laço nem as coordenadas da referência como entrada oculta |
| E4 — busca de referência em conjunto discreto | Resolver partição, âncora e ordem num conjunto pequeno, com cobertura exata de cada entrega | Serve para medir a perda da heurística; exige relatar truncagens e discretização |

Um solver de ordenação de paradas fixas não resolve sozinho E2. Uma receita pode coordenar geração, avaliação e busca já existentes; um novo solver só se justifica se o modelo atual não representar ou explorar as decisões necessárias. A escolha deve seguir os diagnósticos, sem limitar o estudo à receita anterior.

## O que os resultados já permitem afirmar

Os dossiês por tempo mostram a referência com cerca de 937 m de veículo, 129 m de caminhada e cinco paradas. A dinâmica mantém 5+6 no fim e acrescenta uma perna veicular de cerca de 836 m, com 157 s no modelo. Isso é evidência da combinação de ordem e âncora desfavorável nessa execução.

O dossiê da Busca Conjunta registra duas paradas e 741 m a pé; o seu tempo físico sem serviço constante fica pior que o humano. Há, portanto, uma oportunidade de busca no próprio modelo da rodada. Os avisos de truncagem não demonstram qual corte eliminou a combinação humana; é preciso rastrear candidatos e estados.

`Dossie-E-tempo.md` está disponível, mas não há JSON da rodada por tempo de E nesta leitura. As métricas desse protocolo são evidência textual do dossiê; o JSON disponível `experimento-lab-E-distancia.json` corresponde a outro motor e não deve preencher essa lacuna. A reprodução detalhada do diagnóstico e dos snapshots requer o export por tempo.

## Experimentos propostos — não executados nesta revisão

1. Comparar controles que liberem: só âncoras; só ordem; ordem e âncoras; tudo incluindo agrupamentos. Isso distingue a falta de uma posição da falta de sua combinação com a sequência.
2. Rastrear o grupo 5+6 e alternativas de Redentor antes/depois dos cortes de geração, do limite de âncoras por parada e da exploração da vizinhança.
3. Avaliar a hipótese de entrar de veículo na Garcia e a hipótese a pé com o mesmo A* por tempo, caminhada 1 m/s, peso 1 e overhead 30 s. A comparação deve conservar o resto da rota ou reotimizá-lo de forma equivalente para ambas.
4. Gerar candidatas fora das áreas dos cruzamentos, sem impor “até o próximo cruzamento” como proibição rígida. A extensão até outro quarteirão é uma alternativa mais cara ou mais barata conforme o custo completo.

**Critério de aceite:** seis endereços cobertos uma única vez, circuito pedestre de retorno, âncoras operacionais e tempo igual/melhor que a referência recalculada. Cinco paradas e coordenadas iguais não são condições para aceitar uma solução melhor.

**Dado de maior valor:** JSON da rodada E por tempo, para obter as decisões, diagnósticos e premissas completos. Para o raciocínio humano, as explicações já registradas na análise geral bastam para formular os controles acima.



## Protocolo comum e escopo

Ver análise geral (`../analise-raciocinio-A-E.md`) para objetivo humano, respostas já registradas, capacidades do código e variantes de busca propostas. Nenhum algoritmo foi implementado ou executado nesta revisão documental. A receita anterior serve de consulta; estas hipóteses podem levar à adaptação, combinação ou criação de outros componentes conforme a evidência.
