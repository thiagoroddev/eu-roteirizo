# TASK-BG-087 · Laboratório: a comparação padrão deve refletir o tempo total do operador; hoje a fórmula Tempo Balanceado pesa a caminhada 1,5 e usa 1,39 m/s do JSON do app, e o operador declarou 1,0 m/s e peso 1; decidir o padrão do ranking e da velocidade a pé

<!-- mentor:plano:inicio -->

## Plano (16/10/26, aprovado pelo mantenedor: "aprovado")

Decisões do mantenedor (16/10/26): velocidade "App e lab"; fórmula padrão "Tempo Modelado".

**Hoje:**
- O app usa 5 km/h (≈ 1,39 m/s) como velocidade a pé padrão e não tem tela para mudá-la, então todo romaneio sai com esse valor gravado.
- Na importação, o laboratório copia essa velocidade e salva no navegador, por cima do 1,0 m/s da bancada.
- A tela abre com "Distância Veicular Pura", e o CLI usa "Tempo Operacional Modelado".
- As comparações dos testes A a E rodaram com "Tempo Balanceado", que pesa a caminhada ×1,5, e com 1,39 m/s.

**O que muda (com as suas duas decisões):**
1. **`src/types/routing.ts`:** o padrão do app passa de 5 para 3,6 km/h (1 m/s). Rotas novas nascem assim, e rotas já salvas mantêm o valor gravado.
2. **`routing-lab/core/referenceEvaluation.ts`:** a velocidade a pé deixa de vir do JSON do app. Ela passa para a lista de parâmetros do app não aplicados, porque o valor no JSON é só o padrão. A tela de origem dos parâmetros mostra "laboratório" para ela. Velocidade do veículo e tempos de entrega continuam vindo do app.
3. **`routing-lab/browser/storage.ts`:** se o valor salvo no navegador for exatamente 5/3,6 (1,3888…), que só chega lá pela importação do app, ele volta para 1,0. Um valor escolhido no modal, como 1,39 com duas casas, é mantido.
4. **`routing-lab/browser/LaboratoryPage.tsx`:** a tela abre e reinicia com "Tempo Operacional Modelado" (veículo + caminhada + serviço + parada, todos com peso 1), como o CLI. "Tempo Balanceado" continua disponível, sem mudança.
5. **Testes:**
   - `referenceEvaluation.test.ts`: mapeamento sem a velocidade a pé, com os outros parâmetros ainda aplicados;
   - `storage.test.ts`: o valor vazado volta a 1,0 e o do modal é mantido;
   - `LaboratoryPage.test.tsx`: fórmula padrão;
   - os testes do app que fixarem 5 km/h.

**Critérios de aceite:** um teste para cada ponto acima, e os gates de tipos, lint, testes e build verdes (`task gates`).

**Impacto e riscos:**
- No app, a estimativa de caminhada de rotas novas fica mais longa.
- Rodadas antigas do laboratório, com 1,39 m/s e "Tempo Balanceado", deixam de ser comparáveis com as novas. Registro 16/10/26 como data de corte.
- Receitas, agrupamento, motores e o próprio preset "Tempo Balanceado" não mudam.

**Alternativa que fica de fora:** criar no app um campo para editar a velocidade a pé. Pode virar tarefa se a velocidade variar entre operadores.

**Proporcionalidade:** uma constante, uma linha do mapeamento, a correção do valor vazado e a fórmula inicial da tela, mais os testes. Não há artefato novo.

**Avaliação:** esforço P/P, complexidade baixa. A dimensão dominante é o acoplamento: o padrão é lido no app, na bancada e nos testes. Perfil geral, effort médio.

**Validação:** é protótipo pessoal, então a validação manual é sugerida e não bloqueia o fechamento. No laboratório: importar o teste A e conferir 1,0 m/s no modal e a fórmula de tempo. No app: criar uma rota nova e ver a caminhada a 3,6 km/h.

<!-- mentor:plano:fim -->

## Acréscimo na validação manual (16/10/26, pedido do mantenedor)

Na validação, o mantenedor viu a tela com "Tempo Operacional Modelado", mas o modal "Ajustar pesos da avaliação" abria com "Tempo Balanceado" destacado: "o botão verde no config deve ser sempre o ativo". Causa: o `FormulaEditorModal` fica montado mesmo fechado e guardava em estado a primeira fórmula que recebeu (`useState(formula)`); a sessão restaurada era Tempo Balanceado, e a troca posterior da fórmula ativa não chegava ao modal. Defeito anterior a esta tarefa, exposto pela troca da fórmula padrão.

- `FormulaEditorModal.tsx`: ao abrir, o modal parte da fórmula ativa (estado ajustado na renderização quando `isOpen` muda, padrão da documentação do React; o lint do projeto barra `setState` em efeito). Botões de modelo ganham `aria-pressed`, para o estado ativo não depender só da cor.
- `FormulaEditorModal.test.tsx`: modelo marcado ao abrir depois de a fórmula mudar com o modal fechado; trocar e fechar sem salvar volta à ativa. Falhou antes da correção.

