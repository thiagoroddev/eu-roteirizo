# TASK-CHORE-063 · Evidências do ambiente OR-Tools

`validation-final/summary.json` resume cinco contraprovas ambientais e o controle provisionado. Todos os checks discriminatórios passaram; o controle executou 13 testes sem skips. Cada caso preserva relatório Vitest JSON e saída textual. Há comandos, versões e SHA-256 das fontes.

`validation/` preserva o ensaio preliminar: todas as falhas ambientais reprovaram a suíte, mas o JSON isolado omitiu o diagnóstico do erro em beforeAll no caso de porta ocupada. O resultado preliminar false não foi apagado nem confundido com falha do solver. A captura final usa dois reporters e inclui timeout.

`pipeline.json`, `gate-*.txt` e `audit.json` preservam tipos, lint, suíte completa (167 arquivos/1882 testes), build e auditoria npm no Node 25.9.0. Python 3.14.4; OR-Tools 9.15.6755. Nenhuma dessas provas locais equivale a executar a CI remota.

Para repetir as contraprovas, da raiz do repositório e após instalar `routing-lab/requirements-ortools.txt` em um venv:

```bash
python3 .mentor-saidas/routing-lab/TASK-CHORE-063/validate.py --python /caminho/do/venv/bin/python --out /diretorio/novo
```

O script cria seu próprio venv sem pacotes e subprocessos de controle, usa HTTP apenas em loopback e exige diretório de saída novo. A porta 5057 deve estar livre antes da campanha. Os tempos registrados descrevem estas execuções e não são benchmarks de eficiência.

Referências oficiais verificadas: [setup-python](https://github.com/actions/setup-python), [Python 3.14.4](https://www.python.org/downloads/release/python-3144/), [OR-Tools 9.15.6755](https://pypi.org/project/ortools/9.15.6755/).
