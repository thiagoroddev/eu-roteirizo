# Retomada da BG-030 — interrupção solicitada pelo mantenedor

> **Consumido em 28/09/26.** A retomada foi executada; o estado atual está na narrativa `docs-mentor/tarefas/abertas/TASK-BG-030.md` (seções "Retomada em 28/09", "Desfecho e Validação Real" e "Ampliação de escopo autorizada"). Este arquivo fica como registro histórico do handoff.

O mantenedor pediu encerrar esta sessão para continuar em outra IA. Não continuar automaticamente. Ele quer ser avisado quando o fluxo completo estiver pronto para testar manualmente. A BG-030 ainda NÃO está liberada para esse teste.

## Autorizações e estado

- Ler `.mentor/nucleo.md` primeiro. Não carregar narrativas concluídas `--estudo-humano.md`; usar JSON/histórico CLI.
- Plano integral aprovado: `i3-bg028-implementation-plan.md`, SHA aa3bf6f85700271933254ecbc56012a8da96f7769e64f76d25ae214c84b7c625. Narrativas abertas BG-028/BG-030 preservam o plano integral. Divisão A/B aprovada.
- BG-029 foi finalizada e commitada com autorização explícita: commit `5ca2b3a`, em main, sem push. Contexto deste protótipo solo dispensa PR. Não houve autorização de push desse commit.
- BG-030 foi puxada/iniciada pelo CLI após fechamento da dependência. Portão 1 já aprovado; continuar implementação sem pedir aprovação redundante. Fechamento/commit/push da BG-030 não estão autorizados.
- Coordenadora BG-028 permanece aberta e parcial. Não declarar épico completo.

## BG-029 concluída

Origem semântica de Scenario, snapshot separado do roteiro humano, normalização do universo pela fonte bruta, extremos livres em novos JSONs e `projectExecutableScenario` na fronteira do runner. Pacotes v1/v2 legados conservam partições operacionais; origem configured-route explícita continua isolada. Par real JSON/XLSX de 25/09: universo igual, 65 pontos/85 volumes; 13 grupos somente na referência. Não reconstruir ordem antiga de históricos sem fonte bruta.

Revisões independentes REV-001 a REV-004 registradas. REV-001 encontrou perda de partição operacional em pacote legado, corrigida com regressões. REV-004 APROVADO cobre também correção necessária no Mentor: cobertura exclui somente índices gerados requisitos/implementados.md e pendentes.md; requisitos normativos/ADRs continuam protegidos. Patch registrado e melhoria em Corrigidas aqui. Não remover salvaguardas nem criar revisão fictícia.

Bateria final BG-029 aprovada pelo CLI: tipos1790623977762, lint1790624005895, testes1790624220323, build1790624240451, em docs-mentor/.evidencias/logs. Exceção específica de teto para narrativa BG-029 em docs-mentor/tetos.json preserva plano integral. `mentor verificar` passou antes do commit.

## BG-030: código parcial, não commitado

Somente os 10 arquivos de produto aprovados desta filha estão sendo alterados. Consultar `git diff` para a verdade atual.

- Novo `browser/referencePresentation.ts`: modelo puro human-reference sem LabRunAttempt/score; snapshot do roteiro/configuração/ignorados/membros; estimativas imediatas usando plannedRouteTotals do app normal; N/D para vazio, legado sem perfil e dados insuficientes; modelos e traçados reutilizam computeRoteiroMarkerModels, vehicleRoutePath e footCircuitPath. Estimativa humana atualmente é em linha reta, identificada; refinamento por grafo é opcional e não implementado.
- LaboratoryPage: referência calculada separadamente do cenário operacional e seleção showReference; Worker recebe projectExecutableScenario; cards/dossiê antes de rodar; mostra referência automaticamente ao importar; trocar cenário limpa seleção e grafo; token descarta respostas de grafo anteriores. onRunCompleted salva o cenário de apresentação separadamente após persistRun, sem pôr referência no manifesto. História consulta getScenario por id/revision/importedAt para evitar associar snapshot mais novo a uma execução antiga.
- LaboratoryMap: referência usa modelos normais e circuitos separados; bruto com origem raw-manifest/configured-route e sem candidato usa pontos livres sem número; legendas incluem três tipos. Campos importados em HTML dos fluxos anteriores foram escapados com escapeHtml. Última alteração estendeu as três categorias também aos candidatos, reutilizando classificação do app normal. Interface existente de números de candidatos continua.
- ComparisonTable: cards da referência fora do ranking, com seleção/ocultação independente e N/D; tentativas/campeões permanecem separados.
- exportReport: parâmetro reference opcional, seção humana separada com estimativa e configuração preservada em bloco indentado; não fabrica score/protocolo. Type-only import do modelo puro de apresentação.
- Testes nos cinco arquivos aprovados de teste. Não importar arquivos `.test` como fixtures: isso foi evitado; fixture rica é local em referencePresentation.test.ts.

