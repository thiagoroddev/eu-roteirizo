# TASK-RF-100 · Evidência sintética do bridge OR-Tools

As três chamadas executam `solve_matrix_tsp` da implementação Python real em matrizes dirigidas artificiais. Não há endereços, pessoas, geocodificação, OSM ou rede externa. O oráculo calcula cada soma diretamente da matriz e compara a resposta do bridge.

- **Extremidades fixas (a → c):** sequência `a,b,c`; arcos `a→b=1` e `b→c=1`, veículo `2`; serviço `10+20+30=60`; total `62`. O destino terminal aparece uma vez.
- **Retorno à origem (a → a):** sequência de entregas `a,b,c`, sem duplicar `a`; arcos `a→b=1`, `b→c=1`, `c→a=10`, veículo `12`; serviço `60`; total `72`.
- **Âncora externa com serviço zero:** sequência `external-start,a,b`; arcos `external-start→a=1`, `a→b=1`, `b→terminal=0`, veículo `2`; serviço `0+20+30=50`; total `52`.
- **Enum instalada:** os códigos 0–7 e seus nomes crus e canônicos constam em `evidence.json`. Só `ROUTING_OPTIMAL` é canonicalizado como `OPTIMAL`. O status parcial continua viável, preserva a rota e marca o orçamento esgotado porque a definição oficial diz que mais tempo poderia melhorar a solução ([OR-Tools RoutingSearchStatus](https://github.com/google/or-tools/blob/stable/ortools/constraint_solver/routing_enums.proto)).

O `evidence.json` preserva as respostas observadas, versões de Python/OR-Tools e hashes SHA-256 das fontes de implementação/teste, gates verdes e gate vermelho registrado antes da correção. O gate completo `npm run test` passou com **2.025 testes em 173 arquivos**; typecheck, lint e build também foram aprovados. Os caminhos dos logs e hashes estão no JSON.

A evidência usa somente IDs sintéticos. Endereço, rua, número, CEP, coordenada e ID canônico isolados continuam tratados pelo padrão do projeto como dados operacionais de roteirização, não dados pessoais; nada foi ocultado aqui.
