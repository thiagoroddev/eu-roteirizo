# Pino

Papel no projeto: logging estruturado da CLI Node do routing-lab · Versão: 10.4.0

## Decidido

- A CLI do routing-lab cria o logger em um único módulo, campaignLogger.ts; os demais módulos recebem a interface do logger e não instanciam Pino.
- A categoria é routingLab.campaign e cada evento usa um nome fixo no campo event.
- campaign.started e campaign.completed usam nível info; campaign.failed usa error.
- Logs JSON vão para stderr. stdout continua reservado ao relatório JSON consumido por scripts.
- Eventos carregam somente campos técnicos necessários à reprodução, como seed, quantidade de casos, classificação e fingerprint. Não registram mensagem livre de exceção, caminho de arquivo, nome, telefone, CPF ou associação que identifique pessoa.
- Rua, número, CEP, coordenadas e ID canônico de endereço não são dados pessoais por si sós e não devem ser ocultados em evidências de roteirização; a CLI atual usa dados sintéticos e não precisa copiá-los para cada evento de log.
- A configuração é exclusiva da CLI Node; Pino não é importado no bundle PWA, worker ou UI.

## Por quê

- A separação stderr/stdout preserva o contrato de saída da CLI e permite filtrar eventos pelo campo de categoria.
- A mensagem é fixa e igual ao nome do evento; detalhes ficam em campos estruturados para evitar mistura de dados em texto livre.

## Não usamos

- console.log, console.error ou escrita ad hoc de falhas nos comandos da CLI.
- Logs com stack trace ou mensagem de erro não sanitizada, argumento/caminho de replay ou destino de saída.
- Um segundo logger ou instâncias Pino fora de campaignLogger.ts para esta CLI.

## Exemplo curto

    logger.info({ event: "campaign.started", seed, runs }, "campaign.started");
    logger.error({ event: "campaign.failed", errorType }, "campaign.failed");

## Revisar quando

- A CLI passar a rodar em browser/worker, quando o destino/contrato de saída precisar mudar, ou se a categoria/eventos forem compartilhados por outro módulo.
