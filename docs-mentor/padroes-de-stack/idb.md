# idb / IndexedDB          Persistência local estruturada · idb ^8.0.3

## Decidido
- O app usa `idb` (`openDB`) em serviços separados por finalidade; cada banco tem seu próprio nome e `DB_VERSION`.
- Romaneios: `eu-roteirizo-manifests` v3, com stores `manifests`, `routeRows` e `manifestUsage`. Guarda bytes do arquivo e dados por rota; a gravação de dados do usuário informa falhas.
- Cache OSM: `eu-roteirizo-routing` v2; `CURRENT_SCHEMA_VERSION` do grafo é independente de `DB_VERSION`. Cache expirado ou indisponível vira miss e não impede o uso do app.
- Roteiros: `eu-roteirizo-roteiros` v1, store `roteiros` com chave composta `[manifestId, routeName]` (RN-21). Falha de escrita retorna resultado discriminado; falha de leitura degrada para ausência.
- Conexões são abertas sob demanda e a promessa é reutilizada no módulo. `manifestStorage` ainda trata conexões bloqueadas/terminadas; não copiar seus callbacks sem a mesma necessidade.
- Migração de identidade dos roteiros acontece ao abrir o roteiro com as linhas disponíveis, não no `upgrade` do banco. A cópia de recuperação e a conversão usam o mesmo store/transação; qualquer falha aborta ambas (ADR-011).
- Preferências pequenas de entrega continuam em `localStorage` (`deliverySettings.ts`); não são parte dos bancos `idb`.

## Por quê
- Cache do grafo é recriável e tolera falha; romaneios e roteiros são dados do usuário e comunicam falha de escrita. Manter esses contratos separados evita transformar cache em dado perdido ou esconder uma gravação não feita.
- A migração da ADR-011 precisa dos dados importados ausentes na abertura do banco; o backup atômico mantém caminho de recuperação sem upgrade de esquema.

## Não usamos
- `Dexie.js` não foi adotado para a migração de identidade de roteiro; a ADR-011 explica por que a abstração não resolve esse fluxo.
- Um `DB_VERSION` global: nomes e versões pertencem a cada banco; no cache, a versão do formato do grafo é ainda outro campo.

## Exemplo curto
```ts
const db = await getDb();
const tx = db.transaction(STORE, "readwrite");
try {
  await tx.store.put(record);
  await tx.done;
} catch (error) {
  try { tx.abort(); } catch { /* already finished */ }
  await tx.done.catch(() => undefined);
  return failure(error);
}
```

## Revisar quando
- Um banco, store, chave, versão/schema ou política de erro mudar, ou ADR-011 mudar a migração/recuperação.
