---
name: data-modeling
description: Modelagem relacional e documental de dados, persistência local-first no navegador, índices estratégicos, invariantes de banco e migrações seguras (Expand-Contract).
---

# Habilidade · Modelagem de Dados e Persistência Segura

Esta habilidade orienta a tomada de decisão sobre modelos relacionais e documentais, persistência local-first e evolução segura de dados. Aplique cada seção conforme a arquitetura e os requisitos de durabilidade, concorrência e recuperação do sistema.

---

## 1. Princípios de Modelagem de Banco

1. **Invariantes moram no banco**: Restrições fundamentais do domínio (`UNIQUE`, `NOT NULL`, `FOREIGN KEY`, `CHECK (valor > 0)`) devem ser garantidas pelo esquema do banco, não apenas por validações de aplicação.
2. **Índices conscientes**: Crie índices para colunas presentes em `WHERE`, `ORDER BY` e `JOIN`. Evite índices em excesso em tabelas de escrita massiva.
3. **Tipagem precisa**: Use tipos específicos (ex: `timestamptz` para datas com fuso, `numeric/decimal` para valores monetários, `uuid` para identificadores globais).

---

## 2. O Padrão Expand and Contract (Evolução sem Downtime)

Nunca renomeie ou remova uma coluna de banco em uma única migração com o sistema em produção. Siga os 3 passos:

```
Passo 1 (Expand)   ➔ Criar a nova coluna/tabela mantendo a antiga viva.
                      Código novo escreve em ambas e lê da nova.
Passo 2 (Migrate)  ➔ Backfill de dados legados em background.
Passo 3 (Contract) ➔ Remover a coluna/tabela antiga após toda a frota estar atualizada.
```

---

## 3. Checklist para Escrever Migrações Seguras

- [ ] A migração é idempotente ou possui script de reversão (`down`) testado?
- [ ] A criação de índices pesados usa modo concorrente (ex: `CREATE INDEX CONCURRENTLY` no PostgreSQL)?
- [ ] Novas colunas `NOT NULL` possuem valor `DEFAULT` definido para não travar tabelas grandes durante o lock?
- [ ] A operação foi validada localmente com volume representativo de dados?

---

## 4. Persistência local-first

Use esta seção quando o sistema depende de persistência local no navegador ou em outro dispositivo. Ela complementa os princípios relacionais acima; não presume que todo projeto precise armazenar dados localmente.

1. **Escolha pelo requisito, não pela familiaridade.** Compare durabilidade esperada, volume, formato dos dados, consultas, índices, transações, concorrência, sincronização e recuperação. Use IndexedDB para conjuntos estruturados que precisam de mais capacidade, índices ou transações. Reserve `localStorage` para preferências pequenas e não críticas; ele é síncrono e não substitui um banco transacional.
2. **Defina o que significa persistir.** Armazenamento no navegador pode ser limpo ou despejado pelo ambiente. Declare se o dado é recriável, exportável, sincronizado ou precisa de cópia de segurança. Não prometa recuperação sem mecanismo testável.
3. **Migre com compatibilidade e atomicidade.** Versione mudanças de esquema e dados; mantenha migrações ordenadas, repetíveis ou com falha segura; preserve leitura/escrita compatível durante atualizações quando versões diferentes podem coexistir. Faça operações relacionadas na mesma transação sempre que a tecnologia oferecer essa garantia.
4. **Planeje concorrência e recuperação.** Considere abas simultâneas, bloqueio de atualização, gravações obsoletas, quota, interrupção no meio da migração e dados corrompidos. Defina como detectar o problema e recuperar ou solicitar ação ao usuário.
5. **Proteja a integridade nos limites disponíveis.** Valide dados importados e mensagens recebidas; aplique invariantes no ponto de escrita e revalide dados antigos ao lê-los quando o formato puder mudar. Armazenamento local não é, por si só, uma fronteira segura nem um mecanismo de sincronização.

Não escolha IndexedDB, `localStorage`, uma biblioteca ou estratégia de sincronização sem antes confirmar que o contexto precisa dela. Detalhes de APIs e bibliotecas ficam no padrão de stack do projeto.
