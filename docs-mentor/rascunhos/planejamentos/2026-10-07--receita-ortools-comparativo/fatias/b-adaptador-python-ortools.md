# B · Adaptador Python e contrato JSON

## Objetivo

Empacotar a operação de sequenciamento como adaptador pequeno, reproduzível e isolado, que recebe uma matriz já calculada e devolve sequência e proveniência sem assumir dados de rua.

## Escopo previsto

- Definir solicitação/resposta JSON versionadas: IDs ordenados, matriz dirigida, endpoints, modo de rota, objetivo suportado, limite, seed quando aplicável e metadados necessários. Validar dimensões, valores finitos, ausências, IDs repetidos e índices antes de chamar o solver.
- Fixar versão suportada de Python e OR-Tools no padrão de stack do projeto (`docs-mentor/padroes-de-stack/python-ortools.md`) e declarar comandos de instalação/execução local. Criar o padrão é parte da fatia porque hoje não há convenção dessa stack.
- Adaptar apenas o solver de matriz do protótipo. Rejeitar entrada incompatível com erro tipado; não incorporar Flask/upload/export, OSRM, grafo OSM próprio ou aproximações a pé.
- Devolver sequência por ID, estado real de busca, duração, orçamento e versão; não devolver sucesso silencioso para ausência de solução.
- Manter transporte isolado do núcleo de domínio. Seu mecanismo concreto segue a decisão da fatia A.

## Critérios de aceite futuros

- Fixture sintética cobre matriz dirigida, endpoints, rota aberta/fechada, input inválido e timeout/limite.
- Resposta não marca `OPTIMAL` para resultado que só é viável ou interrompido por orçamento.
- Protocolo não serializa `NaN`/`Infinity` como custo válido e mantém o diagnóstico de aresta ausente.
- Nenhum dado pessoal de `valhalla-teste` aparece no adaptador ou em fixtures.

## Habilidades e refinamento

Carregar `contratos-de-api`, `test-design` e guias do Mentor para runtime Python/dependência. Arquivos definitivos, licença/distribuição e comandos de gate devem ser verificados ao abrir esta fatia. Carga M/G; complexidade alta, dimensão dominante `profundidade_raciocinio`, perfil avançado, effort alto.
