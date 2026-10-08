# TASK-BG-064 · Laboratório: comparar trechos inspecionados no Google Maps

## Problema e resultado esperado

Ao inspecionar uma perna a pé dentro da parada ou uma perna veicular entre paradas no laboratório, a comparação exige abrir o Google Maps por outro caminho e informar ou localizar os mesmos pontos. O painel já conhece a origem e o destino do trecho a pé; a perna veicular traz a polilinha `vehiclePathCoordinates`. O resultado esperado é oferecer direções do par ativo no Google Maps, em modo caminhada ou direção conforme o tipo de trecho.

## Pedido e solução sugerida

- **Pedido original:** “Planeja uma tarefa, para o card 'inspeção de trecho' do lab ter um botão que leva pro Google que mostra o trajeto, para poder comparar rapidamente.” Referências: link de direções a pé no Google Maps e captura do card no laboratório.
- **Complemento aprovado:** “A pé funciona, que é do trecho dentro da parada. Falta do trecho entre paradas, de veículo.” O usuário aprovou ampliar o plano para cobrir o trecho veicular.
- **Solução:** adicionar ao painel pedestre e ao painel veicular expandido uma ação que abre no Google Maps o trecho atualmente selecionado.
- **Problema canônico:** deep link para navegação externa com origem, destino e modo explícitos.

## Alternativas profissionais

1. **Google Maps URLs de direções (`api=1`) com origem/destino por coordenadas e modo caminhada ou direção.** Resolve ambos os tipos de trecho no Google Maps, no navegador ou aplicativo. Custo baixo: montar uma URL no cliente, sem chave ou dependência; as coordenadas só são enviadas quando o usuário aciona o link.
2. **Google Maps Directions API ou Routes API para buscar e renderizar a rota no laboratório.** Também resolve, mas excede o pedido: requer chave e configuração de faturamento, integra serviço externo e traz a rota para dentro da interface em vez de abrir o comparador externo.
3. **Esquema `geo:` ou deep link específico de aplicativo móvel.** Pode abrir um aplicativo instalado, mas não oferece comportamento universal entre navegador desktop e celular; teria variações de plataforma e fallback.

Recomendação: usar Maps URLs de direções. A documentação oficial descreve `https://www.google.com/maps/dir/?api=1`, parâmetros de origem/destino e modos de viagem, sem exigir chave de API: https://developers.google.com/maps/documentation/urls/get-started.

## Plano de implementação

### Arquivos previstos

- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`: passar ao painel focado as coordenadas `prevCoord` e `destCoord` já calculadas para o trecho pedestre selecionado. Cobrir saída da âncora, transições entre endereços e retorno à âncora.
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.tsx`: oferecer ação acessível “Comparar no Google Maps” no painel pedestre com `travelmode=walking` e no painel veicular expandido com `travelmode=driving`. Para o veículo, usar primeiro e último pontos de `leg.vehiclePathCoordinates`; só mostrar a ação quando existirem ao menos dois pontos. Abrir em nova aba.
- `__utilidades-back-office__/routing-lab/browser/components/LegInspector.test.tsx`: cobrir os dois modos, endpoints explícitos, troca do trecho ativo, atributos seguros do link externo e ausência do link veicular quando não houver dois pontos utilizáveis.

### Critérios de aceite

1. O painel pedestre oferece “Comparar no Google Maps” e abre uma URL com `api=1`, origem e destino explícitos e `travelmode=walking`. Teste: `LegInspector.test.tsx > link Google Maps para trecho pedestre`.
2. O link pedestre usa as coordenadas do trecho focado, incluindo saída da âncora, trechos entre endereços e retorno; navegar para outro trecho altera os endpoints usados. Teste: `LegInspector.test.tsx > atualiza endpoints Google Maps com o trecho pedestre focado`.
3. O painel veicular expandido oferece “Comparar no Google Maps” com `api=1`, endpoints do primeiro e último ponto de `vehiclePathCoordinates` e `travelmode=driving`; trocar de perna atualiza os endpoints. Teste: `LegInspector.test.tsx > link Google Maps para trecho veicular`.
4. Sem dois pontos no traçado veicular, a ação não aparece e não abre uma comparação inválida. Teste: `LegInspector.test.tsx > omite link Google Maps sem endpoints veiculares`.
5. Os links abrem em nova aba com atributos seguros e permanecem navegáveis por teclado e identificáveis para tecnologia assistiva. Teste: `LegInspector.test.tsx > links Google Maps acessíveis e externos`.

### Reuso e decisões

- `LaboratoryPage.tsx` calcula `prevCoord` e `destCoord` para a inspeção pedestre; `LegInspector` apresenta o trecho ativo; `RouteLeg.vehiclePathCoordinates` contém o traçado veicular; `LegInspector.test.tsx` cobre o componente; `src/components/ui/button.tsx` fornece a primitiva visual existente.
- `src/utils/markers/roteiroModels.ts` contém `mapsDirectionsUrl`, mas recebe apenas destino e não representa origem explícita nem modo de viagem; não serve diretamente para o contrato dos painéis. As URLs pequenas podem ser montadas no fluxo do laboratório, sem novo módulo.
- A arquitetura do contexto mantém o roteamento do laboratório em OSM e permite links Google Maps/Waze por ação do usuário. A tarefa abre direções externas; não consulta uma API de rotas nem usa o resultado externo nos cálculos. Usar `Button` existente conforme a decisão de UI declarada como ADR-004 no contexto.
- Nenhuma dependência nova ou novo artefato de produto.

### Impacto, riscos e proporcionalidade

