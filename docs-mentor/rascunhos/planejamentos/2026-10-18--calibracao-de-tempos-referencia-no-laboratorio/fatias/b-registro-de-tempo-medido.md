# Fatia B — Registro de tempos observados por percurso

## Resultado planejado

Permitir guardar uma ou mais durações observadas de um trecho de veículo, mantendo-as claramente separadas do tempo previsto pelo motor. Associar cada observação a um percurso dirigido identificável e à procedência mínima para interpretá-la. Os dados continuam locais e podem ser exportados junto ao cenário/experimento, conforme o contrato decidido nesta fatia.

## Limites previstos

- Não usar o valor medido como custo automático de solver.
- Não assumir que duas rotas entre os mesmos extremos têm a mesma geometria.
- Não adicionar cronômetro para uso durante pilotagem; receber duração medida externamente.
- Preservar formatos antigos do Lab ou definir migração compatível se o contrato de exportação for alterado.

## Planejamento individual posterior

Após concluir A, inspecionar a implementação e formalizar o requisito RF de referência temporal independente se ainda necessário. Planejar o modelo de dados, persistência, exportação/importação, validação, privacidade e critérios de compatibilidade arquivo por arquivo. Custo e escopo ainda não fixados.
