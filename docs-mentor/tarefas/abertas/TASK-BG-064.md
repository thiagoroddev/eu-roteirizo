# TASK-BG-064 · Laboratório: abrir o trecho a pé inspecionado no Google Maps para comparar rotas

## Problema e resultado esperado

Ao inspecionar uma perna do circuito a pé no laboratório, a comparação atual exige abrir o Google Maps por outro caminho e informar ou localizar os mesmos pontos. O painel já conhece a origem e o destino do trecho selecionado. O resultado esperado é um botão que abra as direções desse par de pontos no Google Maps, em modo caminhada, para comparar rapidamente os traçados.

## Pedido e solução sugerida

- **Pedido original:** “Planeja uma tarefa, para o card 'inspeção de trecho' do lab ter um botão que leva pro Google que mostra o trajeto, para poder comparar rapidamente.” Referências: link de direções a pé no Google Maps e captura do card no laboratório.
- **Solução sugerida:** adicionar ao painel de inspeção a pé um botão que abre no Google Maps o trecho atualmente selecionado.
- **Problema canônico:** deep link para navegação externa com origem e destino explícitos.

## Alternativas profissionais

1. **Google Maps URLs de direções (`api=1`) com origem/destino por coordenadas e modo caminhada.** Resolve o caso abrindo as direções no Google Maps no navegador ou aplicativo. Custo baixo: montar uma URL no cliente, sem chave ou dependência adicional; as coordenadas só são enviadas quando o usuário aciona o link.
2. **Google Maps Directions API ou Routes API para buscar e renderizar a rota no laboratório.** Também resolve, mas excede o pedido: requer chave e configuração de faturamento, integra serviço externo e traz a rota para dentro da interface em vez de abrir o comparador externo.
3. **Esquema `geo:` ou deep link específico de aplicativo móvel.** Pode abrir um aplicativo instalado, mas não oferece comportamento universal entre navegador desktop e celular; teria variações de plataforma e fallback.

Recomendação: usar Maps URLs de direções. A documentação oficial descreve `https://www.google.com/maps/dir/?api=1`, parâmetros de origem/destino e `travelmode=walking`, sem exigir chave de API: https://developers.google.com/maps/documentation/urls/get-started.

## Plano de implementação

### Arquivos previstos

- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`: passar ao painel focado as coordenadas `prevCoord` e `destCoord`, já calculadas para o trecho pedestre selecionado. Cobrir saída da âncora, transições entre endereços e retorno à âncora.
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx`: adicionar ação acessível “Comparar no Google Maps” ao painel de inspeção pedestre, montando uma URL de direções com origem, destino e `travelmode=walking`, e abrindo em nova aba.
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx`: cobrir presença e destino do link, modo caminhada, codificação das coordenadas e uso do par de pontos recebido pelo trecho ativo.

### Critérios de aceite

1. O painel de inspeção pedestre oferece a ação “Comparar no Google Maps” e abre uma URL de direções com `api=1`, origem e destino explícitos e `travelmode=walking`. Teste: `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx > link Google Maps para trecho pedestre`.
2. O link usa as coordenadas do trecho atualmente focado, incluindo saída da âncora, trechos entre endereços e retorno; navegar para outro trecho altera os endpoints usados. Teste: `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx > atualiza endpoints Google Maps com o trecho pedestre focado`.
3. O link abre em outra aba com atributos seguros e mantém a ação navegável por teclado e identificada para tecnologia assistiva. Teste: `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx > link Google Maps acessível e externo`.

### Reuso e decisões

- `LaboratoryPage.tsx` já calcula `prevCoord` e `destCoord` para a inspeção pedestre; `LegInspector` já apresenta o trecho focado; `LegInspector.test.tsx` já cobre o componente; e `src/components/ui/button.tsx` fornece a primitiva visual existente.
- `src/utils/markers/roteiroModels.ts` contém `mapsDirectionsUrl`, mas ele recebe apenas destino e não representa origem explícita nem modo caminhada; não serve diretamente para o contrato deste painel. A URL pequena pode ser montada no fluxo do laboratório, sem novo módulo.
- A arquitetura do contexto mantém o roteamento do laboratório em OSM e permite links Google Maps/Waze por ação do usuário. A tarefa abre as direções externas; não consulta uma API de rotas nem usa o resultado externo nos cálculos. Usar `Button` existente conforme a decisão de UI declarada como ADR-004 no contexto.
- Nenhuma dependência nova ou novo artefato de produto.

### Impacto, riscos e proporcionalidade

Impacto restrito à inspeção de trechos pedestres do laboratório. Não muda cálculo, rota exibida, dados persistidos nem o aplicativo público.

Riscos:

- O Google pode escolher um trajeto diferente por usar grafo, cobertura e regras próprios.
- Ao clicar, origem e destino do trecho são compartilhados com o Google Maps.
- O endpoint precisa acompanhar o trecho ativo, inclusive a perna final de retorno à âncora; usar sempre o endereço da entrega produziria uma comparação errada nessa perna.

Pediram um botão para comparar o trecho inspecionado no Google Maps; proponho um deep link de direções no painel pedestre, reutilizando as coordenadas já calculadas, em três arquivos locais com testes. O tamanho acompanha o pedido porque não cria API, dependência, algoritmo ou fluxo de navegação próprio.

### Avaliação e habilidades

- **Planejamento:** P, complexidade baixa, dimensão dominante `incerteza` (confirmar a abertura do Maps conforme plataforma), perfil econômico, effort baixo.
- **Execução:** P, complexidade baixa, dimensão dominante `validacao_discriminatoria` (testes determinísticos cobrem URL e endpoints; abertura final exige conferência no navegador), perfil econômico, effort baixo.
- **Habilidades:** `ui-design` para ação, semântica, teclado e foco; `test-design` para testes determinísticos sem rede.

### Validação prevista

Os testes automatizados no `LegInspector.test.tsx` devem validar composição da URL, coordenadas atuais, modo caminhada e semântica do link sem acessar a rede. A conferência manual no navegador verifica a experiência externa, que depende da plataforma e do estado de sessão do Maps.

Roteiro consultivo: no laboratório, selecione um trecho entre âncora e endereço, use “Comparar no Google Maps” e confira origem, destino e rota a pé. Repita num trecho entre dois endereços e no retorno à âncora; navegue para frente e para trás para conferir que o link acompanha cada trecho.

## Desfecho e Validação Real

Pendente de implementação. Preencher comportamento observado, armadilhas da execução, resultados dos gates e validação manual antes de solicitar o Portão 2.
