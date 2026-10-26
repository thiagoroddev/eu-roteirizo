# Custos de backend privado e mapas vetoriais por escala

> **Data da análise:** 25/10/2026 · **Moeda:** BRL, convertendo USD pela PTAX de venda de 23/10/2026 (R$ 5,0377/USD). Valores nominais, sem IOF, impostos, spread cambial ou reajustes.
>
> Este documento estima uma hipótese de produto: motor de roteirização e receita no backend privado, com MapLibre no cliente e basemap PMTiles entregue pela própria VPS ou por Cloudflare R2. Não muda a arquitetura aceita hoje: a ADR-002 continua descrevendo cálculo local. Backend ainda é uma preferência a avaliar, não uma implantação ou decisão registrada em ADR.

> Aqui, **receita** significa a configuração/combinação de regras do solver (“route recipe”), não faturamento. A análise não projeta receita financeira de assinaturas ou anúncios.

## Resposta executiva

Com as hipóteses abaixo, um VPS HostUS BR-16G de R$ 219,90/mês suporta aproximadamente **1.008 cálculos por dia de pico** se cada cálculo consumir 60 segundos de CPU e os usuários solicitarem uma rota dentro da mesma janela de 3 horas. Isso equivale a uma VPS para 100, 500 e 1.000 MAU, três para 2.500 MAU, e cinquenta para 50.000 MAU. São números de capacidade teórica para planejar medição, não uma promessa de desempenho: o custo real de CPU, memória e concorrência ainda não foi medido.

No cenário de 50.000 MAU, o compute estimado é **R$ 10.995/mês (R$ 0,22/MAU)**. Somando tiles no R2 sem Worker, o cenário chega a **R$ 11.249,66/mês (R$ 0,225/MAU)**. Com um Worker à frente de todas as leituras, usando 1 ms de CPU por requisição como hipótese, chega a **R$ 11.498,52/mês (R$ 0,23/MAU)**. Servir PMTiles pela VPS poderia evitar o custo variável do R2, desde que a franquia publicada pela HostUS se aplique ao plano contratado e seja suficiente; para 50.000 MAU o tráfego modelado é 6 TB/mês.

O total é dominado pelo **tempo de CPU e pela janela de pico**, não pelo armazenamento de mapas. Se o processamento puder se espalhar por 8 horas em vez de 3, a necessidade estimada cai de 50 para 19 VPS em 50.000 MAU. Se um cálculo consumir 120 segundos de CPU, sobe de 50 para 100 VPS. Medir uma amostra real do motor completo no servidor é a próxima entrada necessária para substituir estes cenários.

## O que está e não está nesta conta

- O cliente usa MapLibre para renderizar o mapa. O arquivo PMTiles é um basemap visual compartilhado; ele não substitui a malha viária roteável nem o grafo do motor (ADR-010).
- O servidor recebe solicitações de cálculo e os dados necessários do romaneio, executa motor/receita e devolve o resultado. O custo de CPU é modelado como VPS. O código enviado apenas ao servidor fica menos exposto à cópia direta; chamadas black-box ainda podem ser sondadas para inferir comportamento.
- **MAU** significa usuário ativo mensal. Para dimensionar o pico, cada MAU gera 22 cálculos por mês, distribuídos como 1 cálculo por dia útil. Assume-se que todos os cálculos do dia podem ocorrer na mesma janela de pico. Isso é deliberadamente simples e conservador para sincronização, não uma distribuição observada.
- R2 e Worker entregam tiles; eles não executam o motor de rotas. O custo de armazenamento da malha roteável, banco persistente, login, billing, geocoding ou API de terceiros não está na soma-base.
- Não há benchmark de CPU/RAM do solver completo, estatística de concorrência, cache real de PMTiles, tráfego real por usuário ou cotação contratual da HostUS. Os valores são cenários para orientar um teste e uma cotação, não orçamento fechado.

## Premissas e classificação

