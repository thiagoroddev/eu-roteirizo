# fast-check · propriedade e redução de casos no routing-lab

## Decidido

- fast-check@4.10.0 é dependência exclusiva de desenvolvimento do routing-lab, integrada ao Vitest e TypeScript já usados pelo projeto.
- Propriedades descrevem invariantes do domínio; geradores e oráculos devem permanecer separados para reduzir testes que repetem a implementação sob exame.
- Fixar a seed nos testes de regressão e registrar seed, caminho de contraexemplo, número de execuções/reduções e identidade do código nas campanhas.
- Para reproduzir uma falha reduzida, reutilizar a mesma seed e o caminho de replay retornado por fast-check. Preserve o caminho solicitado no relatório mesmo quando a reprodução continuar o shrinking.
- Limitar o tamanho do domínio e as execuções no gate rotineiro. Campanhas extensas devem ser explicitamente invocadas, offline e com saída versionada.
- A biblioteca não fornece oráculos do routing-lab. Comparações entre sync/async/cache verificam equivalência de adaptadores, enquanto a tabela de controle ou cálculo manual independente limita o que se conclui sobre os valores.

## Por quê

A biblioteca oferece geração baseada em propriedades, seed, replay e shrinking para JavaScript/TypeScript e roda dentro de runners existentes. Isso reduz a necessidade de construir RNG, shrinks e replay próprios, sem adicionar runtime ao produto. Vitest continua responsável pelo ciclo de execução e relatório.

## Não usar para

- Substituir casos determinísticos já necessários para contratos conhecidos.
- Declarar defeito de produto apenas porque uma propriedade aleatória falhou; primeiro reproduzir, comparar com controle e consultar oráculo independente.
- Tratar uma falha intencionalmente injetada como defeito espontâneo. Registre-a como controle que demonstra o poder de detecção.
- Equiparar número de execuções a taxa de confiabilidade ou cobertura total.
- Exigir um ponto por pacote: rua normalizada + número define o ponto canônico, e várias ocorrências de pacote podem permanecer nesse marcador.

## Integração neste repositório

- Testes de propriedade da iniciativa ficam em __utilidades-back-office__/routing-lab/node/*Properties.test.ts.
- Comando offline: npm run lab:campaign -- --seed 750075 --runs 100.
- Replay: npm run lab:campaign -- --replay <arquivo-counterexample.json> --output <diretório>.
- Relatórios usam entradas sintéticas, não incluem nome/CPF e não ocultam endereço/número isolados.

## Referências

- Documentação oficial de propriedades: https://fast-check.dev/docs/core-blocks/properties/
- Documentação oficial de seed e replay: https://fast-check.dev/docs/configuration/
- Parâmetros de replay: https://fast-check.dev/docs/api/interfaces/Parameters/

## Revisar quando

A versão major do fast-check ou do Vitest mudar, os testes passarem a rodar em outro runner, ou campanhas precisarem capturar estado assíncrono/concorrência além do contrato atual.
