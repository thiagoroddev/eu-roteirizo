# E1 — Manifesto, pacote e persistência versionados

Tipo RF; Strict; esforço humano M / IA G. Depende de H1, D1 e F0. CA13, CA19, CA24–26, CA29–30.

## Resultado

Salvar e reabrir cenário, referência completa/parcial, configurações e resultados sem perda de significado. Snapshot executado é imutável e distinto do rascunho de configuração.

Aplicar `../09-caminhada-obrigatoria-e-adaptacao.md` antes de definir a versão persistida: salvar composição nativa/adaptada, modo solicitado/efetivo, membros/âncoras/circuitos, parâmetros físicos, distância na rede/acesso/total e tempo a pé, qualidade e elegibilidade operacional. Separar duração completa de score experimental. Testar round-trip nas duas modalidades; dados legados ausentes não viram zero nem capacidade certificada. Assinaturas incluem alterações de membros, âncora e perfil.

## Arquivos

- `core/manifest.ts` e teste: versão, assinaturas e snapshot.
- `browser/importExport.ts` e teste: validação na fronteira e round-trip.
- `browser/storage.ts` e teste: leitura legada/escrita nova.
- `browser/scenarioImport.ts` e teste: delegar pacote ao validador correto.

## Sequência

Aplicar `../08-receitas-formulas-e-avaliacao.md`: snapshot de fórmula/termos/pesos/ativação por receita, isolado da fórmula e perfil comuns de comparação. Persistir métricas e custo de busca separadamente da avaliação comparativa vinculada à solução. Em v1, fórmula global é evidência de avaliação, não prova de que a receita a usou na busca. Não fabricar objetivo próprio histórico na leitura legada.

1. Usar LabRunManifest/LabRunAttempt, efetivamente usados pelo runner, como contrato persistido; reconciliar tipos legados sem criar terceiro modelo concorrente.
2. Introduzir pacote v2 com versões de cenário/solução/fórmula/perfis, configurações completas das receitas e resultados. Serializar apenas dados.
3. Assinaturas incluem universo/recorte, extremos, grupos/âncoras, rede/perfil, pressupostos, fórmula, versão da receita, orçamento/seed quando aplicável. Não derivar identidade somente de coordenadas arredondadas.
4. Valores indisponíveis viram null acompanhado de motivo. Validar número finito, identidade, cobertura e estrutura além do checksum. Versão desconhecida falha explicitamente, sem interpretação permissiva.
5. Ler v1 preservando dados e marcando lacunas/versão; conversão não inventa caminhada, validade ou perfil. Reavaliação cria outro registro vinculado, não sobrescreve evidência original.
6. Persistir referência humana separada, inclusive vazia/parcial e universo desconhecido, parâmetros originais e recorte derivado.
7. Prever metadados de estudo: observação/hipótese, fonte, caso e versão de receita vinculada. E1 transporta; H2 cria fluxo de edição.
8. Tratar quota/erro de gravação com resultado em memória e mensagem verificável. Não reportar salvo após falha. Alterar schema IndexedDB somente se necessário; jamais banco do produto.
9. Persistir enabled e peso de cada termo, descritores/versões dos modelos efetivamente usados e valores adicionais validados pelo catálogo. Salvar/reabrir não elimina termos desativados nem os reativa. Métrica/modelo desconhecido recebe diagnóstico de incompatibilidade, sem descarte silencioso ou execução de funções importadas.

## Aceites

- `importExport.test.ts > round-trip preserva objetivos distintos e avaliação comum sem alias entre receitas`.
- `storage.test.ts > v1 conserva fórmula como avaliação legada sem alegar otimização por ela`.

- `importExport.test.ts > v2 preserva grupos parâmetros e métricas indisponíveis`.
- `importExport.test.ts > rejeita pacote adulterado estruturalmente mesmo com checksum recalculado`.
- `storage.test.ts > lê v1 sem inventar evidência e mantém resultado após falha de gravação`.
- `manifest.test.ts > mudanças semânticas invalidam assinatura e ordem de chaves não a altera`.
- `scenarioImport.test.ts > pacote não contorna validação extraindo apenas scenario`.
- `importExport.test.ts > round-trip conserva ativação peso e métrica registrada adicional`.

Manual: salvar/reabrir conjunto individual, agrupado e referência parcial; importar pacote antigo; simular quota; conferir valores fora de presets.

Risco principal é perda silenciosa de dados históricos. Não fazer migração destrutiva automática; manter leitura original e escrita versionada. Sem dependências novas. Proporcionalidade: formato explícito é necessário para reproduzir experimentos; não é migração do sistema público.
