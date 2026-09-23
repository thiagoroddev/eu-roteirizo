# JSONs para importar no Eu Roteirizo

Execução 2026-09-14T10-14-47-182Z: 80/80 arquivos verificados pelo parser, importador, armazenamento e hidratação do app em IndexedDB de teste. Estado da bateria: complete-spatial-evaluation.

1. No app, clique em **Importar roteiro (.json)**.
2. Selecione um arquivo **case-*-r*m-p10m.json desta pasta**; não selecione index.json, report.json, details.json ou GeoJSON.
3. Abra/expanda as paradas para examinar veículo, membros e entregas que continuam livres. Você pode editar a cópia experimental.

Pasta local: E:\repositorios\projetos-pessoais\pilotos\teste-mentor-comagenteantigo\.mentor-saidas\auto-anchors\2026-09-14T10-14-47-182Z\importaveis

Cada arquivo usa o schema eu-roteirizo/roteiro/v1 e identidade própria. Variantes/execuções não substituem referências manuais. Reimportar o MESMO arquivo atualiza essa cópia e pode substituir edições feitas nela; exporte sua cópia editada antes de reimportar.

**INSPEÇÃO ESPACIAL: A SEQUÊNCIA NÃO FOI OTIMIZADA.** Os caminhos de veículo e a pé são recalculados pelo app com sua malha atual, que pode diferir do snapshot do teste. Sem malha/caminho, o app pode desenhar trechos retos. Não interprete esses percursos como qualidade de roteirização já validada.

**ÂNCORAS DO GERADOR (chave INSPECAO_ANCORAS_DO_EXPERIMENTO=1).** Cada parada sai na âncora que o gerador escolheu, marcada como escolha manual para o app não reaplicar o padrão; o nome do roteiro traz "ANCORAS DO EXPERIMENTO" e o do arquivo, "-ancoras-do-experimento". Os grupos e as âncoras são resultados do motor.

O início da referência é preservado quando existe; sem referência ele permanece não definido. A ordem interna dos membros usa o padrão atual do app, sem mudar a âncora ou o grupo. Pontos pendentes permanecem livres; não viram ignorados.

A semente original e a âncora padrão continuam em ../details.json. O schema atual não persiste explicitamente a semente: mover/reabrir/resetar segue o comportamento existente do app, a ser evoluído na RF-034.

## Escolher o arquivo

