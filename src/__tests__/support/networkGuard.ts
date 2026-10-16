/**
 * Network guard for the test suite (ADR-013): automated tests never reach an external service.
 * Loopback stays open because some tests start and stop their own local server (OR-Tools bridge).
 */

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);

/** Base for relative URLs; jsdom's own location is localhost, so a relative request stays local. */
const RELATIVE_BASE = "http://localhost/";

const requestUrl = (input: RequestInfo | URL): URL => {
  if (input instanceof URL) return input;
  if (typeof input === "string") return new URL(input, RELATIVE_BASE);
  return new URL(input.url, RELATIVE_BASE);
};

/** True when the request targets this machine. */
export const isLoopbackRequest = (input: RequestInfo | URL): boolean => LOOPBACK_HOSTS.has(requestUrl(input).hostname);

/**
 * Wraps the global fetch so a request to an external host fails with a clear error.
 * `vi.stubGlobal("fetch", ...)` still replaces it, and `vi.unstubAllGlobals()` brings the guard back.
 */
export const installNetworkGuard = (): void => {
  const realFetch = globalThis.fetch;
  if (!realFetch) return;
  const guardedFetch: typeof fetch = (input, init) => {
    if (!isLoopbackRequest(input)) {
      const host = requestUrl(input).host;
      return Promise.reject(new Error(`Teste tentou acessar a rede externa (${host}). Testes automatizados não usam rede real (ADR-013): use um stub de fetch.`));
    }
    return realFetch(input, init);
  };
  globalThis.fetch = guardedFetch;
};
