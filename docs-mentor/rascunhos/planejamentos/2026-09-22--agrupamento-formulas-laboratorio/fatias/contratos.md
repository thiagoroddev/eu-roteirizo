# Contratos comuns e fixtures de aceitação

Contrato transversal de propriedade e avaliação: ler `../08-receitas-formulas-e-avaliacao.md`. Fórmula de busca é da receita; régua de comparação é da rodada. Peso/ativação local não altera outra receita. As referências a score/objetivo neste documento precisam indicar qual desses papéis está sendo testado; os oráculos físicos continuam válidos.

Complemento aprovado obrigatório: `../09-caminhada-obrigatoria-e-adaptacao.md`. A receita completa, nativa ou adaptada, trata caminhada em individual e agrupado. Candidatura ao app exige todas as parcelas temporais obrigatórias do perfil, menor duração completa e validação consistente; maturidade no catálogo não muda capacidade nativa/adaptada. C3 integra adaptação/capacidades antes de D1; nenhum dado ausente vira zero, nem agrupamento apaga coordenadas/membros do universo.

Aprovada a direção inicial, estes são os contratos propostos para evitar decisões contraditórias entre fatias. Nomes podem ser ajustados ao código, preservando as semânticas. Não criar abstrações vazias para extensões futuras.

## Donos e evolução

| Dado | Dono da definição | Consumidores |
|---|---|---|
| Qualidade do caminho | B1a | Avaliadores, matriz, mapa, exportador |
| Validade/elegibilidade | B1b | Runner, tabela e relatórios |
| Universo/paradas/referência | C1 | Importação, agrupador, avaliadores e persistência |
| Recorte de estudo | H1 | Runner, tela, manifesto |
| Caminhada/pressupostos | C2 | Agrupador, fórmula, objetivo |
| Métrica/unidade/fórmula | F0 | Objetivo, editor, persistência |
| Configuração de receita/fórmula | F0 | C3, agrupador, objetivo e persistência |
| Adaptação e compatibilidade efetiva | C3 | D1/D2, registro, Worker, CLI e personalização |
| Envelope persistido | E1 | Storage, importação e exportação |

Mudanças de contrato são inicialmente aditivas. Leitores legados não devem precisar de uma migração destrutiva para a próxima fatia compilar. Novas capacidades ficam sem seleção pública até integração; evitar defaults que ativem comportamento incompleto.

## Separações obrigatórias

- Entrada original: entregas/pacotes e sua proveniência; imutável.
- Referência humana: grupos/ordem/âncoras conhecidos; não é algoritmo nem precisa cobrir tudo.
- Solução gerada: paradas e sequência, apontando aos IDs originais.
- Escopo: universo de comparação completo ou recorte explícito.
- Execução: finalizada/cancelada/orçamento/falha, independente de validade e cobertura.
- Avaliação: métricas, fórmula aplicada e qualidade dos dados; não apaga objetivo usado na busca.

Cobertura `complete | partial | unknown` é relativa ao universo explicitamente conhecido. Validade estrutural informa duplicados, IDs inexistentes, geometrias ou limites inválidos. Uma referência parcial pode ser válida, mas não elegível ao ranking completo.

## Forma mínima proposta

`LabStop`: ID, membros por deliveryId, âncora e proveniência, sequência interna e circuito. Pacotes são derivados dos membros; não manter duas listas editáveis concorrentes.

`GroupedSolution`: paradas e `stopSequence`, assinatura da partição, modalidade. Uma sequência expandida por entrega é uma projeção para exibição/exportação, nunca substituto do plano de paradas.

`RecipeConfig`: ID/revisão, estágios com ID/versão, parâmetros efetivos, fórmula/objetivo de busca e orçamentos. Dados JSON, sem funções. O registro resolve implementações por versão; ID desconhecido não desaparece silenciosamente.

`OperationalAssumptions`: velocidade veicular/pedestre, segundos por ponto, adicional por pacote, segundos por parada, hipótese de espera e semântica de acesso. O manifesto guarda os valores efetivamente usados.

`PathEvidence`: origem de caminho (`network | estimated | unavailable`), provedor/perfil e motivo. Caminho na rede pedestre derivada ainda carrega a ressalva de qualidade dessa rede. Precisão numérica finita não prova conexão.

`MetricCatalog`: chave/versão, unidade de entrada, disponibilidade, escopo, agregação/dependências e modelo produtor. Texto português é apresentação compartilhável; não importar React no núcleo. Valores adicionais são validados pelo registro, sem limitar todo o pipeline aos nove termos atuais. Campo enabled do termo controla participação no score e preserva peso; não apaga o diagnóstico. Detalhamento obrigatório em `../07-parcelas-e-extensibilidade.md`.

`EvaluationRecord`: ID da solução, fórmula/revisão, score/unidade, parcelas e causas de indisponibilidade. Reavaliar adiciona derivação com objetivo de busca original preservado.

## Compatibilidade e números

No transporte v2: custo/score indisponível usa null + motivo, sem NaN/Infinity. Campos numéricos legados podem existir internamente até migração na fronteira; nenhuma soma inválida vira zero. Termo de peso zero é omitido da contribuição, inclusive se a métrica estiver indisponível.