| Variável | Valor usado | Classificação e efeito |
|---|---:|---|
| Cálculos por MAU | 22/mês; 1 por dia útil | Hipótese de uso; baseada em 22 dias úteis, sem telemetria. |
| CPU por cálculo | 60 CPU-s | Hipótese não medida. A análise anterior estimava dois cálculos de 30 segundos; não é benchmark de produção. CPU-s não é automaticamente tempo de resposta. |
| Janela de concentração | 3 horas por dia útil | Hipótese de pico; reduz capacidade e aumenta VPS frente à distribuição contínua. |
| Utilização alvo | 70% dos vCPUs no período | Margem planejada para concorrência e sistema operacional, não medição do provedor. |
| VPS de referência | HostUS BR-16G: 8 vCPU, 16 GB RAM, 220 GB NVMe, backup diário, R$ 219,90/mês | Preço público consultado em 25/10/2026. O site também anuncia “até 30 TB/mês” de tráfego incluso em todos os planos, mas a franquia vinculada ao BR-16G deve ser confirmada no contrato antes da contratação. |
| PMTiles | 20 GB por região/conjunto publicado | Hipótese; cabe no disco de 220 GB da VPS de referência, sem contar sistema, logs e outras imagens. |
| Leituras de mapa | 3.000 requests/MAU/mês | Hipótese não medida, contando uma leitura de range/GET como uma operação R2 e uma invocação Worker quando aplicável. A documentação de PMTiles informa que cada tile request por range conta como GET no storage. |
| Payload médio por leitura | 40 KB | Hipótese não medida; implica 120 MB/MAU/mês de resposta de tiles. Não inclui cabeçalhos e outras respostas da API. |
| Cache do PMTiles | 0% de desconto no cenário-base | Hipótese conservadora para R2 e Worker: não foi medida taxa de acerto. Cache real reduz operações no R2; um Worker executado em cada acesso continua contando requests do Worker. |
| Câmbio | R$ 5,0377 por USD | Observado: PTAX venda do BCB em 23/10/2026. |

## Capacidade e custo do motor

Capacidade de CPU por VPS na janela de pico:

```text
8 vCPU × 3.600 s/h × 3 h × 70% = 60.480 CPU-s por dia de pico
60.480 CPU-s ÷ 60 CPU-s por cálculo = 1.008 cálculos por VPS por dia de pico
VPS necessárias = max(1, ceil(MAU × CPU-s por cálculo ÷ 60.480))
```

Esta fórmula pressupõe uma chamada diária por MAU e uma única janela de concentração diária. A conta não deriva simultaneidade de MAU; explicita uma política de carga para que possa ser trocada por medidas reais. Ela também não verifica se RAM, conexões, disco, rede, ou o balanceador viram gargalo antes da CPU.

| MAU | VPS de 8 vCPU | Compute mensal | Compute por MAU |
|---:|---:|---:|---:|
| 100 | 1 | R$ 219,90 | R$ 2,20 |
| 500 | 1 | R$ 219,90 | R$ 0,44 |
| 1.000 | 1 | R$ 219,90 | R$ 0,22 |
| 2.500 | 3 | R$ 659,70 | R$ 0,26 |
| 5.000 | 5 | R$ 1.099,50 | R$ 0,22 |
| 10.000 | 10 | R$ 2.199,00 | R$ 0,22 |
| 25.000 | 25 | R$ 5.497,50 | R$ 0,22 |
| 50.000 | 50 | R$ 10.995,00 | R$ 0,22 |
| 100.000 | 100 | R$ 21.990,00 | R$ 0,22 |

O degrau entre 1.000 e 2.500 MAU existe porque a capacidade do servidor é arredondada para VPS inteiras. O custo médio por MAU só fica perto de R$ 0,22 após a ocupação das VPS; nos primeiros 100 MAU a instância inteira custa R$ 2,20 por MAU.

### Sensibilidade ao consumo de CPU

Mantendo 50.000 MAU, uma janela de 3 horas e a mesma VPS:

| CPU por cálculo | Capacidade por VPS/dia | VPS necessárias | Compute mensal |
|---:|---:|---:|---:|
| 5 s | 12.096 cálculos | 5 | R$ 1.099,50 |
| 10 s | 6.048 cálculos | 9 | R$ 1.979,10 |
| 30 s | 2.016 cálculos | 25 | R$ 5.497,50 |
| 60 s | 1.008 cálculos | 50 | R$ 10.995,00 |
| 120 s | 504 cálculos | 100 | R$ 21.990,00 |

### Sensibilidade à janela de atendimento

