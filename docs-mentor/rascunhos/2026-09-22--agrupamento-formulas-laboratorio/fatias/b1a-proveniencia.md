# B1a — Proveniência dos caminhos e das estimativas

Tipo BG; Standard; esforço humano P / IA G. Dependências: nenhuma. CA11 e base de CA19. Achado: fallback finito retorna conexão verdadeira e se perde na matriz.

## Resultado e fronteira

O custo informa se veio de caminho na rede, estimativa ou ausência de caminho. A avaliação posterior consegue separar perfis estritos/aproximados. Não desativar toda experimentação sintética nem certificar uma rede pedestre derivada.

## Arquivos

- `providers/localRoadProvider.ts`: evidência explícita em RoadRouteSegment; distinguir caminho encontrado e estimado.
- `providers/syntheticRoadProvider.ts`: marcar fonte sintética/estimada, inclusive distâncias finitas.
- `providers/matrix.ts`: conservar evidência em MatrixEntry e cache.
- `core/types.ts`: tipo compartilhado de qualidade de caminho, reutilizado pelos provedores.
- Testes existentes `providers/localRoadProvider.test.ts`, `syntheticRoadProvider.test.ts` e `matrix.test.ts`.

## Sequência e decisões

1. Escrever regressão de par desconectado com fallback ativo: metros finitos não podem provar percurso pela rede.
2. Adicionar proveniência com razão/perfil e adaptar os construtores locais. Conservar interface antiga de leitura no período de transição; usar campo explícito para elegibilidade, não inferir por nome de rua.
3. Fazer caminho inexistente continuar inexistente com estimativa desativada. Não usar zero como recuperação.
4. Definir caso coincidente: deslocamento nulo pode ser comprovado geometricamente sem provar a qualidade das demais pernas.
5. Propagar pelos pares dirigidos e cache. Cache deve ser local à identidade do provedor/perfil ou carregar essa identidade; mapa compartilhado por coordenadas sozinho não pode misturar perfis.
6. Caracterizar custos antigos quando a política não muda. Esta fatia altera a interpretação/evidência, não os fatores numéricos de fallback.

## Aceites

- `localRoadProvider.test.ts > identifica fallback estimado sem declarar caminho viário`: mesmo par sob políticas com/sem fallback.
- `syntheticRoadProvider.test.ts > mantém origem sintética em resultado finito`.
- `matrix.test.ts > conserva qualidade e direção de cada par`: A→B e B→A com conectividade diferente.
- `matrix.test.ts > não reutiliza custo de perfil incompatível`: mesmas coordenadas, velocidades/políticas diferentes.
- Controle de coordenadas coincidentes: distância zero sem perder a qualidade agregada da solução.

Validação humana: apresentar fixture com caminho real, estimativa e ausente, mostrando dados e interpretações lado a lado. Não anunciar restrição de ranking pronta antes de B1b. Gates comuns.

Alternativa considerada: nomear rua “estimada” e inferir texto; rejeitada por fragilidade de tradução. Evidência tipada é alteração pequena e verificável. Risco: consumidores antigos ainda olharem só isConnected; B1b deve fechar essa integração. Reversão aditiva preserva leitura de resultados antigos. Sem dependências novas.