Fingerprints incluem cenário e identidade de pacotes, ordem relevante, projeções, malha/perfis, extremos, grupos/configuração, pressupostos e versões. Usar serialização canônica de dados sem depender da ordem de propriedades de objetos criados por UI diferente. Checksums verificam bytes; validação de domínio ainda é necessária.

Manter `RunManifest`/tipos legados alinhados ao `LabRunManifest` efetivamente usado. Não criar uma terceira família de resultados com campos parecidos.

## Regras operacionais iniciais ajustáveis

Defaults individuais históricos podem ser reproduzidos por perfil legado. Preset de agrupamento histórico r60/c120 fica disponível e editável, identificado como hipótese, sem limites extras ocultos. Raio de geração > 0 quando agrupamento automático estiver ativo; limites opcionais têm ausência explícita, contagens são inteiras positivas. Não impor teto de 50/60/120 m por conveniência de controle HTML.

Distinguir limite operacional (escolhido pelo usuário) de orçamento de CPU/operações (proteção de execução). Critério físico deixa de ser comprovado se depende apenas de estimativa geométrica; resultado pode permanecer estudável no perfil aproximado.

Âncora inicial é projeção de membro, ou humana preservada no modo de referência. Não buscar vagas. Pontos fixados como extremos permanecem unitários nesta versão. Demais grupos têm circuito fechado, incluindo última parada de rota veicular aberta.

Serviço do perfil experimental: segundos por ponto + segundos por cada pacote, incluindo o primeiro. Valor por pacote pode ser zero. Perfil de compatibilidade do app, agora confirmado no código: base por unidade de atendimento + adicional pelos pacotes além do primeiro daquela unidade; comercial pode ter várias unidades por ponto. C2 caracteriza e conserva ambos separadamente. Nunca trocar a semântica mantendo a mesma identidade de perfil.

Limites de caminhada não são sinônimos: raio espacial faz triagem; caminhada máxima desde a parada usa caminho pela rede; circuito na rede exclui acessos; caminhada total inclui acessos. Persistir nomes/unidades separados e informar qual limite rejeitou o grupo.

Loops novos de C2/D1/D2 recebem orçamento e sinal desde sua criação. E2a propaga contagem/progresso por fase; E2b torna preparação cooperativa e encerra Worker não responsivo pelo host. Checkpoint é uma tentativa completa validada, não qualquer rota parcial. A UI conserva somente os checkpoints efetivamente recebidos.

## Fixtures independentes propostas

Criar apenas quando uma fatia precisar, preferencialmente local ao teste; extrair fixture compartilhada quando houver segundo consumidor real. Nenhum dado pessoal versionado.

| Caso | Entrada | Oráculo esperado |
|---|---|---|
| Atendimento | 4 pontos, 6 pacotes; 60 s/ponto, 10 s/pacote, 30 s/parada | Serviço 300 s; overhead 120 s em 4 paradas, 60 s em 2 |
| Circuito | Rede com âncora–A=10 m, A–B=15 m, B–âncora=20 m; acessos 3 e 4 m por sentido | Rede 45 m; acessos ida/volta 14 m; caminhada 59 m; a 1 m/s, 59 s |
| Objetivo distinto | Origem O, fim livre; O–A=10 m/100 s, A–B=10 m/100 s; O–B=15 m/10 s, B–A=15 m/10 s | Distância escolhe A,B (20 m); tempo escolhe B,A (20 s); custos de atendimento constantes |
| Parcial | Universo com 5 pontos; referência atende 2 em uma parada | Cobertura 2/5; 3 não planejados; algoritmo recebe 5 ou recorte explícito de 2 |
| Cadeia | A–B e B–C dentro do raio; A–C fora | Grupo ancorado em A não pode conter C por transitividade |
| Desconexão | Par sem caminho, estimativa finita disponível | Não elegível ao perfil estrito; qualidade estimated no perfil que aceitar aproximação |
| Versões | Pacote v1 e v2 equivalentes no subconjunto legado | Leitura sem reescrever fonte; campos desconhecidos/ausentes não viram métricas comprovadas |

Para rota agrupada, conferir o resultado com aritmética independente e, em caso pequeno, enumeração de ordens. Não usar a mesma função produtiva para fabricar o esperado.

## Gates e entrega aplicáveis a todas as fatias

Ler comandos do contexto; no checkout consultado: tipos `npm run typecheck`, lint `npm run lint`, testes `npm run test`, build `npm run build`. Registrar via `task gate`/`task gates`. Testes focados e `npm run build:lab` complementam os gates, não substituem os declarados.

Testes abaixo e nos planos ainda são propostos. Vermelho deve discriminar comportamento, não falhar só por import inexistente. UI usa validação em desktop/celular e teclado; cálculo usa fixture conferível e caso real quando pertinente; persistência usa salvar/reabrir no banco isolado. Fatias de núcleo sem UI podem ser demonstradas por fixture/harness com resultados legíveis ao humano; não registrar execução unitária como confirmação humana.

Antes de fechar, preencher Desfecho com fatos observados, limites, ambiente/cache/concorrência, gates e contribuição ao épico. Não inventar êxito nem exigir que agrupamento ganhe em todo cenário.