Com 60 CPU-s por cálculo, a capacidade estimada por VPS é de 1.008 cálculos em 3 horas, 2.688 em 8 horas e 8.064 em 24 horas. A tabela mostra as VPS necessárias se o sistema puder distribuir as solicitações por toda a janela informada:

| MAU | 3 h | 8 h | 24 h |
|---:|---:|---:|---:|
| 100 | 1 | 1 | 1 |
| 500 | 1 | 1 | 1 |
| 1.000 | 1 | 1 | 1 |
| 2.500 | 3 | 1 | 1 |
| 5.000 | 5 | 2 | 1 |
| 10.000 | 10 | 4 | 2 |
| 25.000 | 25 | 10 | 4 |
| 50.000 | 50 | 19 | 7 |
| 100.000 | 100 | 38 | 13 |

Janela de atendimento maior pode reduzir capacidade necessária, mas aumenta o tempo máximo de espera se todas as solicitações chegarem juntas. Isso requer política de fila e SLA de produto; não é ganho grátis de infraestrutura.

## Custos do basemap MapLibre/PMTiles

MapLibre GL JS é um renderer de mapa vetorial open source no cliente, sem tarifa por request do próprio renderer. O custo depende de onde o arquivo PMTiles e os dados ficam e como os acessos são entregues.

### Opção A — PMTiles em Cloudflare R2, sem Worker

Modelo Standard, conjunto de 20 GB e 3.000 leituras por MAU/mês:

```text
storage = max(0, 20 GB − 10 GB grátis) × US$ 0,015/GB-mês = US$ 0,15/mês
Class B = max(0, 3.000 × MAU − 10.000.000 grátis) × US$ 0,36 / 1.000.000
egress = US$ 0
```

R2 publica 10 GB-mês e 10 milhões de operações Class B gratuitas; a documentação lista US$ 0,015 por GB-mês no Standard, US$ 0,36 por milhão Class B e egress gratuito. Os valores em BRL abaixo já usam a PTAX desta análise.

### Opção B — PMTiles em R2 atrás de Cloudflare Worker

Acrescenta custo de Worker ao mesmo armazenamento/operações de R2. O Workers Free tem limite de 100 mil requests/dia; assumindo distribuição em 22 dias, 100 e 500 MAU cabem nessa média. A partir de 1.000 MAU o pico médio de 136 mil requests/dia supera o Free, então a projeção usa o Standard de US$ 5/mês, que inclui 10 milhões de requests e 30 milhões de milissegundos de CPU; excedentes custam US$ 0,30 por milhão de requests e US$ 0,02 por milhão de CPU-ms.

Para estimar CPU do Worker, usa-se **1 ms por leitura** como hipótese não medida. Não é benchmark. A conta supõe um Worker executado para cada acesso do cliente e nenhuma redução por cache na frente dele. A distribuição real das leituras também importa: o limite Free é diário, portanto uma concentração maior pode exigir o Standard com menos MAU.

| MAU | R2 direto | R2 + Worker | Parcela Worker adicionada |
|---:|---:|---:|---:|
| 100 | R$ 0,76 | R$ 0,76 | R$ 0,00 |
| 500 | R$ 0,76 | R$ 0,76 | R$ 0,00 |
| 1.000 | R$ 0,76 | R$ 25,94 | R$ 25,19 |
| 2.500 | R$ 0,76 | R$ 25,94 | R$ 25,19 |
| 5.000 | R$ 9,82 | R$ 42,57 | R$ 32,75 |
| 10.000 | R$ 37,03 | R$ 92,44 | R$ 55,41 |
| 25.000 | R$ 118,64 | R$ 246,60 | R$ 127,96 |
| 50.000 | R$ 254,66 | R$ 503,52 | R$ 248,86 |
| 100.000 | R$ 526,69 | R$ 1.017,36 | R$ 490,67 |

Os subtotais R2 e Worker são arredondados por serviço; quando convertidos e somados, podem diferir em até R$ 0,01 do total combinado da tabela final, que converte o total em USD antes de arredondar.

R2 direto reduz uma camada e o custo do Worker, mas qualquer URL pública de tiles pode ser compartilhada ou consultada por terceiros. Um Worker pode aplicar controles e cache, mas uma camada pública de basemap não é segredo e controles não impedem totalmente raspagem ou cópia. A análise não considera mitigação avançada contra abuso nem garante proteção contra consumo por terceiros.

