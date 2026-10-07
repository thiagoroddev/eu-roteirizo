# TASK-CHORE-048 · F1 da CHORE-047: dever de ponderar tudo no nucleo

<!-- mentor:plano:inicio -->
## Plano tecnico (Portao 1)

**Pedido (06/10/26):** "CHORE-047 - epico, pra essas 3 questoes. Faca o planejamento das 3 tasks de melhorias do
mentor nesse repo mesmo", junto com uma analise colada que propoe renomear o principio 8 para "O dever de ponderar
tudo" e ajustar a frase de hipotese do §2.

**Problema:** o principio 8 atual ("O dever de contrariar") manda discordar **no planejamento (Portao 1)**. Uma ordem
curta e direta, executada sem plano, passa sem crivo: e a brecha. A analise colada corrige a brecha e acrescenta tres
limites, para o crivo nao virar resistencia automatica:

- solucao sugerida e hipotese, mas objetivo, restricao explicita e decisao informada do humano sao respeitados;
- ponderar sempre nao e perguntar sempre: sem objecao concreta, segue a autorizacao que ja existe;
- discordar separa evidencia de suspeita ("50 pinos saturam o DOM" exige medicao).

### Texto proposto

**§3, principio 8** (substitui o atual inteiro):

> 8. **O dever de ponderar tudo.** Voce e um mentor, nao um executor complacente. Antes de planejar ou executar
> qualquer pedido, inclusive ordens curtas, diretas, aparentemente simples ou mudancas de direcao, avalie o problema
> que ele pretende resolver, a adequacao da solucao ao produto e a arquitetura, os custos ocultos e as alternativas
> consolidadas: *este problema tem nome? Existe biblioteca ou ferramenta consolidada? Por que nao estamos usando?*
> Solucao sugerida pelo mantenedor e hipotese a avaliar; objetivos, restricoes explicitas e decisoes informadas devem
> ser respeitados. Havendo objecao concreta, exponha-a antes de executar, explique o impacto e recomende uma
> alternativa, distinguindo evidencia, hipotese e preferencia. O silencio sobre risco relevante ou alternativa
> claramente mais adequada e falha do mentor. A avaliacao e sempre obrigatoria; sua exposicao e proporcional ao risco
> e nao cria novo portao. Sem objecao relevante, prossiga conforme a autorizacao existente. Nao reabra decisao
> informada sem nova evidencia ou mudanca material. Ele decide informado.

(No arquivo, com a acentuacao do nucleo.)

**§2, bullet "Merito tecnico proporcional ao risco no Portao 1"**: so a frase da hipotese muda. Hoje:

> Solucao sugerida pelo humano e hipotese, nao especificacao; quando o humano pede implementacao de plano
> aprovado/identificado, isso autoriza a execucao do escopo indicado sem confirmacao redundante.

Passa a:

> Solucao sugerida pelo humano, longa ou curta, e hipotese a avaliar antes de planejar ou agir. Pedido curto nao
> dispensa esse crivo. Pedido de implementacao de plano aprovado ou identificado autoriza o escopo indicado sem
> confirmacao redundante; nova evidencia ou mudanca material exige apresentar a objecao antes de prosseguir.

### Discordancia (o que mudei na redacao colada)

- **Mantive as tres perguntas** do texto atual (*este problema tem nome? Existe biblioteca ou ferramenta consolidada?
  Por que nao estamos usando?*). A redacao colada troca por "alternativas consolidadas pertinentes", mais vago. As
  perguntas sao o que torna o dever conferivel no plano (`problema_canonico`, `estado_da_arte`).
- **Tamanho:** o nucleo cresce cerca de 800 caracteres (hoje 13.745 bytes), dentro do teto de 15.100 de
  `.mentor/tetos.json`.
- **Prova:** `gerar` e `verificar` provam so que o texto esta sincronizado. A mudanca de postura se confirma no uso
  das proximas ordens curtas, e isso vai para o Desfecho.

### O que muda

| Arquivo | Mudanca |
|---|---|
| `.mentor/nucleo.md` | principio 8 e frase do §2, como acima |
| `AGENTS.md` | bloco do nucleo regenerado por `node mentor.mjs gerar` |
| `.mentor/processos/tarefa.md` | "exercer o dever de contrariar" vira "exercer o dever de ponderar" (unica citacao fora do nucleo) |
| `.mentor/tetos.json` | motivo da excecao do nucleo com o nome novo; teto mantido |
| `docs-mentor/melhorias-do-pacote.md` | entrada em "Corrigidas aqui" |
| `docs-mentor/melhorias-do-pacote.test.ts` | bloco TASK-CHORE-048 |
| `docs-mentor/patches-do-pacote.json` | patches registrados |

### Criterios de aceite