## Evidências BG-030 e limites

- TDD vermelho pelo Mentor ANTES da implementação: log `TASK-BG-030-testes-1790624565380.log`, duas falhas reais (referência/dossiê ausentes e bruto numerado).
- Teste focado de cinco arquivos passou: 69 testes, antes das últimas alterações de classificação geral, normalização de packageCount e demais pequenos ajustes. Não apresentar esse resultado como prova da árvore final.
- `npm run typecheck` passou após correção do narrowing de presentation, antes da última normalização de packageCount. Não é gate CLI final.
- Nenhuma bateria final de tipos/lint/testes/build pelo CLI da BG-030 ainda foi executada. Nenhuma revisão independente BG-030 ainda preparada. Nenhum teste de navegador ou validação humana feita nesta fatia.
- O teste antigo de via com apóstrofo foi atualizado para entidade HTML escapada, mantendo o texto visual intacto.
- Não há processos de suíte completa conhecidos em andamento ao interromper: vermelho e focados já terminaram. Não iniciar baterias duplicadas.

## Trabalho necessário na retomada

1. Revisar diff e executar os cinco testes focados/tipos/lint; corrigir apenas dentro do plano aprovado. A última extensão de cores ainda não foi verificada.
2. Ampliar regressões de interação: mostrar/ocultar/selecionar referência não deve chamar runner; START_RUN sem referenceRoute/grupos humanos e indicadores humanos independentes da fórmula; importar JSON → bruto remove indicadores; inválido preserva cenário coerente; histórico e respostas assíncronas não cruzam cenários. Teste de seleção/Worker ainda não foi adicionado.
3. Inspecionar bordas pendentes: a expansão de referência usa apenas o primeiro ID de um Set que admite vários — ajustar para selecionar corretamente uma parada por vez; histórico ainda tem caminho legado por título OU contagem, que pode associar cenário indevido; a consulta assíncrona de histórico precisa guarda contra troca de arquivo. Raio/sentido/ignorados estão preservados no snapshot, mas conferir paridade visual e configuração no dossiê. Nenhum problema desses foi declarado resolvido.
4. Auditar todos os sinks HTML do mapa com IDs/notas/rationale/vias adversariais, incluindo candidatos e grupos. Reuso de markerModels exige contagens confiáveis; packageCount da apresentação acaba de ser derivado de packages.length para evitar texto arbitrário em tooltip do utilitário normal.
5. Conferir catálogo: manter algoritmos reais de ordem bruta; importado não vira receita. O registry já contém baselines reais, não excluir esses algoritmos pelo nome. Não inventar tentativa humana apenas para aparecer na tabela.
6. Gates Mentor completos e critérios evidenciados ANTES de preparar revisão (assinatura semântica inclui evidências dos critérios; alterá-las depois invalida REV). Escopo visual/XSS exige revisão independente em sessão nova pelo processo de revisão; pode delegar especificamente essa revisão conforme instrução do processo. Não delegar implementação sem autorização.
7. Smoke no navegador, registrar comportamento real e limites no Desfecho e Validação Real da narrativa aberta. Avisar o mantenedor quando estiver pronto, com roteiro JSON antes de executar, cards/dossiê, candidatos/alternância, bruto sem números/três cores, troca de arquivo e equivalência controlada de cálculos.
8. Só depois solicitar Portão 2 BG-030 conforme rito. Não confundir autorização anterior da BG-029 com autorização de finalização/commit desta filha. Push é outro ato.

Não aplicar migração destrutiva nem reexecutar históricos. Não modificar app normal ou arquivos fora do escopo técnico sem avaliar mudança de plano. A fonte aprovada e os JSONs de tarefas complementam este handoff; o código prevalece.
