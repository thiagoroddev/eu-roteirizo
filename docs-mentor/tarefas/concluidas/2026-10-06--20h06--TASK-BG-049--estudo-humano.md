# TASK-BG-049 · Regra única de endereço no app (roteiro e Original) e no laboratório

> Coordenadora do épico. O plano em ondas vive em
> `docs-mentor/rascunhos/planejamentos/2026-10-05--bg-049-importacao-unica-e-enderecos-visiveis.md`; cada fatia tem a própria
> narrativa (estudo humano) em `docs-mentor/tarefas/concluidas/`.

## Objetivo

Uma regra única de endereço (logradouro normalizado e número, no escopo do romaneio) para o roteiro do app, o
Original e o laboratório: mesmo pino (o de mais pacotes do próprio endereço), mesmo atendimento por unidade do
endereço e nenhuma ocorrência de pacote perdida, com migração dos roteiros salvos e cópia de recuperação.

## Como as fatias compuseram o épico

| Fatia | Tarefa | O que entregou |
| :-- | :-- | :-- |
| F1 | TASK-BG-052 | Núcleo puro e inativo: `normalizeAddressImport` (identidade, pino pelos pacotes do próprio endereço, conservação de ocorrências, pendências, aliases legados) e `addressDeliverySeconds` (atendimento por unidade do endereço) |
| F2a | TASK-BG-053 | `migrateAddressRoute` (pontos legados → endereços, com relatório, idempotente) e cópia de recuperação no mesmo store, sem subir `DB_VERSION` (ADR-011) |
| F2b | TASK-BG-054 | Ativação no Meu roteiro e no Sumário: `openAddressRoute` migra e grava antes de hidratar; atendimento por endereço; avisos de roteiro atualizado e de pacotes sem localização |
| F3 | TASK-BG-055 | Laboratório e referência humana sobre os mesmos endereços do app; a referência deixa de sair "Inválida" pelo mesmo prédio em duas paradas |
| F4a | TASK-BG-056 | Original: endereço canônico dentro das paradas da planilha, pino da ocorrência com aviso de divergência e escopo de pacotes |
| F4b | TASK-BG-057 | Nenhum pacote sem localização some calado: a importação de rota única deixa de descartar a linha, o aviso aparece nos três modos e o Sumário lista Ordem, Parada e motivo |

O contrato entre fatias (`normalizeAddressImport` → `migrateAddressRoute` → `openAddressRoute`) se manteve do começo
ao fim. As fatias integraram na `main` uma a uma, pelo fluxo de worktree, o que manteve os merges pequenos com outras
sessões trabalhando em paralelo.

## Desfecho e Validação Real

- **Romaneio 06-07-2026, validado pelo mantenedor em cada fatia:**
  - Meu roteiro: 56 → **48** endereços; o 547 (três grafias) e o 580 viram um endereço cada; 444 e 437 continuam
    separados;
  - laboratório: 52 → **48** endereços, os mesmos ids e pinos do app;
  - **atendimento igual nos dois lados:** 2 h 13 min (`serviceSeconds` 7980) no Sumário do app, em todas as receitas
    do laboratório e na referência humana;
  - Original: as mesmas 32 paradas da planilha; o 550 na parada 11 com o aviso "Localização difere da usada no
    roteiro e no laboratório: 95 m" e "2 pacotes nesta parada / 8 no endereço";
  - roteiro salvo antes do épico migrado com aviso ("5 paradas ajustadas · 3 endereços repetidos mantidos na 1ª
    parada"), 100% atribuído, âncora manual preservada;
  - pacotes sem localização (cópia de teste com 2 linhas): aviso no Original, no Meu roteiro e no laboratório, e lista
    com Ordem e Parada no fim do Sumário.
- **Defeitos achados no caminho e corrigidos dentro das fatias:** aborto transacional do IndexedDB (F2a); marca de
  identidade perdida no salvamento e na exportação (F2b, achado no aparelho); romaneio ainda vazio migrando um roteiro
  (F2b); descarte das linhas sem coordenada na importação de rota única (F4b).
- **Fora do épico, registrado:**
  - TASK-BG-058 (pino na rua errada pela malha OSM), **cancelada** depois da medicao: em 1685 enderecos, pino em outra
    rua de verdade em cerca de 2 a 4 (0,1% a 0,2%); abaixo de 50 m a checagem confunde predio de esquina com erro
    (`docs-mentor/rascunhos/planejamentos/2026-10-06--bg-058-pino-na-rua-errada.md`). Abreviacao e erro de digitacao no logradouro
    ficam sem tarefa, por decisao do mantenedor;
  - TASK-BG-059 (lista detalhada das linhas sem localização), adiada da F4b;
  - rascunho do multirão de UI (tipo e cor dos pacotes ainda pela classificação antiga, popups e marcadores do
    laboratório, card "Pacotes" do Info Original mostrando o último Sequence, 85, em vez da contagem, 83).
- **RA-001** (audit do CI) resolvido ao fim do épico: `source-map-js` 1.2.2.
- **Aprendizados:** testar o fluxo de entrada real, não só a tela (o descarte da F4b passava nos testes de tela); o
  cache dos gates ignora `docs-mentor/` e o `finalizar` muda docs, então os gates depois do merge rodam sem cache;
  validar cada fatia no aparelho pegou dois defeitos que a suíte não pegava.
- **Conclusão:** objetivo cumprido. Mesma regra de endereço, mesmo pino, mesmo atendimento e nenhuma ocorrência perdida
  calada nos três modos.
