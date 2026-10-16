---
name: observabilidade-logs
description: Projete logs, métricas, traces e diagnósticos que respondam perguntas operacionais; use ao instrumentar, monitorar ou investigar comportamento de software.
---

# Habilidade · Observabilidade e logs

Use esta habilidade quando uma tarefa precisar explicar o comportamento de um sistema em execução, medir um objetivo operacional, detectar falhas ou investigar uma ocorrência. Consulte primeiro os sinais, provedores, padrões e limites já definidos pelo projeto.

## 1. Comece pela pergunta operacional

- Declare o que alguém precisa descobrir ou decidir: disponibilidade, latência, falhas, saturação, progresso de uma operação ou resultado de um fluxo.
- Escolha o menor conjunto de sinais capaz de responder à pergunta. Não adicione telemetria por costume nem transforme todo evento em alerta.
- Reutilize a instrumentação e o backend existentes. Não imponha OpenTelemetry, fornecedor, agente, collector ou SDK; avalie arquitetura, custo, operação e manutenção antes de propor uma dependência nova.

## 2. Escolha sinais com função clara

| Sinal | Use para | Cuidados principais |
|---|---|---|
| Logs | Eventos discretos, erros e contexto de uma operação | Estrutura consistente, nível apropriado, sem segredos ou dados pessoais desnecessários |
| Métricas | Tendências, taxas, duração e comparação com limites | Unidades e nomes claros; rótulos de cardinalidade limitada e sem identificadores individuais |
| Traces | Percurso e duração de uma operação em componentes relacionados | Propagação de contexto, amostragem e remoção de atributos sensíveis |

Correlacione sinais com identificadores técnicos não secretos e de escopo limitado. Não use email, token, conteúdo livre ou ID pessoal como rótulo de métrica.

## 3. Preserve privacidade e controle de acesso

- Minimize campos no ponto de emissão e redija dados antes que cheguem ao coletor, arquivo, console ou serviço externo. Filtrar depois não remove cópias já produzidas.
- Nunca registre senha, token, chave, credencial, dado pessoal completo ou conteúdo confidencial sem necessidade, autorização e proteção explícitas.
- Defina acesso, retenção e descarte de acordo com a finalidade e as regras do projeto. Logs e traces também são dados armazenados e podem revelar comportamento ou relações entre pessoas.
- Trate mensagens, atributos e valores vindos de usuário ou serviço externo como não confiáveis; normalize caracteres de controle para impedir falsificação de registros.

## 4. Faça sinais acionáveis e sustentáveis

- Use eventos estruturados com nomes e campos estáveis. Inclua contexto útil para a investigação sem repetir payloads inteiros.
- Limite cardinalidade e volume; considere amostragem para traces e eventos de alta frequência. Meça o custo de ingestão e retenção antes de ampliar a instrumentação.
- Um alerta deve indicar impacto, condição observável e ação esperada. Prefira objetivos de serviço (SLI/SLO) quando o projeto precisar definir confiabilidade; não invente metas sem acordo sobre necessidade e impacto.
- Separe observar de bloquear. A telemetria pode detectar um padrão sem interromper uma ação legítima; bloqueio requer regra e risco explícitos.

## 5. Verifique o comportamento real

- Teste, quando aplicável, que o evento esperado é emitido, que campos sensíveis são omitidos ou redigidos e que falhas de telemetria não derrubam o fluxo principal sem requisito explícito.
- Confira a integração e a configuração existentes, incluindo amostragem, nível, destino, acesso e retenção. Não afirme que um painel, alerta ou trace funciona sem evidência observável.
- Registre limitações, custo e o que ainda não pode ser diagnosticado. Ausência de logs não prova ausência de falha.

## Referências de orientação

- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html): eventos, proteção e conteúdo de logs de aplicação.
- [OpenTelemetry Signals](https://opentelemetry.io/docs/concepts/signals/): conceitos de logs, métricas e traces; a referência não exige adotar o projeto OpenTelemetry.

Confirme a versão e a orientação vigentes quando a implementação depender de detalhes específicos da ferramenta escolhida.
