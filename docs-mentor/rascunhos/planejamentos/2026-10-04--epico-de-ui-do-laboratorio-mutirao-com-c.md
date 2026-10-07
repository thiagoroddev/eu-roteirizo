# Epico de UI do laboratorio (mutirao com componentes React/shadcn reutilizaveis)

Rascunho aberto em 04/10/26 13:07.

> Rascunho nao e tarefa: sem gate, sem criterio de aceite, fora da fila.
> Sai daqui de quatro jeitos: requisito · ADR · tarefa · descartado com uma linha.

## O que se sabe

So apresentacao, sem mudar calculo. Itens levantados pelo mantenedor em 04/10/26, na validacao da
TASK-BG-042:

1. Parada de um endereco: a ancora fica com icone minusculo e o marcador e o tooltip da parada ficam no
   endereco, com esquema diferente das paradas agrupadas. Deve ser igual as agrupadas (marcador e
   tooltip na ancora).
2. Clicar numa parada desagrupa, mas ela nao reagrupa mais. Deve reagrupar ao clicar no mapa fora de
   qualquer icone.
3. Card de agrupamento: os icones de ajuda (?) nao funcionam e os rotulos estao cortados.
4. Icones antes de calcular: mostrar icone de pacote e a quantidade de pacotes, como no app (hoje nao
   mostram nada). Depois de agrupar, a parada com mais de um endereco mostra a quantidade de enderecos
   agrupados com outro icone, como no app (hoje mostra pacotes).

Ficaram no epico da caminhada (TASK-BG-039), por mostrar numeros do calculo: caminhada pela rede e em
linha reta com rotulos certos nos popups, tempo de entrega separado entre entregas e pacotes extras, e o
vocabulario parada/endereco/entrega/pacote no cabecalho, nos logs e no dossie.

O desenho do acesso a pe (TASK-BG-041, epico da caminhada) mexe no mesmo marcador da parada de um
endereco: a BG-041 fica so com o tracado, e o icone e o tooltip ficam para este epico.

## O que falta decidir

- Biblioteca de componentes (shadcn/ui) e quais componentes do lab viram reutilizaveis.
- Ordem: depois do epico da caminhada (TASK-BG-036), para nao refazer os mesmos popups duas vezes.

## Destino

(ainda em aberto)
