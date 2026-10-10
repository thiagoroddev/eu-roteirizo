# TASK-CHORE-063 · Ambiente OR-Tools da CI e testes sem falsos verdes

## Pedido e autorização
O mantenedor autorizou registrar e implementar a correção proposta após a falha remota do teste OR-Tools. Esta fatia pertence a TASK-BG-075.

## Causa e escopo
A CI instalava apenas Node/npm. Os dois testes procuravam um Python em caminho absoluto de outro repositório e retornavam silenciosamente quando o subprocesso ou servidor falhava. Sem OR-Tools, o spike retorna JSON `FAILED / ORTOOLS_NOT_INSTALLED` com exit 0, de modo que o teste falha em SUCCESS. A execução remota 37983004824 foi confirmada como failure no commit 0f2409d.

## Plano técnico aprovado
- `.github/workflows/quality.yml`: provisionar Python 3.14.4 com `actions/setup-python@v7`, instalar os requisitos fixados, executar `pip check` e imprimir versões. Exportar `ROUTING_LAB_PYTHON=python` para os testes.
- `routing-lab/requirements-ortools.txt`: fixar OR-Tools 9.15.6755 e o subconjunto de suas dependências diretas/transitivas usado no ambiente local; não carregar Flask, Valhalla ou pacotes alheios ao solver.
- `spikes/ortools/spike.test.ts`: selecionar Python pela variável ou pelo PATH e reprovar erro do subprocesso, exit não zero ou JSON sem sucesso, com saída e instrução de instalação.
- `providers/ortoolsClient.test.ts`: mesma seleção do Python; capturar erro/saída/encerramento; aguardar o anúncio após bind do próprio processo antes de consultar health; reprovar serviço indisponível e aguardar término após SIGTERM, com timeout e SIGKILL em caso de falha.
- README do laboratório e padrão Python existente: comandos de instalação e comportamento esperado dos testes.
- `validate.py` e artefatos locais: contraprovas reais com venv sem pacote, executável inexistente, subprocesso que sai com 42, servidor alheio na porta e ambiente provisionado; preservar comandos, relatórios Vitest, logs, versões e SHA-256 das fontes.
- Registro da tarefa e índices derivados: preservar a ligação com TASK-BG-075 e evidências desta execução.

A instalação real foi preferida a skips automáticos ou mocks exclusivos porque o pedido exige demonstrar a integração com o solver. Não foi criada uma segunda implementação de roteamento.

## Validação prevista
Cada contraprova negativa deve produzir exit 1 e diagnóstico próprio; testes HTTP impedidos não podem aparecer aprovados. O controle positivo deve executar os 13 testes sem skips, com matriz assimétrica e custo veicular conhecido de 450. Após as contraprovas: tipos, lint, suíte completa e build no ambiente fixado. Nenhuma prova local será rotulada como aprovação da CI remota.

## Desfecho e Validação Real
Instalação em ambiente virtual limpo e `pip check` aprovados. Cinco contraprovas ambientais produziram exit 1 e diagnóstico correto: pacote ausente, executável inexistente, exit 42, timeout e porta ocupada. Nenhum teste HTTP impedido apareceu aprovado; o processo externo do controle de porta ocupada foi preservado. O controle positivo executou 13/13 testes, sem skips.

Tipos, lint, suíte completa (167 arquivos, 1882 testes) e build aprovados no Node 25.9.0 com Python 3.14.4 e OR-Tools 9.15.6755. A auditoria npm no mesmo Node retornou zero vulnerabilidades. Os quatro logs foram copiados para as evidências, com hashes em `pipeline.json`. Avisos existentes: configuração npm `allow-remote`, `--localstorage-file` sem caminho e chunks de build acima de 500 kB; nenhum deles reprovou os comandos.

Armadilhas reais: SSD estava desmontado e foi remontado normalmente; o caminho absoluto removido mascarava ausência de pacote no Python padrão; um serviço alheio na mesma porta poderia mascarar falha no bind; o reporter JSON do Vitest marca falhas de beforeAll como suíte reprovada com zero testes falhos e três impedidos, mas omite o diagnóstico. O primeiro ensaio `validation/` preserva esse limite da captura; `validation-final/` usa simultaneamente reporters default e JSON e confere diagnóstico, estado da suíte e estado dos testes. Seu `all_checks_passed` é true. As fontes têm os mesmos SHA-256 registrados no ensaio final.

A validação remota ainda depende do envio deste ramo; os resultados locais não foram usados para afirmar que GitHub Actions já aprovou a alteração.

## Limites e uso
Não há mudança de UI, persistência, agrupamento ou cálculos do solver. Não há validação manual de mapa nesta fatia. Os defeitos de extremos, status e objetivo da ponte registrados em TASK-BG-075 continuam fora desta correção de ambiente.
