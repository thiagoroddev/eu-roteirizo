# Evidências da TASK-RF-097

Os casos determinísticos e a contagem final dos gates estão em [`verification.json`](./verification.json). Os testes não chamam serviços reais: a matriz de Valhalla é observada por spies e o teste de caixa geográfica usa `fetch` stubado. Assim, a evidência demonstra igualdade dos contratos e invariantes locais; não afirma que uma resposta externa específica do Valhalla ou OSM está correta.

O caso de agrupamento mantém cinco pacotes distribuídos em três endereços como três coordenadas de entrega. Com dois extremos externos e uma âncora de rota humana, os adaptadores preparam seis coordenadas únicas para as matrizes. A malha grande contém 150 mil nós e prova a caixa `(0, 0, 0.999, 0.149)` sem expandir a coleção em argumentos de função.

O fingerprint distingue direção de arestas e restrições por nó e via, mas não declara versão de tiles remotos. O adaptador de snapshot Node continua descartando restrições já na leitura; esse limite conhecido da trilha B05/D permanece fora desta fatia.

Resultado final do gate integral: **172 arquivos e 1.992 testes aprovados, sem falhas ou testes ignorados**. O Python local inicialmente não tinha OR-Tools; para não mascarar a integração, instalei em /tmp as versões fixadas em requirements-ortools.txt e executei o gate oficial com ROUTING_LAB_PYTHON apontado ao Python 3.14.4. A saída completa está em gate-testes.log; os logs de tipos, lint e build também estão preservados neste diretório.

O próximo passo de observabilidade é a C2b de TASK-BG-075: eventos incrementais e logs estruturados de I/O/matriz, para que a análise deixe de depender de copiar logs manualmente.
