# TASK-BG-070 · Laboratorio: popup de todo endereco com a distancia pela rede ate a ancora e rotulo da linha reta

## Escopo anotado antes do plano (mantenedor, 08/10/26)

Fatia do epico TASK-BG-062. **Depende da TASK-BG-068**, que passa a guardar a distancia pela rede por endereco. O plano tecnico vem quando a fatia for puxada.

**Achado (investigado em 08/10/26):** o popup de cada endereco mostra "Acesso ate a ancora (veiculo)" com a **linha reta** ate a ancora (`computeHaversineMeters` em `browser/components/LaboratoryMap.tsx` ~947 e ~1367), e o tempo e essa reta dividida pela velocidade a pe. O rotulo nao diz que e linha reta. Caso medido (romaneio 06-07-2026.xlsx, Insercao, parada #21, endereco 1): popup 33 m / 24 s; caminhada real do trecho ancora -> endereco 1 = 42 m / 30 s (12 m pela rede + 30 m de chegada), que e o que entra na conta.

**Escopo:**
1. **Todo icone de endereco** (membro de parada agrupada e singleton) mostra a distancia **pela rede + trecho final** ate a ancora e o tempo a pe dela, com o dado da TASK-BG-068 -- inclusive os enderecos do meio do circuito, que hoje nao tem.
2. **Rotulo corrigido:** a linha reta, se continuar no popup, aparece rotulada como "linha reta"; nunca mais como "acesso" sem qualificacao.
