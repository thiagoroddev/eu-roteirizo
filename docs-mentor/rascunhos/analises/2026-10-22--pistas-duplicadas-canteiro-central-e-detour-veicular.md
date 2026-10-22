# Pistas duplicadas com canteiro central no OSM e laço veicular desnecessário

Rascunho aberto em 22/10/26 15:35.

> Rascunho não é tarefa: sem gate, sem critério de aceite, fora da fila.
> Sai daqui de quatro jeitos: requisito · ADR · tarefa · descartado com uma linha.

## 1. Contexto do Caso

Na auditoria do dossiê da rodada de 49 entregas (`19-11-2025.xlsx`, código AT `AT202511198JQJE`, ID `run_2026-10-22T15-22-39-713Z`) gerado com o motor **A* por tempo (protótipo)** e a receita **Âncoras na Rota do Operador (v1)**, observou-se um comportamento de enorme ineficiência no **Trecho #35 (Rua Fonte da Saudade, Paradas #34, #35 e #36)**:

- **Parada #34**: Agrupa a pé os números **137** e **165** na pista leste da Rua Fonte da Saudade (Âncora: `-22.963326, -43.202826`).
- **Parada #35**: Atende individualmente o número **156** na pista oeste da Rua Fonte da Saudade (Âncora: `-22.963498, -43.202929`).
- **Parada #36**: Agrupa a pé os números **170** e **204** na pista oeste da Rua Fonte da Saudade (Âncora: `-22.964042, -43.202862`).

### O Desvio Urbano no Trecho #35

Para deslocar o veículo da Parada #34 até a Parada #35:
- **Distância em Linha Reta**: Apenas **21,8 metros** separam a âncora da Parada #34 da âncora da Parada #35 (e apenas **23,5 metros** separam o número 165 do número 156).
- **Distância Viária Percorrida pelo Carro**: **631 metros**!
- **Desvio Urbano**: **14.02x** a distância em linha reta.
- **Tempo de Trânsito do Veículo**: **2min 21s** (com 2 semáforos somando 60 s de espera e 1 conversão à esquerda) + **60 s de sobretaxa de parada** = **3min 21s** para mover o veículo por 21 metros de largura de rua.
- **Vias Percorridas no Laço**: `Rua Fonte da Saudade ➔ tertiary_link` (retorno viário).

---

## 2. Comparativo com o Roteiro Humano Real

No roteiro executado pelo motorista no aplicativo (`Minha rota` / romaneio importado):
- **Parada 34 do App (`stop_pt_-22.96330,-43.20260`)**:
  - Tipo: **Agrupada (`kind: "grouped"`)** com raio de **50 metros**.
  - Entregas atendidas conjuntamente a pé:
    1. `del_addr:fonte da saudade|137`
    2. `del_addr:fonte da saudade|156`
    3. `del_addr:fonte da saudade|165`
- O operador humano estacionou o veículo **uma única vez** na Rua Fonte da Saudade e atendeu os três números a pé, atravessando a rua diretamente.
- O algoritmo gerou **duas paradas físicas separadas**, forçando um retorno veicular de 631 metros pela malha viária.

---

## 3. Causa Raiz Técnica

1. **Topologia Viária no OpenStreetMap (Dual Carriageway / Pistas Duplicadas)**:
   - A Rua Fonte da Saudade é modelada no OSM como duas vias unidirecionais paralelas (`oneway: yes`), separadas por canteiro central.
   - Os números 137 e 165 ficam na pista sentido norte/leste.
   - O número 156 fica na pista sentido sul/oeste.
2. **Grafo de Caminhada Restrito à Malha Viária Automotiva**:
   - O algoritmo `operatorRouteAnchors` deriva a rede de caminhada (`StreetNetwork`) a partir do grafo viário automotivo (`drivable`).
   - Na malha viária automotiva, não existem arestas perpendiculares de pedestres (faixas de pedestre) conectando as duas pistas ao longo do quarteirão.
   - Para caminhar da pista leste para a pista oeste seguindo estritamente as arestas do grafo viário, o algoritmo teria que contornar toda a extensão da via até o retorno viário mais próximo (`tertiary_link`).
3. **Bloqueio pelos Parâmetros de Caminhada da Receita**:
   - A distância de contorno viário entre as duas pistas excede o limite `maxWalkFromStopMeters: 60 m`.
   - Além disso, cruzar pelo retorno viário atravessa interseções viárias, sendo barrado pela regra R2 (`crossings > allowed`).
   - Com isso, a âncora da Parada #34 é considerada **inalcançável a pé** para o número 156, impedindo a busca local de uni-los em um único grupo.

---

## 4. Oportunidades de Solução

1. **Tolerância Geodésica de Travessia em Vias Duplicadas (Mesmo Nome de Logradouro)**:
   - Quando duas vias paralelas no OSM compartilham o mesmo `streetName` (ex.: "Rua Fonte da Saudade") e a distância geodésica transversal for curta ($\le 30\text{ m}$ ou $\le 40\text{ m}$), considerar as duas pistas mutuamente acessíveis a pé sem exigir que a caminhada contorne o retorno automotivo.
2. **Arestas Sintéticas de Pedestre entre Pistas Opostas da Mesma Via**:
   - Na construção da `StreetNetwork` para caminhada, projetar conexões transversais bidirecionais entre arestas paralelas de mesmo nome separadas por até a largura típica de um canteiro central urbano ($\le 25\text{ m}$).
3. **Avaliação no Trade-Off Econômico**:
   - Um contorno veicular de 631 m (2min 21s) custa mais de 140 segundos a mais do que uma travessia a pé de 25 metros (que consome ~36 s ida e volta a 1,39 m/s). O algoritmo deve ter permissão geométrica para reconhecer essa travessia.

---

## 5. Destino

- Planejado e em execução na tarefa `TASK-BG-097` (`docs-mentor/tarefas/abertas/TASK-BG-097.json` e `docs-mentor/tarefas/abertas/TASK-BG-097.md`) com a síntese de faixas virtuais de pedestres (*Virtual Crosswalks*) e parâmetro `maxMedianCrossingMeters: 30` na receita Âncoras na Rota do Operador.