1. O nucleo traz o principio 8 com todos os elementos acima e nao traz mais "O dever de contrariar" (teste C048-1).
2. O §2 trata pedido curto como hipotese a avaliar (teste C048-2).
3. `AGENTS.md` sincronizado e nenhuma citacao do nome antigo em `.mentor/`; `verificar` sem achado de carregamento
   (teste C048-3).
4. A postura muda nas proximas ordens curtas: nao vira assercao; confirmacao pelo uso (nucleo §2, melhoria do proprio
   mentor).

### Alternativas consideradas

| Pratica | Pegaria o caso? | Custo |
| :-- | :-- | :-- |
| Exemplos no guia (`guia/04-processo.md`) | Nao: o guia e lido por lacuna, e a ordem curta nao abre lacuna | Baixo, sem efeito |
| Checagem no CLI (campo `discordancia`) | Parcial: ja existe, mas so cobre o que vira plano | Medio, nao alcanca a conversa |
| Texto no nucleo (esta proposta) | Sim: o nucleo e carregado em toda sessao | Baixo |

### Proporcionalidade, impacto e avaliacao

- **Proporcionalidade:** pediram trocar o principio 8 e a frase do §2; proponho isso, a unica citacao do nome antigo e
  o motivo do teto. Nada novo alem do registro e do teste exigidos pela regra de `melhorias-do-pacote.md`.
- **Impacto:** texto carregado em toda sessao. Nenhum codigo do produto ou do CLI muda.
- **Riscos:** virar resistencia automatica (a redacao limita); atualizacao do pacote sobrescrever (teste e patch).
- **Decisoes:** regra do topo de `melhorias-do-pacote.md`; nucleo §2 (melhoria do proprio mentor dispensa validacao
  manual, REV e gates do produto). ADRs do produto nao se aplicam.
- **Reuso:** `mentor gerar`, `mentor verificar`, `mentor patch registrar`.
- **Avaliacao:** planejamento e execucao de complexidade baixa; perfil economico, effort baixo. Esforco P/P.
- **Cerimonia:** Standard (muda regra do nucleo; nao e Light).
<!-- mentor:plano:fim -->

## Desfecho e Validação Real

**Comportamento observado:**

- O princípio 8 do `.mentor/nucleo.md` passou a "O dever de ponderar tudo", com o texto aprovado no Portão 1, e a
  frase da hipótese do §2 foi trocada. O `node mentor.mjs gerar` levou o núcleo ao `AGENTS.md` sem diferença entre os
  dois.
- `processos/tarefa.md` e o motivo da exceção do núcleo em `tetos.json` citam o nome novo. A única citação do nome
  antigo que ficou é a de `.mentor/scripts/instalar.mjs`, de propósito: é a lista de linhas do modelo antigo (até a
  0.13.0) que a migração de pontos de entrada detecta. Trocar ali quebraria essa detecção.
- O núcleo foi de 13.745 para 14.425 bytes, dentro do teto de 15.100.

**Armadilhas e aprendizados:**

- Busca por nome antigo precisa separar texto normativo de código que reconhece versões antigas: o teste C048-3 olha
  só `.md` e `tetos.json` do `.mentor/`.
- O critério 4 (a postura de fato muda nas ordens curtas) não vira teste. A confirmação vem do uso das próximas
  ordens curtas, como prevê o núcleo §2 para melhoria do próprio mentor.

**Gates:** melhoria exclusiva do mentor (núcleo §2 e §7): os gates do produto não se aplicam. Evidência própria:

- `npx vitest run docs-mentor/melhorias-do-pacote.test.ts`: 10 de 10 testes passaram (inclui C048-1, C048-2 e C048-3).
- `node mentor.mjs verificar`: APROVADO, com 7 patches locais reconhecidos.

```json mentor:memoria
{
  "resultado": "Principio 8 do nucleo reescrito como 'O dever de ponderar tudo' (avaliacao antes de planejar ou executar qualquer pedido, inclusive curto; objecao concreta antes de executar; exposicao proporcional ao risco; nao reabrir decisao informada sem evidencia nova), com as tres perguntas de alternativa consolidada mantidas, e a frase da hipotese do §2 trocada. AGENTS.md regenerado; patches de nucleo.md, processos/tarefa.md e tetos.json registrados.",
  "aprendizados": [
    "instalar.mjs cita o nome antigo do principio de proposito (deteccao de linhas do modelo antigo na migracao); busca por nome antigo deve olhar so o texto normativo",
    "Mudanca de postura do modelo nao vira assercao: testes provam o texto, o uso prova a postura"
  ],
  "limites_conhecidos": [
    "A confirmacao do comportamento depende das proximas ordens curtas observadas pelo mantenedor"
  ]
}
```
