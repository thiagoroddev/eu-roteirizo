As instrucoes deste projeto, com o nucleo do mentor-agent, estao em `AGENTS.md`, que o Antigravity carrega junto com este arquivo.

# Instrucoes do agente

Este projeto usa o **mentor-agent**. As leis vivem em `.mentor/nucleo.md`.

**Antes de qualquer outra coisa, leia `.mentor/nucleo.md`.** Ele e curto, e a autoridade sobre
este repositorio, e traz a tabela que diz o que mais carregar em cada situacao. Nada aqui repete
o que esta la: uma copia envelheceria em silencio.

Tres coisas valem antes mesmo dessa leitura, porque as duas primeiras sao irreversiveis:

1. Nao commite, nao faca push e nao crie ramo sem autorizacao explicita da pessoa.
2. Nao apague nem reescreva historico, arquivo de configuracao ou dado de ninguem sem perguntar.
3. Data, hora, ID e contagem **nunca se digitam**: saem de `node mentor.mjs`.

Sem argumento, `node mentor.mjs` lista os comandos.

Problema no proprio mentor-agent: corrija no `.mentor/` deste projeto e registre em `docs-mentor/melhorias-do-pacote.md`, seguindo a regra do topo desse arquivo.

---

*Criado por `mentor instalar`. Se voce editar, ele nao sobrescreve: reinstalar preserva este arquivo.*
