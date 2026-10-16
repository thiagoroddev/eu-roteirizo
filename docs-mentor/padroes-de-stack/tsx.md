# tsx

Papel no projeto: executar ferramentas TypeScript do laboratório em Node · Versão: 4.23.15, travada no lockfile.

## Decidido

- Use a dependência de desenvolvimento local por scripts npm; instale com `npm ci`.
- Execute `lab:run`, `lab:explain`, `lab:benchmark-ortools` e `lab:audit` sem download implícito por `npx`.
- Mantenha a verificação de tipos no gate `tipos`: execução por tsx não substitui o compilador.
- Mantenha as ferramentas em `__utilidades-back-office__/routing-lab/node/`, fora dos fluxos do aplicativo.

## Por quê

As três ferramentas existentes já usavam tsx por `npx`. Travar e resolver o runtime localmente torna a preparação reprodutível e permite replay offline após instalar as dependências.

## Não usamos

- Runtime baixado durante o experimento: altera a preparação sem deixar versão no lockfile.
- Segundo pipeline de cálculos para a IA: a execução continua nos módulos canônicos; os oráculos apenas conferem evidências.

## Exemplo curto

```bash
npm run lab:audit -- --file experimento.json --matrix matriz.json
```

## Revisar quando

Trocar o runtime Node, o carregamento ESM ou a organização das ferramentas do laboratório. Não usar tsx como evidência de aprovação do gate de tipos.