### Opção C — PMTiles servidos pela VPS

Com 3.000 leituras × 40 KB, o tráfego estimado é **120 MB por MAU/mês**. Todos os tamanhos de cenário ficam abaixo dos “até 30 TB/mês” anunciados pela HostUS: 6 TB em 50.000 MAU e 12 TB em 100.000 MAU. Sob essa premissa, PMTiles no disco do mesmo servidor/cluster não acrescenta cobrança por tráfego à VPS, e os 20 GB do arquivo cabem no disco de 220 GB da BR-16G.

| MAU | Tráfego mensal de tiles estimado |
|---:|---:|
| 100 | 12 GB |
| 500 | 60 GB |
| 1.000 | 120 GB |
| 2.500 | 300 GB |
| 5.000 | 600 GB |
| 10.000 | 1,2 TB |
| 25.000 | 3 TB |
| 50.000 | 6 TB |
| 100.000 | 12 TB |

**Condição:** a página da HostUS informa “até 30 TB/mês” para os planos, mas não apresenta junto da tabela uma franquia contratual específica para BR-16G. Confirmar franquia, fair use, política de excedente e se o tráfego de entrada também conta antes de basear o serviço nisso. Sem essa confirmação, não registrar o custo incremental de egress como garantidamente zero.

AWS Lightsail é apenas uma sensibilidade de egress, não cotação equivalente à HostUS. A página atual lista US$ 0,15/GB para excedente de saída em São Paulo. Em uma conta simplificada, 5 TB acima de uma franquia de 7 TB custariam cerca de US$ 750 (R$ 3.778,28), fora o preço da instância. A franquia e as regras de agregação dependem do bundle; o cálculo não deve ser aplicado ao plano HostUS.

## Totais mensais comparáveis

As colunas “VPS + R2” usam a tabela de compute e a operação R2 direta. “VPS + R2 + Worker” soma o Worker na hipótese de 1 ms por acesso. “Tiles na VPS” supõe que a quota de tráfego HostUS cubra a hipótese de tiles; o total é igual ao compute apenas se a condição contratual acima for confirmada.

| MAU | Compute VPS | VPS + R2 direto | R$/MAU | VPS + R2 + Worker | R$/MAU | Motor + tiles na VPS* | R$/MAU |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | R$ 219,90 | R$ 220,66 | R$ 2,21 | R$ 220,66 | R$ 2,21 | R$ 219,90 | R$ 2,20 |
| 500 | R$ 219,90 | R$ 220,66 | R$ 0,44 | R$ 220,66 | R$ 0,44 | R$ 219,90 | R$ 0,44 |
| 1.000 | R$ 219,90 | R$ 220,66 | R$ 0,22 | R$ 245,84 | R$ 0,25 | R$ 219,90 | R$ 0,22 |
| 2.500 | R$ 659,70 | R$ 660,46 | R$ 0,26 | R$ 685,64 | R$ 0,27 | R$ 659,70 | R$ 0,26 |
| 5.000 | R$ 1.099,50 | R$ 1.109,32 | R$ 0,22 | R$ 1.142,07 | R$ 0,23 | R$ 1.099,50 | R$ 0,22 |
| 10.000 | R$ 2.199,00 | R$ 2.236,03 | R$ 0,22 | R$ 2.291,44 | R$ 0,23 | R$ 2.199,00 | R$ 0,22 |
| 25.000 | R$ 5.497,50 | R$ 5.616,14 | R$ 0,22 | R$ 5.744,10 | R$ 0,23 | R$ 5.497,50 | R$ 0,22 |
| 50.000 | R$ 10.995,00 | R$ 11.249,66 | R$ 0,22 | R$ 11.498,52 | R$ 0,23 | R$ 10.995,00 | R$ 0,22 |
| 100.000 | R$ 21.990,00 | R$ 22.516,69 | R$ 0,23 | R$ 23.007,36 | R$ 0,23 | R$ 21.990,00 | R$ 0,22 |

\* Total condicionado à confirmação da franquia e à capacidade de servir o arquivo sem degradar o motor. Nenhum dos totais inclui redundância, balanceador, backups adicionais, banco, autenticação, observabilidade paga, operação humana, aquisição/licença de dados, geração e atualização periódica dos PMTiles, domínio/TLS, impostos ou custo de desenvolvimento.