## Decisoes tomadas
- **Velocidade a pé saiu do mapeamento app→bancada** e passou para os parâmetros do app não aplicados, junto do `autoRadiusMeters`: o app não tem campo para editá-la, então o valor do JSON é sempre o padrão do app. A velocidade do veículo e os tempos de entrega continuam vindo do app (BG-032).
- **Valor vazado no navegador:** só o 5/3,6 exato (1,3888…) volta ao padrão. Ele só pode ter vindo da importação; o modal grava com duas casas, então 1,39 escolhido pelo operador é mantido.
- **Oráculo do `referenceEvaluation.test.ts`:** compara o tempo do laboratório com a estimativa do próprio app; o perfil do teste passou a 3,6 km/h e a caminhada sintética a 1,0 m/s, para os dois lados usarem o mesmo ritmo.
- **Data de corte:** rodadas do laboratório anteriores a 16/10/26 (1,39 m/s, Tempo Balanceado) não se comparam com as novas.

## O que nao foi feito, e por que
- Campo no app para editar a velocidade a pé: fora do pedido; vira tarefa se o ritmo variar entre operadores.
- Rotas já salvas no app seguem com 5 km/h nas estimativas do app (decisão do mantenedor: só o padrão de rotas novas muda).
- O preset Tempo Balanceado (caminhada ×1,5) não mudou.

## Testes de descoberta
- Premissas salvas no navegador guardavam o 1,3888… da importação e continuariam vencendo o novo padrão: viraram o teste de `storage.test.ts`.

## Aprendizados
- O tempo do app e o do laboratório só batem com o mesmo ritmo a pé; o laboratório usa o da bancada, e o app o da rota.
- A tela e o CLI do laboratório agora usam a mesma fórmula padrão (Tempo Operacional Modelado).

## Roteiro Sugerido de Validacao Manual (Usuario)
**Pronto para testar (sugestão, sem bloqueio):**
1. Laboratório: abra a bancada e confira a fórmula "Tempo Operacional Modelado" no painel de execução.
2. Importe `__utilidades-back-office__/romaneios/testes/A/teste-A.json` e abra o modal de premissas: a caminhada deve estar em 3,6 km/h (1,0 m/s), e a origem do parâmetro aparece como laboratório no card da referência.
3. Se você já tinha importado um romaneio antes, recarregue a página: a velocidade salva de 1,39 m/s (5 km/h) deve voltar a 1,0 m/s sozinha.
4. App: crie uma rota nova e confira que a estimativa de caminhada de uma parada fica mais longa que antes (3,6 km/h). Uma rota antiga mantém a estimativa de antes.
5. Pontos de atenção: rodadas salvas antes de hoje continuam com 1,39 m/s e não se comparam com as novas.

## Desfecho e Validacao Real
Validação manual: aprovada pelo mantenedor em 16/10/26 ("validado"), depois da correção do modal de pesos.

- Testes novos e ajustados: `referenceEvaluation.test.ts` (mapeamento sem a velocidade a pé; oráculo com o mesmo ritmo), `storage.test.ts` (valor vazado volta a 1,0; 1,39 do modal fica), `LaboratoryPage.test.tsx` (fórmula padrão; importação mantém 1,0 m/s) e `routeExport.test.ts` (3,6 km/h só para rotas novas). O teste da fórmula padrão falhou sem a mudança e passou com ela.
- Gates (`task gates`, 16/10/26): tipos, lint, testes (com `ROUTING_LAB_PYTHON`) e build aprovados.
- Validação manual do mantenedor (16/10/26): fórmula padrão na tela confirmada; o modal destacava outro modelo, corrigido no acréscimo acima e coberto por teste.

**Varredura do §6 do núcleo:** nada encontrado. O `localStorage` do laboratório guarda só premissas da bancada, sem dado pessoal; nenhuma consulta, laço de rede ou requisito contradito na mudança.

**Armadilha de ambiente:** o gate de testes falha nos testes do OR-Tools sem `ROUTING_LAB_PYTHON` apontando para o Python com OR-Tools (`eu-roteirizo-wt/.venv-ortools`).

```json mentor:memoria
{
  "resultado": "Velocidade a pe padrao passa a 1 m/s no app (3,6 km/h em rotas novas) e no laboratorio, que deixa de copiar a velocidade do JSON do app e corrige o 5 km/h vazado no navegador; a bancada abre com Tempo Operacional Modelado, como o CLI.",
  "aprendizados": [
    "O app nao tem campo para a velocidade a pe: o valor no JSON exportado e sempre o padrao, nunca o ritmo do operador.",
    "Premissas do laboratorio ficam no localStorage e sobrevivem a mudanca de padrao; valor vazado precisa de correcao na leitura.",
    "Rodadas anteriores a 16/10/26 usam 1,39 m/s e nao se comparam com as novas."
  ],
  "limites_conhecidos": [
    "Rotas ja salvas no app seguem com 5 km/h nas estimativas do app.",
    "Sem campo no app para editar a velocidade a pe."
  ]
}
```
