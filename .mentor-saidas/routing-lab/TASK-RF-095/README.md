# TASK-RF-095 · geração compartilhada e conservação de pacotes

`config-control.json` gera 3 endereços / 5 pacotes em linha, acesso explícito de 12 m e grafo de mão única. `config-both.json` e `config-none.json` mantêm coordenadas/pacotes e variam somente a direção/conectividade. Os diretórios `control`, `both`, `none` contêm arquivos reais produzidos pelo comando npm, sem OSM/rede.

## Evidências

- `red-B04.txt`: antes da correção, os testes retornam 3 linhas em vez de 5 e perdem IDs na ausência de rastreio.
- `focused.txt`: 97 testes nos seis arquivos de fronteira, incluindo os testes existentes. Há 81 combinações internas de layout × seed × contagem; isso não é uma alegação de 81 testes Vitest separados.
- `verification.json` e `verify.ts`: importadores UI/Node produzem o mesmo cenário; XLSX mantém 3 pontos/5 pacotes/rastreios/endereço/tipo; hashes conferidos. Dijkstra independente prova 200 m na cadeia e ausência de caminho reverso quando proibido. A prova diz respeito ao grafo sintético, não à rede real.
- `sensitivity.json`, `mutations.py` e quatro logs: perda de pacotes, adição de aresta no sentido proibido, remoção de extremos e aceitação de radians são detectadas por asserções (saída 1). Cada arquivo é restaurado em finally; falha de importação/ambiente não conta como detector aprovado.
- `initial-node-setup-failure.txt`: tentativa com ambiente Node do Vitest falhou porque o setup vigente depende de window; não era um teste da regra. A suíte usa o ambiente vigente e um subprocesso Node real para provar ausência de navegador.
- `initial-dependency-failure.txt` / `install.txt`: a árvore principal tinha dependências anteriores ao lockfile e faltava tsx. Instalação isolada via npm ci resolveu o ambiente. Os logs anteriores são mantidos para não apagar tentativas falhas.

## Replay

```bash
npm ci
npm run lab:generate -- --config .mentor-saidas/routing-lab/TASK-RF-095/config-control.json --output-dir /tmp/romaneio-controle-novo
node_modules/.bin/tsx --tsconfig tsconfig.app.json .mentor-saidas/routing-lab/TASK-RF-095/verify.ts
python3 .mentor-saidas/routing-lab/TASK-RF-095/mutations.py
```

O verificador lê os três diretórios versionados; não usa rede. O script de mutação exige worktree sem execuções concorrentes de testes/gates e restaura cada fonte. Use o runtime Node preparado pelo projeto, sem download implícito durante a prova.

## Limites e achado adicional

XLSX não conserva extremos, âncoras, acesso, grafo ou fórmula: JSON é a entrada completa. Fora da área operacional do Rio, o importador cru não garante a mesma identidade; a CLI exige `--json-only`. A tela mantém sua validação OSM e mínimo de dois cliques; o núcleo admite zero/uma entrega para fixtures.

O fingerprint existente das rodadas (`core/manifest.ts`) é igual nos três grafos apesar de um permitir ida e volta, outro só ida e outro nenhum caminho. Isso comprova falta de cobertura de topologia pelo fingerprint, não demonstra sozinho uma colisão de cache. O hash do novo gerador inclui a serialização completa de nós/arestas/direções/flags. A correção de proveniência das rodadas pertence à próxima fatia C/D e está registrada no épico.

Geração concluída, hashes íntegros ou testes verdes não certificam que todas as receitas são eficientes/corretas. Campanhas, matriz/eventos ao vivo, restrições complexas e análise global continuam nas fatias seguintes.

Tentativas finais iniciais: lint falhou somente na formatação de verify.ts; testes tiveram 1917 aprovações e duas falhas administrativas, pois habilidades no plano foram registradas como strings em vez de objetos nome/motivo/origem. Ambos corrigidos sem mudar o algoritmo/testes de produto. Logs first e first-full preservam os resultados originais.

Gates finais: tipos/lint/build aprovados, 1919 testes em 170 arquivos aprovados e npm audit com zero vulnerabilidades. `pipeline.json` e logs gate-*-full.txt registram comandos, resultados e ambiente. Revisão leve feita pela sessão autora; não é revisão independente. Encerramento administrativo autorizado explicitamente pelo usuário e registrado pelo CLI em 10/10/2026; não houve validação manual física. As rejeições anteriores e a autorização posterior estão preservadas em approval-rejections.json.

Após o fechamento: `post-close-integrity.txt` registra 54 testes administrativos aprovados. A nova linha fez o índice gerado exceder a tolerância da exceção existente de 40.000 caracteres; ajuste restrito a 45.000 em docs-mentor/tetos.json, sem truncar histórico. `mentor verificar` aprovado após o ajuste.
