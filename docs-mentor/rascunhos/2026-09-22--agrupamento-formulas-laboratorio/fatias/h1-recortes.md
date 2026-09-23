# H1 — Escopo comparável e recortes de referência parcial

Tipo RF; Strict; esforço humano M / IA G. Depende de C1. CA26–27.

## Resultado e limite

Comparar receitas no universo completo ou em recorte explicitamente escolhido. Uma referência parcial válida é inspecionável e não compete com solução completa do romaneio. Não criar algoritmo de completar/travar decisões humanas nesta entrega.

## Arquivos

- [novos] `core/comparisonScope.ts` e teste: escopo e derivação pura.
- `core/scenario.ts` e teste: preservar proveniência, IDs e original imutável.
- `core/validation.ts` e teste: relação universo/cobertura e extremos.
- `browser/scenarioImport.ts` e teste: reconciliação de fonte parcial com bruto quando fornecidos explicitamente.

## Sequência

1. Definir escopo com conjunto ordenado de IDs, universo de origem, modo completo/recorte, extremos e fonte da seleção.
2. Validar subset, IDs inexistentes/duplicados, conjunto vazio e disponibilidade de coordenadas.
3. Recorte herda pontos/pacotes da fonte, porém seu grafo/perfil e extremos precisam ser explícitos. Se extremo por entrega ficar fora, pedir seleção compatível ou marcar incompatível; nunca trocá-lo por “livre” silenciosamente.
4. Produzir novo cenário identificado sem mutar o original; conservar grupo humano apenas com semântica de recorte declarada. Para primeira versão, estudar conjunto completo de membros das paradas humanas selecionadas; seleção parcial de membros requer recalcular circuito como derivação, não preservar métrica humana antiga.
5. Reexecutar algoritmos sobre recorte. Não subtrair trechos do score de rota maior, pois a vizinhança muda.
6. Associação com bruto exige identidade verificável de pacotes/pontos e diagnóstico de ambiguidade; não fundir apenas por coordenadas próximas.

## Aceites

- `comparisonScope.test.ts > deriva recorte sem mutar universo nem referência`.
- `comparisonScope.test.ts > extremo fora do recorte exige decisão explícita`.
- `comparisonScope.test.ts > cobertura parcial é válida mas não elegível ao universo completo`.
- `scenarioImport.test.ts > reconciliação ambígua não fabrica cobertura completa`.
- `scenario.test.ts > métricas do recorte são recalculadas em vez de subtraídas`.

Manual: fixture 5 pontos/2 planejados; selecionar romaneio versus recorte e conferir denominador e origem. Antes de H2, demonstrar pela função/harness de teste legível, sem alegar que o seletor UI já existe.

Risco: recorte de grupos quebrar circuito observado; proteger referência original e rotular derivações. Cache/fingerprint incorporam escopo em E1. Proporcionalidade: módulo puro pequeno atende o requisito de estudos parciais sem introduzir geração assistida. Sem dependências novas.