| Romaneio original | Raio (m) | Paradas provisórias | Pendentes livres | JSON importável |
|---|---:|---:|---:|---|
| 01-12-2025.xlsx | 30 | 36 | 0 | [case-001-r30m-p10m-ancoras-do-experimento.json](case-001-r30m-p10m-ancoras-do-experimento.json) |
| 01-12-2025.xlsx | 60 | 22 | 0 | [case-001-r60m-p10m-ancoras-do-experimento.json](case-001-r60m-p10m-ancoras-do-experimento.json) |
| 01-12-2025.xlsx | 90 | 13 | 0 | [case-001-r90m-p10m-ancoras-do-experimento.json](case-001-r90m-p10m-ancoras-do-experimento.json) |
| 01-12-2025.xlsx | 120 | 10 | 0 | [case-001-r120m-p10m-ancoras-do-experimento.json](case-001-r120m-p10m-ancoras-do-experimento.json) |
| 03-11-2025.xlsx | 30 | 43 | 1 | [case-002-r30m-p10m-ancoras-do-experimento.json](case-002-r30m-p10m-ancoras-do-experimento.json) |
| 03-11-2025.xlsx | 60 | 34 | 0 | [case-002-r60m-p10m-ancoras-do-experimento.json](case-002-r60m-p10m-ancoras-do-experimento.json) |
| 03-11-2025.xlsx | 90 | 29 | 0 | [case-002-r90m-p10m-ancoras-do-experimento.json](case-002-r90m-p10m-ancoras-do-experimento.json) |
| 03-11-2025.xlsx | 120 | 21 | 0 | [case-002-r120m-p10m-ancoras-do-experimento.json](case-002-r120m-p10m-ancoras-do-experimento.json) |
| 1/19-11-2025.xlsx | 30 | 35 | 3 | [case-003-r30m-p10m-ancoras-do-experimento.json](case-003-r30m-p10m-ancoras-do-experimento.json) |
| 1/19-11-2025.xlsx | 60 | 23 | 0 | [case-003-r60m-p10m-ancoras-do-experimento.json](case-003-r60m-p10m-ancoras-do-experimento.json) |
| 1/19-11-2025.xlsx | 90 | 17 | 0 | [case-003-r90m-p10m-ancoras-do-experimento.json](case-003-r90m-p10m-ancoras-do-experimento.json) |
| 1/19-11-2025.xlsx | 120 | 15 | 0 | [case-003-r120m-p10m-ancoras-do-experimento.json](case-003-r120m-p10m-ancoras-do-experimento.json) |
| 10-11-2025.xlsx | 30 | 37 | 4 | [case-004-r30m-p10m-ancoras-do-experimento.json](case-004-r30m-p10m-ancoras-do-experimento.json) |
| 10-11-2025.xlsx | 60 | 26 | 0 | [case-004-r60m-p10m-ancoras-do-experimento.json](case-004-r60m-p10m-ancoras-do-experimento.json) |
| 10-11-2025.xlsx | 90 | 18 | 0 | [case-004-r90m-p10m-ancoras-do-experimento.json](case-004-r90m-p10m-ancoras-do-experimento.json) |
| 10-11-2025.xlsx | 120 | 12 | 0 | [case-004-r120m-p10m-ancoras-do-experimento.json](case-004-r120m-p10m-ancoras-do-experimento.json) |
| 10-12-2025.xlsx | 30 | 31 | 0 | [case-005-r30m-p10m-ancoras-do-experimento.json](case-005-r30m-p10m-ancoras-do-experimento.json) |
| 10-12-2025.xlsx | 60 | 17 | 0 | [case-005-r60m-p10m-ancoras-do-experimento.json](case-005-r60m-p10m-ancoras-do-experimento.json) |
| 10-12-2025.xlsx | 90 | 12 | 0 | [case-005-r90m-p10m-ancoras-do-experimento.json](case-005-r90m-p10m-ancoras-do-experimento.json) |
| 10-12-2025.xlsx | 120 | 9 | 0 | [case-005-r120m-p10m-ancoras-do-experimento.json](case-005-r120m-p10m-ancoras-do-experimento.json) |
| 12-11-2025.xlsx | 30 | 38 | 4 | [case-006-r30m-p10m-ancoras-do-experimento.json](case-006-r30m-p10m-ancoras-do-experimento.json) |
| 12-11-2025.xlsx | 60 | 26 | 0 | [case-006-r60m-p10m-ancoras-do-experimento.json](case-006-r60m-p10m-ancoras-do-experimento.json) |
| 12-11-2025.xlsx | 90 | 14 | 0 | [case-006-r90m-p10m-ancoras-do-experimento.json](case-006-r90m-p10m-ancoras-do-experimento.json) |
| 12-11-2025.xlsx | 120 | 12 | 0 | [case-006-r120m-p10m-ancoras-do-experimento.json](case-006-r120m-p10m-ancoras-do-experimento.json) |
| 14-11-2025.xlsx | 30 | 31 | 1 | [case-007-r30m-p10m-ancoras-do-experimento.json](case-007-r30m-p10m-ancoras-do-experimento.json) |
| 14-11-2025.xlsx | 60 | 24 | 0 | [case-007-r60m-p10m-ancoras-do-experimento.json](case-007-r60m-p10m-ancoras-do-experimento.json) |
| 14-11-2025.xlsx | 90 | 18 | 0 | [case-007-r90m-p10m-ancoras-do-experimento.json](case-007-r90m-p10m-ancoras-do-experimento.json) |
| 14-11-2025.xlsx | 120 | 13 | 0 | [case-007-r120m-p10m-ancoras-do-experimento.json](case-007-r120m-p10m-ancoras-do-experimento.json) |
| 15-05-2026.xlsx | 30 | 31 | 1 | [case-008-r30m-p10m-ancoras-do-experimento.json](case-008-r30m-p10m-ancoras-do-experimento.json) |
| 15-05-2026.xlsx | 60 | 18 | 1 | [case-008-r60m-p10m-ancoras-do-experimento.json](case-008-r60m-p10m-ancoras-do-experimento.json) |
| 15-05-2026.xlsx | 90 | 12 | 0 | [case-008-r90m-p10m-ancoras-do-experimento.json](case-008-r90m-p10m-ancoras-do-experimento.json) |
| 15-05-2026.xlsx | 120 | 8 | 0 | [case-008-r120m-p10m-ancoras-do-experimento.json](case-008-r120m-p10m-ancoras-do-experimento.json) |
| 16-07-2026.xlsx | 30 | 29 | 4 | [case-009-r30m-p10m-ancoras-do-experimento.json](case-009-r30m-p10m-ancoras-do-experimento.json) |
| 16-07-2026.xlsx | 60 | 18 | 0 | [case-009-r60m-p10m-ancoras-do-experimento.json](case-009-r60m-p10m-ancoras-do-experimento.json) |
| 16-07-2026.xlsx | 90 | 12 | 0 | [case-009-r90m-p10m-ancoras-do-experimento.json](case-009-r90m-p10m-ancoras-do-experimento.json) |
| 16-07-2026.xlsx | 120 | 9 | 0 | [case-009-r120m-p10m-ancoras-do-experimento.json](case-009-r120m-p10m-ancoras-do-experimento.json) |
| 18-06-2026.xlsx | 30 | 27 | 2 | [case-010-r30m-p10m-ancoras-do-experimento.json](case-010-r30m-p10m-ancoras-do-experimento.json) |
| 18-06-2026.xlsx | 60 | 15 | 0 | [case-010-r60m-p10m-ancoras-do-experimento.json](case-010-r60m-p10m-ancoras-do-experimento.json) |
| 18-06-2026.xlsx | 90 | 11 | 0 | [case-010-r90m-p10m-ancoras-do-experimento.json](case-010-r90m-p10m-ancoras-do-experimento.json) |
| 18-06-2026.xlsx | 120 | 9 | 0 | [case-010-r120m-p10m-ancoras-do-experimento.json](case-010-r120m-p10m-ancoras-do-experimento.json) |
| 19-06-2026.xlsx | 30 | 28 | 1 | [case-011-r30m-p10m-ancoras-do-experimento.json](case-011-r30m-p10m-ancoras-do-experimento.json) |
| 19-06-2026.xlsx | 60 | 18 | 0 | [case-011-r60m-p10m-ancoras-do-experimento.json](case-011-r60m-p10m-ancoras-do-experimento.json) |
| 19-06-2026.xlsx | 90 | 12 | 0 | [case-011-r90m-p10m-ancoras-do-experimento.json](case-011-r90m-p10m-ancoras-do-experimento.json) |
| 19-06-2026.xlsx | 120 | 11 | 0 | [case-011-r120m-p10m-ancoras-do-experimento.json](case-011-r120m-p10m-ancoras-do-experimento.json) |
| 2/15-12-2025.xlsx | 30 | 35 | 2 | [case-012-r30m-p10m-ancoras-do-experimento.json](case-012-r30m-p10m-ancoras-do-experimento.json) |
| 2/15-12-2025.xlsx | 60 | 24 | 0 | [case-012-r60m-p10m-ancoras-do-experimento.json](case-012-r60m-p10m-ancoras-do-experimento.json) |
| 2/15-12-2025.xlsx | 90 | 16 | 0 | [case-012-r90m-p10m-ancoras-do-experimento.json](case-012-r90m-p10m-ancoras-do-experimento.json) |
| 2/15-12-2025.xlsx | 120 | 13 | 0 | [case-012-r120m-p10m-ancoras-do-experimento.json](case-012-r120m-p10m-ancoras-do-experimento.json) |
| 20-05-2026.xlsx | 30 | 26 | 4 | [case-013-r30m-p10m-ancoras-do-experimento.json](case-013-r30m-p10m-ancoras-do-experimento.json) |
| 20-05-2026.xlsx | 60 | 18 | 1 | [case-013-r60m-p10m-ancoras-do-experimento.json](case-013-r60m-p10m-ancoras-do-experimento.json) |
| 20-05-2026.xlsx | 90 | 16 | 0 | [case-013-r90m-p10m-ancoras-do-experimento.json](case-013-r90m-p10m-ancoras-do-experimento.json) |
| 20-05-2026.xlsx | 120 | 13 | 0 | [case-013-r120m-p10m-ancoras-do-experimento.json](case-013-r120m-p10m-ancoras-do-experimento.json) |
| 21-11-2025.xlsx | 30 | 31 | 2 | [case-014-r30m-p10m-ancoras-do-experimento.json](case-014-r30m-p10m-ancoras-do-experimento.json) |
| 21-11-2025.xlsx | 60 | 18 | 0 | [case-014-r60m-p10m-ancoras-do-experimento.json](case-014-r60m-p10m-ancoras-do-experimento.json) |
| 21-11-2025.xlsx | 90 | 11 | 0 | [case-014-r90m-p10m-ancoras-do-experimento.json](case-014-r90m-p10m-ancoras-do-experimento.json) |
| 21-11-2025.xlsx | 120 | 8 | 0 | [case-014-r120m-p10m-ancoras-do-experimento.json](case-014-r120m-p10m-ancoras-do-experimento.json) |
| 24-04-2026.xlsx | 30 | 37 | 0 | [case-015-r30m-p10m-ancoras-do-experimento.json](case-015-r30m-p10m-ancoras-do-experimento.json) |
| 24-04-2026.xlsx | 60 | 22 | 0 | [case-015-r60m-p10m-ancoras-do-experimento.json](case-015-r60m-p10m-ancoras-do-experimento.json) |
| 24-04-2026.xlsx | 90 | 18 | 0 | [case-015-r90m-p10m-ancoras-do-experimento.json](case-015-r90m-p10m-ancoras-do-experimento.json) |
| 24-04-2026.xlsx | 120 | 13 | 0 | [case-015-r120m-p10m-ancoras-do-experimento.json](case-015-r120m-p10m-ancoras-do-experimento.json) |
| 28-11-2025.xlsx | 30 | 31 | 2 | [case-016-r30m-p10m-ancoras-do-experimento.json](case-016-r30m-p10m-ancoras-do-experimento.json) |
| 28-11-2025.xlsx | 60 | 20 | 0 | [case-016-r60m-p10m-ancoras-do-experimento.json](case-016-r60m-p10m-ancoras-do-experimento.json) |
| 28-11-2025.xlsx | 90 | 13 | 0 | [case-016-r90m-p10m-ancoras-do-experimento.json](case-016-r90m-p10m-ancoras-do-experimento.json) |
| 28-11-2025.xlsx | 120 | 9 | 0 | [case-016-r120m-p10m-ancoras-do-experimento.json](case-016-r120m-p10m-ancoras-do-experimento.json) |
| 3/06-07-2026.xlsx | 30 | 32 | 3 | [case-017-r30m-p10m-ancoras-do-experimento.json](case-017-r30m-p10m-ancoras-do-experimento.json) |
| 3/06-07-2026.xlsx | 60 | 20 | 0 | [case-017-r60m-p10m-ancoras-do-experimento.json](case-017-r60m-p10m-ancoras-do-experimento.json) |
| 3/06-07-2026.xlsx | 90 | 15 | 0 | [case-017-r90m-p10m-ancoras-do-experimento.json](case-017-r90m-p10m-ancoras-do-experimento.json) |
| 3/06-07-2026.xlsx | 120 | 13 | 0 | [case-017-r120m-p10m-ancoras-do-experimento.json](case-017-r120m-p10m-ancoras-do-experimento.json) |
| 30-04-2026.xlsx | 30 | 47 | 1 | [case-018-r30m-p10m-ancoras-do-experimento.json](case-018-r30m-p10m-ancoras-do-experimento.json) |
| 30-04-2026.xlsx | 60 | 31 | 0 | [case-018-r60m-p10m-ancoras-do-experimento.json](case-018-r60m-p10m-ancoras-do-experimento.json) |
| 30-04-2026.xlsx | 90 | 19 | 0 | [case-018-r90m-p10m-ancoras-do-experimento.json](case-018-r90m-p10m-ancoras-do-experimento.json) |
| 30-04-2026.xlsx | 120 | 16 | 0 | [case-018-r120m-p10m-ancoras-do-experimento.json](case-018-r120m-p10m-ancoras-do-experimento.json) |
| 4/03-09-2026.xlsx | 30 | 36 | 4 | [case-019-r30m-p10m-ancoras-do-experimento.json](case-019-r30m-p10m-ancoras-do-experimento.json) |
| 4/03-09-2026.xlsx | 60 | 22 | 0 | [case-019-r60m-p10m-ancoras-do-experimento.json](case-019-r60m-p10m-ancoras-do-experimento.json) |
| 4/03-09-2026.xlsx | 90 | 13 | 0 | [case-019-r90m-p10m-ancoras-do-experimento.json](case-019-r90m-p10m-ancoras-do-experimento.json) |
| 4/03-09-2026.xlsx | 120 | 11 | 0 | [case-019-r120m-p10m-ancoras-do-experimento.json](case-019-r120m-p10m-ancoras-do-experimento.json) |
| 6/27-11-2025.xlsx | 30 | 24 | 0 | [case-020-r30m-p10m-ancoras-do-experimento.json](case-020-r30m-p10m-ancoras-do-experimento.json) |
| 6/27-11-2025.xlsx | 60 | 14 | 0 | [case-020-r60m-p10m-ancoras-do-experimento.json](case-020-r60m-p10m-ancoras-do-experimento.json) |
| 6/27-11-2025.xlsx | 90 | 9 | 0 | [case-020-r90m-p10m-ancoras-do-experimento.json](case-020-r90m-p10m-ancoras-do-experimento.json) |
| 6/27-11-2025.xlsx | 120 | 6 | 0 | [case-020-r120m-p10m-ancoras-do-experimento.json](case-020-r120m-p10m-ancoras-do-experimento.json) |

Arquivos privados com coordenadas e dados reais de entrega. Não publicar nem enviar a visualizadores externos.
