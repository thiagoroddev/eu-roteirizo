# C1 — Paradas agrupadas e referência humana preservada

Tipo RF; Strict; esforço humano M / IA G. Depende de B1b. CA03–04, CA24–25; cria contrato central do épico.

## Resultado

Importar pontos/pacotes e referência humana como objetos distintos. Roteiro parcial e roteiro vazio são entradas válidas. Completar automaticamente as paradas humanas com pontos faltantes é proibido; os geradores recebem o universo integral conhecido.

Revisão do contrato antes de executar: `../09-caminhada-obrigatoria-e-adaptacao.md`. Individual usa a mesma estrutura de parada, com um ponto e seu acesso pedestre; agrupado conserva membros/circuito por trás da âncora. Registrar modo solicitado/efetivo independentemente da quantidade de grupos múltiplos. Preparar contrato aditivo para C3; não substituir entregas originais por uma coordenada nem inventar caminhada zero.

## Arquivos

- `core/types.ts`: LabStop, solução, HumanRouteReference e cobertura.
- [novo] `core/grouping.ts`: configuração tipada e contrato do estágio, sem motor ainda.
- `core/scenario.ts` e teste: cenário imutável e derivação individual identificada.
- `browser/scenarioImport.ts` e teste: bruto/JSON completo/parcial sem perda de proveniência.
- `core/validation.ts` e teste: partição e cobertura de referência.
- [novo] `core/grouping.test.ts`: invariantes da estrutura e configuração.

## Sequência

1. Fixtures de 5 pontos: todos planejados; apenas 2 em paradas; nenhuma parada; pacote duplicado; referência a ponto inexistente.
2. Preservar pontos/pacotes normalizados como universo. Referência guarda ordem, âncoras, parâmetros e fonte. IDs de paradas são distintos dos IDs de entrega.
3. Reconciliar rows/points/stops por identidade estável; contar pacotes por membros. Divergências de fonte geram diagnóstico, não correção geográfica silenciosa.
4. Pontos não planejados ficam fora da sequência humana. Universo desconhecido recebe marca explícita: não afirmar 100% do romaneio por cobrir só o conteúdo disponível.
5. Bruto não exige referência. Normalização pode ocorrer internamente, com relatório de rejeições/coordenadas ausentes; nenhuma entrega descartada desaparece do denominador sem decisão explícita.
6. Derivação individual usa projeções próprias, não repete âncora humana de grupo atribuindo acesso zero a cada membro. Manter cenário legado identificado enquanto C2 disponibiliza acesso calculado.
7. Tratar a referência como dado não confiável na fronteira. Strings pessoais permanecem locais e não entram em fixtures/log de produção.
8. Preservar os atributos usados no atendimento do app (tipo residencial/comercial e complementos por pacote), ou unidades normalizadas com versão/proveniência. Não reduzir tudo a packageCount: C2 precisa reproduzir base por unidade e pacote adicional. Atributo ausente recebe diagnóstico/política explícita, não unidade inventada como comprovada.

## Aceites

- `scenarioImport.test.ts > mantém pontos não planejados fora da referência humana`: universo 5, referência 2, não planejados 3.
- `scenarioImport.test.ts > aceita referência vazia e sinaliza universo desconhecido`.
- `scenario.test.ts > derivação individual preserva identidade sem herdar agrupamento humano`.
- `validation.test.ts > partição completa conserva IDs de pontos e pacotes`.
- `grouping.test.ts > raio e caminhada são configuração e não identidade da entrega`.

Manual: importar XLSX e JSON reais; 51 pontos/65 pacotes em ambos, 36 paradas somente na referência completa fornecida. Conferir fixture parcial e vazia separadamente. Não afirmar teste com JSON real parcial inexistente.

Reversibilidade: extensão de domínio; formato persistido v2 só em E1. Risco de inventar universo completo a partir de fonte parcial: cobertura/origem explícitas e teste. Alternativa de substituir entregas por centroides descartada por perder identidade/custos. Sem dependências novas; detalhamento de importação cabe no pedido de estudar bruto e escolhas humanas.