## Impactos e controles antes de uma implementação

- **Privacidade:** os endereços e coordenadas do romaneio podem identificar pessoas e locais de entrega. O backend passaria a recebê-los. Projetar TLS, validação e limite de payload, processamento temporário sem persistência por padrão, logs sem corpo do pedido/endereços, retenção mínima documentada e controles de acesso antes de criar endpoints. Isso não é uma conclusão de conformidade legal.
- **Abuso e custo:** publicar o endpoint permite chamadas automatizadas e sondagem de parâmetros. Considerar autenticação/entitlement, quotas e rate limit por usuário, limites de concorrência, proteção contra replay e orçamento/alertas; cada controle pode acrescentar trabalho ou serviços. Obfuscar o frontend não protege o motor se a API aceitar chamadas abertas.
- **Disponibilidade e UX:** cálculo remoto exige conectividade e adiciona latência de rede; o modo de falha precisa ser claro. A arquitetura atual ganha cálculo local/offline conforme ADR-002. Se o backend privado passar a ser regra, é necessário definir cache, fila, limites de espera e política durante indisponibilidade antes de alterar a experiência.
- **Operação:** Docker facilita empacotamento e reprodução do ambiente, mas não reduz custo de VPS nem substitui atualizações, firewall, TLS, monitoramento, backup, restauração e resposta a incidente. A VPS única é ponto único de falha; alta disponibilidade e balanceador aumentam a conta.
- **Escala real:** RAM por cálculo, comportamento de Node em CPU-bound, custo de serialização dos dados, quantidade de solicitações simultâneas e eficiência do solver podem exigir outros tamanhos ou arquitetura. A estimativa escala servidores idênticos de 8 vCPU, não uma configuração de produção validada.

## Próxima medição recomendada

Executar o motor e a receita completos em um VPS de teste e registrar, para lotes representativos e concorrência de 1, 5 e 10 solicitações: CPU-segundos, tempo de resposta, pico de RAM, tamanho do pedido/resposta, resultado/qualidade e taxa de erro. Fazer perfil com dados sintéticos não pessoais e medir a taxa de acerto de cache/requests range do PMTiles. Só depois recalcular capacidade e confirmar a quota de tráfego com a HostUS. A análise atual não substitui essa medição.

## Fontes consultadas em 25/10/2026

- HostUS VPS Brasil: BR-16G, recursos e preço mensal, além de “até 30 TB/mês” divulgado para os planos: [hostus.com.br/vps](https://hostus.com.br/vps/).
- MapLibre GL JS: biblioteca open source de renderização vetorial: [MapLibre GL JS](https://maplibre.org/projects/gl-js/).
- Protomaps PMTiles: formato usa HTTP Range Requests sob demanda, e cada leitura de range conta como GET no storage: [conceitos PMTiles](https://docs.protomaps.com/pmtiles/) e [PMTiles em cloud storage](https://docs.protomaps.com/pmtiles/cloud-storage).
- Cloudflare R2 Standard, operações, faixa gratuita e egress: [R2 pricing](https://developers.cloudflare.com/r2/pricing/) (página informa atualização em 01/10/2026).
- Cloudflare Workers Free/Standard, requests e CPU: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) (página informa atualização em 02/10/2026).
- AWS Lightsail em São Paulo: [preços de instância](https://aws.amazon.com/lightsail/pricing/) e [transferência de dados e overage](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-faq-data-transfer-allowance.html).
- Banco Central do Brasil: [PTAX de venda de 23/10/2026](https://ptax.bcb.gov.br/ptax_internet/consultarUltimaCotacaoDolar.do), R$ 5,0377 por USD.

## Conclusão

Nas premissas escolhidas, backend privado não significa que o custo seja sempre “apenas a VPS”: com tiles servidos pela VPS e tráfego dentro da quota, o mapa pode não acrescentar cobrança mensal de egress, mas compute, armazenamento, operação e disponibilidade continuam existindo. Com tiles no R2, há custo variável de requests; com Worker, há também plano/requests/CPU do Worker. Para decidir entre as opções faltam benchmark do motor, perfil de uso/concorrência e confirmação contratual de tráfego. A recomendação é usar este estudo para orientar o protótipo local com Docker e VPS de teste, sem registrar ainda uma escolha de produção.
