import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { isLoopbackRequest } from "./networkGuard";

describe("isLoopbackRequest (ADR-013)", () => {
  it.each(["http://127.0.0.1:5050/solve", "http://localhost:3000/", "http://[::1]:8080/", "/api/relative", new URL("http://127.0.0.1/x")])("aceita %s", (input) => {
    expect(isLoopbackRequest(input)).toBe(true);
  });

  it.each(["https://overpass-api.de/api/interpreter", "https://valhalla1.openstreetmap.de/route", "https://1-teste-prototipo.thiagorod-dev.workers.dev/overpass", "http://127.0.0.1.example.com/"])(
    "recusa %s",
    (input) => {
      expect(isLoopbackRequest(input)).toBe(false);
    }
  );

  it("lê a URL de um Request", () => {
    expect(isLoopbackRequest(new Request("https://nominatim.openstreetmap.org/search"))).toBe(false);
  });
});

describe("guarda global de fetch nos testes (ADR-013)", () => {
  let server: Server;
  let port = 0;

  beforeAll(async () => {
    server = createServer((_req, res) => res.end("local"));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));
  afterEach(() => vi.unstubAllGlobals());

  it("barra host externo citando o host e a ADR-013", async () => {
    await expect(fetch("https://overpass-api.de/api/interpreter")).rejects.toThrow(/overpass-api\.de.*ADR-013/);
  });

  it("deixa passar o loopback", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/`);
    expect(await response.text()).toBe("local");
  });

  it("stub substitui a guarda", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("stub"))
    );
    const response = await fetch("https://overpass-api.de/api/interpreter");
    expect(await response.text()).toBe("stub");
  });
});
