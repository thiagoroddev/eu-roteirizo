# H2 — Referências humanas, recortes e vencedores por modalidade

Tipo RF; Standard; esforço humano M / IA G. Depende de G e H1. CA23–28, CA30–31.

## Resultado

Comparar receitas sem referência humana ou estudar referência completa/parcial com escopo explícito. Identificar melhor resultado individual e melhor agrupado da rodada, sem promover automaticamente uma receita ao produto.

Direção aprovada em `../09-caminhada-obrigatoria-e-adaptacao.md`: tempo total modelado é o critério principal da promoção, respeitando restrições. Exigir todas as parcelas temporais obrigatórias do perfil e evidência consistente em casos independentes, regressões e baselines. Algoritmo com camadas adicionais pode consolidar-se como receita própria versionada no catálogo e depois candidata ao app; não precisa copiar módulos compartilhados nem mudar sua capacidade de agrupamento para receber identidade própria. Guardar composição/origem, maturidade e evidências separadamente. Mudança de perfil temporal exige reavaliar candidatura; melhor da rodada não é promoção automática.

Regra revista: `../09-caminhada-obrigatoria-e-adaptacao.md`. Vencedores candidatos às duas opções automáticas exigem custo pedestre completo e objetivo compatível; fórmulas que omitem caminhada ficam no estudo experimental. Ambos os vencedores mostram distância/tempo a pé. Régua operacional usa duração completa (pesos físicos 1); avaliação experimental alterada não a sobrescreve. Comparação de receitas completas admite partições distintas sob limites comuns; comparação de sequenciadores fixa partição. Testar A=100+120 s versus B=150+20 s e rejeição de dados pedestres ausentes. Não exigir que agrupado caminhe mais nem que vença; não promover solver nativo apenas por fixture de integração.

## Arquivos

- [novo] `browser/components/ComparisonScopeControls.tsx` e teste: universo/recorte.
- `browser/LaboratoryPage.tsx` e teste: execução e anotações de estudo.
- `browser/components/ComparisonTable.tsx` e teste: coortes e vencedores.
- `core/exportReport.ts` e teste: cobertura, hipóteses e vínculo de estudo.
- `browser/components/ExperimentHistoryModal.tsx`: leitura de anotações e origem.
- `browser/labels.ts`: estados de comparação e estudo.

## Sequência

1. Bruto sem referência habilita geradores compatíveis no universo conhecido. Não exigir roteiro humano nem utilizar ordem/grupos humanos ocultos como entrada de uma receita autônoma.
2. Mostrar cobertura humana e não planejados separadamente. Referência parcial válida fica inspecionável, fora do ranking completo.
3. Escolher recorte deriva cenário com mesmo conjunto/extremos para todos os candidatos e reexecuta receitas. Não subtrair partes do custo da rota completa para fabricar comparação.
4. Vencedores usam coorte explícita: universo/recorte, extremos, fórmula/unidade da avaliação comum, pressupostos comuns, qualidade e limites comparáveis. Fórmulas de busca próprias podem diferir, mas seus scores não se misturam no ranking; seguir `../08-receitas-formulas-e-avaliacao.md`. Comparação do sequenciador exige mesma partição; comparação do sistema permite partições diferentes sob as mesmas restrições externas.
5. Não declarar vencedor comum entre configurações com raios/limites externos diferentes sem reavaliar viabilidade sob um protocolo comum. Mostrar sensibilidade por configuração separadamente.
6. Eleger melhor individual e melhor agrupado entre tentativas completas válidas; ausência de elegível mostra motivo. Individual também respeita limites aplicáveis à caminhada singleton. Referência humana é identificada e não vira nome de receita geradora.
7. Registrar observação, hipótese e resultado de teste como naturezas distintas. Vincular caso, evidência, versão de receita e avaliação; guardar pelos contratos de E1.
8. Receita inspirada no humano será tarefa própria quando houver hipótese concreta implementável. Exigir teste em cenário independente, sem IDs/decisões do exemplo, e comparação em outros casos. Não gerar código por anotações nem criar receita vazia apenas para preencher vínculo.
9. Dossiê explicita que “melhor da rodada” não é “melhor universal”. Seleção futura para produção exige corpus, critérios e validação; desenho manual/edição no app permanece fora desta entrega.

## Aceites

- `ComparisonTable.test.tsx > vencedor usa régua comum e não pesos próprios heterogêneos`.

- `ComparisonTable.test.tsx > parcial não vence completo e modalidade sem elegível não inventa vencedor`.
- `LaboratoryPage.test.tsx > todas as geradoras compatíveis executam sem referência humana`.
- `LaboratoryPage.test.tsx > recorte reexecuta candidatos sem mutar referência`.
- `LaboratoryPage.test.tsx > salva observação e hipótese com caso e receita vinculados`.
- `exportReport.test.ts > separa resultado da rodada de recomendação de promoção`.
- CA31 é obrigação de cada futura receita derivada, não promessa de algoritmo novo nesta fatia.

Manual: roteiro completo da validação geral, especialmente bruto, humano completo, parcial e sem paradas. Conferir universo desconhecido, coortes e candidatos por modalidade; salvar/reabrir estudo.

Sem dependências novas. Alternativa de ranking único foi rejeitada por comparar cobertura e restrições incompatíveis. Proporcionalidade: controles e anotações tornam o laboratório útil ao estudo pedido sem plataforma de aprendizado automático. Reversão preserva anotações/pacotes e desabilita apenas edição/seleção novas.