Impacto restrito à inspeção de trechos pedestres e veiculares do laboratório de back-office. Não muda cálculo, rota exibida, dados persistidos nem o aplicativo público.

Riscos:

- O Google pode escolher um trajeto diferente por usar grafo, cobertura, modo e regras próprios.
- Ao clicar, origem e destino do trecho são compartilhados com o Google Maps.
- Endpoints veiculares devem vir dos extremos do traçado da perna ativa; usar pontos de outra perna compararia rotas diferentes.
- Traçados vazios ou com um único ponto não formam um par de endpoints navegável; nesses casos o botão veicular fica oculto.

Pedem-se botões para comparar no Google Maps o trecho a pé e, por extensão aprovada, o trecho veicular inspecionado. Proponho reutilizar o painel e `Button`, com URLs locais conforme modo e endpoints disponíveis, em três arquivos existentes com testes. O escopo é proporcional porque não cria API, dependência, algoritmo ou fluxo de navegação próprio.

### Avaliação e habilidades

- **Planejamento:** P, complexidade baixa, dimensão dominante `incerteza` (a URL é universal; a borda é a disponibilidade de endpoints veiculares), perfil econômico, effort baixo.
- **Execução:** M, complexidade baixa, dimensão dominante `validacao_discriminatoria` (testes determinísticos cobrem modos e endpoints; a abertura final depende do navegador), perfil econômico, effort baixo.
- **Habilidades:** `planejamento` para a extensão do escopo; `ui-design` para ação, semântica, teclado e foco; `test-design` para testes determinísticos sem rede.

### Validação prevista

Os testes automatizados no `LegInspector.test.tsx` validam composição da URL, coordenadas atuais, modo de viagem, mudança entre trechos e omissão do link veicular quando não há origem e destino. A conferência manual no navegador valida a experiência externa, que depende da plataforma e do estado de sessão do Maps.

Roteiro consultivo: no laboratório, selecione uma perna a pé entre âncora e endereço, outra entre endereços e o retorno à âncora; confira endpoints e rota a pé. Expanda uma perna veicular entre paradas, use “Comparar no Google Maps” e confira os extremos do traçado em modo direção. Avance para outra perna e confirme que o link acompanha o foco.

## Desfecho e Validação Real

A ação a pé funciona conforme confirmação do usuário. O painel veicular expandido agora também oferece comparação com o Google Maps, usando os extremos da polilinha da perna ativa em modo direção; quando há menos de dois pontos, a ação fica oculta.

- **Testes automatizados:** os novos testes primeiro falharam pela ausência do link veicular; após a implementação, os 27 testes de `LegInspector.test.tsx` passaram.
- **Gates:** após integrar `origin/main` (`8abcc5c`, TASK-BG-061), a bateria declarada passou novamente em tipos, lint, suíte completa e build. A primeira execução de lint apontou duas correções de formatação nos testes novos; após o ajuste, a bateria completa passou. O build reportou o aviso conhecido de chunk acima do limite.
- **Ambiente:** `npm ci` instalou 754 pacotes e informou que scripts de instalação de `esbuild` e `puppeteer` foram bloqueados pela política de allow-scripts; os gates foram aprovados nessa worktree.
- **Revisão de task:** atualizada após a integração, sem bloqueantes. O diff também lista arquivos do commit upstream TASK-BG-061, que foram excluídos do escopo desta revisão por já pertencerem à base integrada. A recomendação de padrões escritos de React/TypeScript/Vitest aponta para a `TASK-DOC-012`.
- **Validação manual:** o usuário confirmou que o botão a pé funciona e, em 08/10/2026, validou o botão veicular como funcionando. A captura mostra o card do trecho veicular expandido com “Comparar no Google Maps”; o tooltip confirma a abertura de trajeto veicular em nova aba. A tela também exibe uma perna conectada com 7 pontos no traçado. A imagem não mostra o destino final carregado no Google Maps, então a conferência visual comprova a ação no card; a validade exata dos endpoints é coberta pelos testes automatizados.
- **Inspeção obrigatória:** não identifiquei vulnerabilidade, dado exposto em log/armazenamento, custo de desempenho relevante ou requisito contradito. Os endpoints só são enviados ao Google quando a pessoa aciona o link; os links externos usam `noopener noreferrer`.

A integração de `origin/main` no worktree foi concluída; o conflito em `docs-mentor/contexto.json` foi resolvido por `node mentor.mjs resolver-gerados`. Com a autorização do Portão 2, esta tarefa pode ser finalizada e commitada no worktree. O push permanece sujeito ao Portão 3. Ao acionar qualquer link, as coordenadas do trecho são compartilhadas com o Google Maps, conforme o propósito explícito da ação.

```json mentor:memoria
{
  "resultado": "Os painéis de trechos a pé e veiculares do laboratório abrem no Google Maps as direções do trecho selecionado, com modo correspondente; a validação manual do usuário confirmou funcionamento.",
  "aprendizados": [
    "As coordenadas pedestres já eram calculadas para a perna focada; as coordenadas veiculares vêm dos extremos de vehiclePathCoordinates.",
    "Algumas pernas não têm geometria suficiente; o link veicular só deve aparecer quando a polilinha contém origem e destino.",
    "O Google Maps escolhe a própria rota, então pode diferir da malha e do cálculo do laboratório."
  ],
  "limites_conhecidos": [
    "O botão veicular está no painel expandido e fica oculto quando vehiclePathCoordinates tem menos de dois pontos.",
    "As coordenadas são compartilhadas com o Google Maps apenas após o acionamento do link."
  ]
}
```
