# B1b — Validade, cobertura e elegibilidade das tentativas

Tipo BG; Strict; esforço humano M / IA G. Depende de B1a. CA03, CA10–11, CA18 e base de CA27–28.

## Resultado e fronteira

Resultado parcial ou inválido não recebe vitória por custar menos. Estado de execução é separado de validade, cobertura e qualidade. Referência humana parcial permanecerá estudável em C1/H1; esta fatia não a trata como erro de arquivo.

## Arquivos

- `core/types.ts` e `core/manifest.ts`: resultado de validade, diagnóstico e elegibilidade compatíveis com legado.
- `core/validation.ts`: conferir cobertura e finitude contra o universo, sem confiar nas contagens do algoritmo.
- `core/runner.ts`: incorporar integrity e falhas de fórmula/capacidade ao resultado.
- [novo] `core/eligibility.ts`: função comum usada por ranking/tabela/relatório, sem React.
- Testes `core/validation.test.ts`, `runner.test.ts`, `manifest.test.ts` e [novo] `eligibility.test.ts`.

## Sequência

1. Fixture onde uma rota atende 1 de 5 pontos e custa menos que a completa: registrar vermelho na elegibilidade.
2. Registrar execução, validade e cobertura separadamente; tipos legados não devem ser silenciosamente considerados aprovados.
3. Detectar ID desconhecido, duplicado, ponto/pacote omitido, perna inacessível e número não finito. Não usar filtro de IDs desconhecidos para apagar evidência do erro.
4. Calcular score somente quando métricas ativas estiverem disponíveis/compatíveis. Tentativa invalidada pode manter diagnósticos/métricas parciais, mas não score elegível.
5. Conferir capacidades de extremos, objetivo e modalidade antes de executar. Não permitir “suporte a fórmula” apenas porque existe avaliação posterior.
6. Resultado sob orçamento pode ser elegível se guardar solução completa válida; sinalizar interrupção e ausência de prova de ótimo. Nenhuma candidata completa: sem vencedor.
7. E1 definirá envelope definitivo. Até lá, extensão aditiva no manifesto; não promover registros antigos sem validação.
8. Nesta etapa, checar disponibilidade/finitude das métricas atuais e capacidades conhecidas. Validação dimensional e catálogo evoluído pertencem a F0; não antecipar sua implementação nem criar dependência circular.

## Aceites

- `runner.test.ts > rota incompleta nunca vence por score menor`.
- `validation.test.ts > rejeita pontos duplicados desconhecidos e pacotes perdidos`.
- `eligibility.test.ts > orçamento esgotado admite somente solução completa validada`.
- `eligibility.test.ts > estimativa não disputa perfil estrito`.
- `runner.test.ts > registra incompatibilidade de capacidade sem executar algoritmo`.

Asserções verificam resultado e elegibilidade, não só presença de campos. CA03 agrupado será completado em C1/C2.

Manual: demonstrar tabela de estados de fixtures (completa, parcial, desconectada, orçamento), explicando por que cada uma participa ou não. B2 torna isso consistente na interface. Reversão mantém campo opcional legado sem fingir validade. Risco de erro na política comum: testes independentes e UI consumindo a mesma regra. Proporcionalidade: função única evita três rankings contraditórios. Sem dependências novas.
