# E2a — Execução integrada no runner, Worker e CLI

Tipo RF; Strict; esforço humano M / IA G. Depende de E1 e D2b. CA14, CA18–19, CA23, CA29.

## Resultado

Executar configurações completas no mesmo pipeline em navegador e Node. Selecionar apenas ID da receita não basta para reproduzir variante personalizada.

Revisão `../09-caminhada-obrigatoria-e-adaptacao.md`: validar composição e disponibilidade por C3 em todos os executores. Individual prepara singletons com caminhada; adaptada usa D1/C3; nativa gera solução no mesmo contrato sem receber agrupamento duplicado. Todas passam por avaliação física C2 e validação independente. O fluxo partição → busca abaixo descreve a adaptada, não uma imposição à nativa. Testar equivalência de métricas nativa/adaptada para solução idêntica, CLI sem bypass e ausência pedestre sem score zero. Teste nativo usa executor de teste, não promete solver nativo novo.

## Arquivos

- `core/runner.ts` e teste: composição, avaliação e manifesto.
- `browser/workerProtocol.ts` e teste: transporte validado e progresso por fase.
- `browser/lab.worker.ts` e [novo] teste: montagem dos provedores e despacho.
- `browser/hooks/useLabRunner.ts` e teste: snapshot e isolamento de rodadas.
- `node/run.ts` e teste: entrada explícita de configuração/grafo.
- `node/snapshotAdapter.ts` e [novo] teste: paridade dos provedores.

## Sequência

1. Runner recebe universo/recorte, receitas serializáveis com objetivos próprios, pressupostos e régua/perfil comuns de avaliação. Monta partição → matriz de âncoras → busca pelo objetivo local → avaliação independente da solução sob perfil comum → validação → manifesto. Contrato em `../08-receitas-formulas-e-avaliacao.md`; não usar uma fórmula global para sobrescrever todas as receitas.
2. Validar capacidades antes da busca. Receita histórica individual pode ser selecionada nessa modalidade; seleção incompatível gera motivo explícito, não resultado vazio nem fallback oculto.
3. Compartilhar preparação somente entre configurações semanticamente idênticas. Guardar tempo/custo da preparação e vínculo de reutilização sem zerar custo experimental.
4. Worker resolve código executável por registry/version e combina com configuração recebida. Teste deve enviar receita personalizada pelo protocolo real de despacho, não chamar apenas o executor já configurado.
5. Mensagens carregam runId/revisão; eventos atrasados não substituem rodada nova. Snapshot inclui todos os parâmetros efetivos antes do início.
6. CLI atual usa SyntheticRoadProvider e não interpreta argumentos no entrypoint. Implementar entrada explícita de cenário/pacote, receitas e snapshot de grafo usando adaptador existente. Provedor sintético é modo declarado; arquivo de grafo solicitado e ausente/inválido é erro, nunca troca silenciosa por sintético.
7. Mesmos inputs/versões/seed/orçamento por operações devem produzir partição, ordem, validade e métricas iguais entre Worker e Node. Excluir relógio/tempo de CPU dessa igualdade. Orçamento por tempo não promete trajetória idêntica.
8. Emitir fases preparação, agrupamento, matriz, busca e avaliação. E2b completa interrupção/responsividade; não declarar cancelamento resolvido pelo protocolo sozinho.
9. Preparar mensagem de prévia que reutilize o mesmo estágio de agrupamento e devolva contagens/qualidade com runId/revisão, sem iniciar otimização. F consome esse contrato e descarta prévias obsoletas; não implementar segundo agrupador no navegador.
10. Resolver modelo produtor por ID/versão do registro no Worker e Node; transportar ativação/pesos e valores adicionais sem listas fixas de termos. Fixture de métrica adicional registrada deve percorrer ambos os ambientes. Dados/parâmetros entram por JSON; código do calculador nunca vem do arquivo importado.

## Aceites

- `runner.test.ts > lote preserva objetivos distintos e compara por uma única régua`.
- `workerProtocol.test.ts > transporta fórmula por receita e avaliação comum separadas`.
- `runner.test.ts > mudar avaliação comum reavalia solução sem iniciar busca ou alterar receitas`.
- `runner.test.ts > recalcula métricas sob perfil comum e não substitui indisponibilidade por score próprio`.

- `workerProtocol.test.ts > transporta configuração personalizada completa`.
- `lab.worker.test.ts > despacho usa parâmetros recebidos em vez do preset do registry`.
- `run.test.ts > Worker e CLI reproduzem mesmo caso sobre o mesmo snapshot`.
- `run.test.ts > grafo solicitado ausente não ativa provedor sintético`.
- `runner.test.ts > catálogo gerador compatível resolve bruto sem referência humana`.

Manual: executar o mesmo pequeno pacote no navegador e CLI, inclusive limites fora dos presets; reconciliar snapshot/resultados. Testar receita incompatível e grafo inválido.

Sem dependências novas; parsing pode usar recursos já disponíveis. Proporcionalidade: paridade evita conclusões diferentes por ambiente. Risco de tamanho: esta fatia já prevê 12 arquivos; qualquer novo consumidor exige subdivisão antes da execução. Reversão conserva runner legado selecionável por versão, sem interpretar v2 como v1.
