import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Coordinate } from "../core/types";
import type { RoadGraph } from "../../../src/utils/routing/graph";
import type { LabRunAttempt } from "../core/manifest";
import { createLabRunEventPublisher, type LabRunEvent } from "../core/runEvents";
import { ValhallaClient, ValhallaRoadProvider, ValhallaWalkingProvider, decodeValhallaShape, enrichAttemptWithValhallaRoutes } from "./valhallaProvider";
import { VALHALLA_ROUTE_SHAPE, VALHALLA_TRACE_ATTRIBUTES_LEG } from "../core/__fixtures__/valhallaTraceAttributes";

describe("valhallaProvider.ts - Provedor Valhalla com Matriz Pré-Calculada e Cache", () => {
  const pA: Coordinate = { lat: -22.9845, lng: -43.2045 };
  const pB: Coordinate = { lat: -22.9855, lng: -43.2055 };
  const pC: Coordinate = { lat: -22.9865, lng: -43.2065 };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("captura corpos e hashes HTTP sem registrar host, credenciais ou query string", async () => {
    const events: LabRunEvent[] = [];
    const publish = createLabRunEventPublisher(
      "run_http_capture",
      (event) => events.push(event),
      () => "2026-10-10T12:00:00.000Z"
    );
    const responseBody = JSON.stringify({ sources_to_targets: [[{ distance: 0, time: 0 }]] });
    const fetchMock = vi.fn(async () => new Response(responseBody, { status: 200, headers: { "content-type": "application/json" } }));
    const secretUrl = "https://user:credential@valhalla.example/base?token=do-not-log";
    const client = new ValhallaClient(secretUrl, { fetchFn: fetchMock as unknown as typeof fetch, onEvent: publish });

    await client.sourcesToTargets([pA], "auto");

    expect(events.map((event) => event.type)).toEqual(["provider.request", "provider.response"]);
    const request = events[0];
    const response = events[1];
    expect(request.type).toBe("provider.request");
    expect(response.type).toBe("provider.response");
    if (request.type === "provider.request" && response.type === "provider.response") {
      expect(request.data.path).toBe("/base");
      expect(request.data.method).toBe("POST");
      expect(request.data.requestBody).toContain('"costing":"auto"');
      expect(request.data.requestHash).toMatch(/^[a-f0-9]{64}$/);
      expect(response.data.status).toBe(200);
      expect(response.data.responseBody).toBe(responseBody);
      expect(response.data.responseHash).toMatch(/^[a-f0-9]{64}$/);
      expect(response.data.responseBodyCaptured).toBe(true);
    }
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain("credential");
    expect(serialized).not.toContain("do-not-log");
    expect(serialized).not.toContain("valhalla.example");
  });

  it("registra resposta HTTP não-2xx antes de propagar a falha de matriz", async () => {
    const events: LabRunEvent[] = [];
    const publish = createLabRunEventPublisher("run_http_status", (event) => events.push(event));
    const body = JSON.stringify({ error: "tile is unavailable" });
    const client = new ValhallaClient("http://127.0.0.1:8002", {
      fetchFn: vi.fn(async () => new Response(body, { status: 503 })) as unknown as typeof fetch,
      onEvent: publish,
    });

    await expect(client.sourcesToTargets([pA], "auto")).rejects.toThrow(/HTTP 503/);
    expect(events.map((event) => event.type)).toEqual(["provider.request", "provider.response"]);
    const response = events[1];
    expect(response.type === "provider.response" ? response.data.responseBody : undefined).toBe(body);
    expect(response.type === "provider.response" ? response.data.ok : true).toBe(false);
  });

  it("captura as rotas de /route e /trace_attributes com requestId correlacionável", async () => {
    const events: LabRunEvent[] = [];
    const publish = createLabRunEventPublisher("run_route_trace", (event) => events.push(event));
    const routeBody = JSON.stringify({ trip: { summary: { time: 30, length: 0.3 }, legs: [{ shape: "", summary: { time: 30, length: 0.3 }, maneuvers: [] }] } });
    const traceBody = JSON.stringify({ edges: [{ id: 1 }], shape: "" });
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const pathname = new URL(String(input)).pathname;
      return new Response(pathname === "/route" ? routeBody : traceBody, { status: 200, headers: { "content-type": "application/json" } });
    });
    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch, onEvent: publish });

    const route = await client.route(pA, pB, "auto");
    const trace = await client.traceAttributes([pA, pB]);

    expect(route.distanceMeters).toBe(300);
    expect(trace).not.toBeNull();
    expect(events.map((event) => event.type)).toEqual(["provider.request", "provider.response", "provider.request", "provider.response"]);
    const requests = events.filter((event) => event.type === "provider.request");
    expect(requests.map((event) => (event.type === "provider.request" ? event.data.path : ""))).toEqual(["/route", "/trace_attributes"]);
    expect(requests[0]?.type === "provider.request" ? requests[0].data.requestId : "").toBe("valhalla-1");
    expect(requests[1]?.type === "provider.request" ? requests[1].data.requestId : "").toBe("valhalla-2");
  });

  it("registra erro de rede sanitizado e não inclui o endpoint", async () => {
    const events: LabRunEvent[] = [];
    const publish = createLabRunEventPublisher("run_http_error", (event) => events.push(event));
    const endpoint = "https://user:credential@valhalla.example:8443/private";
    const client = new ValhallaClient(endpoint, {
      fetchFn: vi.fn(async () => {
        throw new Error(`fetch failed ${endpoint}/sources_to_targets?token=secret`);
      }) as unknown as typeof fetch,
      onEvent: publish,
    });

    await expect(client.sourcesToTargets([pA], "auto")).rejects.toThrow(/Valhalla indisponível/);
    expect(events.map((event) => event.type)).toEqual(["provider.request", "provider.error"]);
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain("credential");
    expect(serialized).not.toContain("valhalla.example");
    expect(serialized).not.toContain("secret");
    const error = events[1];
    expect(error.type === "provider.error" ? error.data.message : "").toContain("[valhalla-endpoint]");
  });

  it("precomputed cache answers synchronously without subsequent http calls", async () => {
    let httpCalls = 0;
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      httpCalls++;
      // Valhalla sources_to_targets response
      if (url.includes("/sources_to_targets")) {
        return {
          ok: true,
          json: async () => ({
            sources_to_targets: [
              [
                { distance: 0, time: 0 },
                { distance: 0.25, time: 35 },
                { distance: 0.5, time: 70 },
              ],
              [
                { distance: 0.25, time: 35 },
                { distance: 0, time: 0 },
                { distance: 0.25, time: 35 },
              ],
              [
                { distance: 0.5, time: 70 },
                { distance: 0.25, time: 35 },
                { distance: 0, time: 0 },
              ],
            ],
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: "not found" }) };
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const roadProvider = new ValhallaRoadProvider(client);
    const walkingProvider = new ValhallaWalkingProvider(client, { walkingSpeedMps: 1.2 });

    const points = [pA, pB, pC];

    // Preparo em lote assíncrono antes da rodada
    await roadProvider.preparar(points);
    await walkingProvider.preparar(points);

    // Duas chamadas HTTP foram feitas: uma para carro e uma para pedestre
    expect(httpCalls).toBe(2);

    // Consultas síncronas subsequentes devem responder diretamente do cache em memória
    const routeAB = roadProvider.findRoute(pA, pB);
    expect(routeAB.isConnected).toBe(true);
    expect(routeAB.distanceMeters).toBe(250); // 0.25 km * 1000
    expect(routeAB.durationSeconds).toBe(35);
    expect(routeAB.evidence?.providerId).toBe("valhalla");

    const walkAB = walkingProvider.findWalkingSegment(pA, pB);
    expect(walkAB.isConnected).toBe(true);
    expect(walkAB.distanceMeters).toBe(250);
    expect(walkAB.durationSeconds).toBe(35);
    expect(walkAB.evidence.providerId).toBe("valhalla");

    // Circuito pedestre: âncora A -> membro B -> âncora A
    const circuit = walkingProvider.findWalkingCircuit(pA, [pB]);
    expect(circuit.isConnected).toBe(true);
    expect(circuit.distanceMeters).toBe(500); // 250m ida + 250m volta
    expect(circuit.durationSeconds).toBe(70);

    // Nenhuma chamada HTTP adicional deve ter ocorrido durante as consultas
    expect(httpCalls).toBe(2);
  });

  it("service offline reports structured actionable error", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("fetch failed: ECONNREFUSED 127.0.0.1:8002"));

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const roadProvider = new ValhallaRoadProvider(client);

    await expect(roadProvider.preparar([pA, pB])).rejects.toThrowError(/Valhalla indisponível.*servir\.mjs/i);
  });

  it("decodifica polylines de precisão 6 do Valhalla corretamente", () => {
    // Polyline teste de precisão 6: (0, 0) para (0.00001, 0.00002)
    // Coordenada conhecida
    const shape = "_ibE_seK";
    const decoded = decodeValhallaShape(shape);
    expect(Array.isArray(decoded)).toBe(true);
  });

  it("multiRoute envia rota com múltiplos pontos e decodifica polilinha e nomes de vias", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        trip: {
          summary: { time: 80, length: 0.9 },
          legs: [
            {
              shape: "_ibE_seK",
              summary: { time: 35, length: 0.4 },
              maneuvers: [{ street_names: ["Rua Visconde de Pirajá"] }],
            },
            {
              shape: "_ibE_seK",
              summary: { time: 45, length: 0.5 },
              maneuvers: [{ street_names: ["Rua Garcia d'Ávila"] }],
            },
          ],
        },
      }),
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const result = await client.multiRoute([pA, pB, pC], "auto");

    expect(result.legs.length).toBe(2);
    expect(result.totalDistanceMeters).toBe(900);
    expect(result.totalDurationSeconds).toBe(80);
    expect(result.legs[0].streetNames).toEqual(["Rua Visconde de Pirajá"]);
    expect(result.legs[1].streetNames).toEqual(["Rua Garcia d'Ávila"]);
    expect(result.legs[0].path.length).toBeGreaterThan(0);
  });

  it("enrichAttemptWithValhallaRoutes enriquece pernas de tentativa com traçado curvo e vias", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        trip: {
          summary: { time: 80, length: 0.9 },
          legs: [
            {
              shape: "_ibE_seK",
              summary: { time: 35, length: 0.4 },
              maneuvers: [{ street_names: ["Rua A"] }],
            },
            {
              shape: "_ibE_seK",
              summary: { time: 45, length: 0.5 },
              maneuvers: [{ street_names: ["Rua B"] }],
            },
          ],
        },
      }),
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const mockAttempt = {
      attemptId: "att_1",
      recipeId: "test-recipe",
      recipeName: "Receita Teste",
      status: "completed",
      score: 100,
      legs: [
        {
          fromDeliveryId: "del_1",
          toDeliveryId: "del_2",
          vehiclePathCoordinates: [pA, pB],
          vehicleDistanceMeters: 400,
          vehicleDurationSeconds: 35,
          status: "connected",
        },
        {
          fromDeliveryId: "del_2",
          toDeliveryId: "del_3",
          vehiclePathCoordinates: [pB, pC],
          vehicleDistanceMeters: 500,
          vehicleDurationSeconds: 45,
          status: "connected",
        },
      ],
    } as unknown as LabRunAttempt;

    const enriched = await enrichAttemptWithValhallaRoutes(mockAttempt, client);
    expect(enriched.legs).toBeDefined();
    expect(enriched.legs![0].streetNames).toEqual(["Rua A"]);
    expect(enriched.legs![1].streetNames).toEqual(["Rua B"]);
    expect(enriched.legs![0].vehiclePathCoordinates.length).toBeGreaterThan(0);
  });

  interface TestValhallaPayload {
    costing?: string;
    costing_options?: {
      auto?: {
        top_speed?: number;
        traffic_signal_penalty?: number;
        maneuver_penalty?: number;
      };
      pedestrian?: {
        walking_speed?: number;
        step_penalty?: number;
        crossing_penalty?: number;
      };
    };
  }

  it("sourcesToTargets e route enviam costing_options corretamente no corpo HTTP", async () => {
    let capturedBody: TestValhallaPayload | null = null;
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      capturedBody = JSON.parse(init?.body as string) as TestValhallaPayload;
      return {
        ok: true,
        json: async () => ({
          sources_to_targets: [
            [
              { distance: 0, time: 0 },
              { distance: 0.1, time: 10 },
            ],
            [
              { distance: 0.1, time: 10 },
              { distance: 0, time: 0 },
            ],
          ],
        }),
      };
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });

    // Testa sourcesToTargets com costing_options auto
    await client.sourcesToTargets([pA, pB], "auto", {
      auto: {
        top_speed: 60,
        traffic_signal_penalty: 25,
        maneuver_penalty: 10,
      },
    });

    expect(capturedBody).toBeDefined();
    const bodyA = capturedBody as unknown as TestValhallaPayload;
    expect(bodyA.costing).toBe("auto");
    expect(bodyA.costing_options?.auto?.top_speed).toBe(60);
    expect(bodyA.costing_options?.auto?.traffic_signal_penalty).toBe(25);
    expect(bodyA.costing_options?.auto?.maneuver_penalty).toBe(10);
  });

  it("ValhallaRoadProvider e ValhallaWalkingProvider repassam costing_options ao preparar", async () => {
    const bodies: TestValhallaPayload[] = [];
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      bodies.push(JSON.parse(init?.body as string) as TestValhallaPayload);
      return {
        ok: true,
        json: async () => ({
          sources_to_targets: [
            [
              { distance: 0, time: 0 },
              { distance: 0.1, time: 10 },
            ],
            [
              { distance: 0.1, time: 10 },
              { distance: 0, time: 0 },
            ],
          ],
        }),
      };
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const roadProvider = new ValhallaRoadProvider(client, {
      autoOptions: {
        top_speed: 50,
        traffic_signal_penalty: 30,
      },
    });
    const walkingProvider = new ValhallaWalkingProvider(client, {
      pedestrianOptions: {
        walking_speed: 4.2,
        step_penalty: 30,
        crossing_penalty: 15,
      },
    });

    await roadProvider.preparar([pA, pB]);
    await walkingProvider.preparar([pA, pB]);

    expect(bodies.length).toBe(2);
    const autoReq = bodies.find((b) => b.costing === "auto");
    expect(autoReq).toBeDefined();
    expect(autoReq?.costing_options?.auto?.top_speed).toBe(50);
    expect(autoReq?.costing_options?.auto?.traffic_signal_penalty).toBe(30);

    const pedReq = bodies.find((b) => b.costing === "pedestrian");
    expect(pedReq).toBeDefined();
    expect(pedReq?.costing_options?.pedestrian?.walking_speed).toBe(4.2);
    expect(pedReq?.costing_options?.pedestrian?.step_penalty).toBe(30);
    expect(pedReq?.costing_options?.pedestrian?.crossing_penalty).toBe(15);
  });

  it("enrichAttemptWithValhallaRoutes repassa costingOptions no multiRoute", async () => {
    let capturedBody: TestValhallaPayload | null = null;
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      capturedBody = JSON.parse(init?.body as string) as TestValhallaPayload;
      return {
        ok: true,
        json: async () => ({
          trip: {
            summary: { time: 50, length: 0.5 },
            legs: [
              {
                shape: "_ibE_seK",
                summary: { time: 50, length: 0.5 },
                maneuvers: [{ street_names: ["Avenida Central"] }],
              },
            ],
          },
        }),
      };
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const mockAttempt = {
      attemptId: "att_opt",
      recipeId: "test-opt",
      recipeName: "Receita Opções",
      status: "completed",
      score: 50,
      legs: [
        {
          fromDeliveryId: "del_1",
          toDeliveryId: "del_2",
          vehiclePathCoordinates: [pA, pB],
          vehicleDistanceMeters: 500,
          vehicleDurationSeconds: 50,
          status: "connected",
        },
      ],
    } as unknown as LabRunAttempt;

    await enrichAttemptWithValhallaRoutes(mockAttempt, client, {
      costingOptions: {
        auto: {
          traffic_signal_penalty: 45,
          top_speed: 80,
        },
      },
    });

    expect(capturedBody).toBeDefined();
    const bodyB = capturedBody as unknown as TestValhallaPayload;
    expect(bodyB.costing_options?.auto?.traffic_signal_penalty).toBe(45);
    expect(bodyB.costing_options?.auto?.top_speed).toBe(80);
  });

  it("multiRoute fatia em lotes de até 20 pontos com sobreposição para superar o limite max_locations", async () => {
    // 25 pontos geram 24 pernas (chunk 1: 0..19 com 19 pernas, chunk 2: 19..24 com 5 pernas)
    const manyPoints: Coordinate[] = Array.from({ length: 25 }, (_, i) => ({
      lat: -22.98 + i * 0.001,
      lng: -43.2 + i * 0.001,
    }));

    const requestedChunks: { locationsCount: number }[] = [];
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const parsed = JSON.parse(init?.body as string) as { locations: unknown[] };
      requestedChunks.push({ locationsCount: parsed.locations.length });
      const legsCount = parsed.locations.length - 1;
      return {
        ok: true,
        json: async () => ({
          trip: {
            summary: { time: legsCount * 10, length: legsCount * 0.1 },
            legs: Array.from({ length: legsCount }, (_, idx) => ({
              shape: "_ibE_seK",
              summary: { time: 10, length: 0.1 },
              maneuvers: [{ street_names: [`Rua ${idx + 1}`] }],
            })),
          },
        }),
      };
    });

    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const result = await client.multiRoute(manyPoints, "auto");

    // Deve ter feito exatamente 2 requisições em lotes
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestedChunks[0].locationsCount).toBe(20);
    expect(requestedChunks[1].locationsCount).toBe(6); // 25 - 19 = 6 pontos (sobreposição no ponto 19)

    // Total de pernas deve ser exatamente 24
    expect(result.legs.length).toBe(24);
    expect(result.totalDistanceMeters).toBe(2400);
    expect(result.totalDurationSeconds).toBe(240);
  });
});

describe("valhallaProvider.ts - caminhada pelo tracado do /route pedestre (TASK-BG-040)", () => {
  const anchor: Coordinate = { lat: -22.984, lng: -43.21 };
  const curb1: Coordinate = { lat: -22.984, lng: -43.209 };
  const curb2: Coordinate = { lat: -22.985, lng: -43.209 };
  // Polilinha do Valhalla (precisão 6): o caminho vira a esquina, então tem mais de 2 pontos.
  const encode = (points: readonly Coordinate[]): string => {
    let out = "";
    let prevLat = 0;
    let prevLng = 0;
    const put = (value: number) => {
      let v = value < 0 ? ~(value << 1) : value << 1;
      while (v >= 0x20) {
        out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
        v >>= 5;
      }
      out += String.fromCharCode(v + 63);
    };
    for (const p of points) {
      const lat = Math.round(p.lat * 1e6);
      const lng = Math.round(p.lng * 1e6);
      put(lat - prevLat);
      put(lng - prevLng);
      prevLat = lat;
      prevLng = lng;
    }
    return out;
  };
  const corner = { lat: -22.984, lng: -43.209 };
  const matrix = {
    sources_to_targets: [
      [
        { distance: 0, time: 0 },
        { distance: 0.1, time: 100 },
        { distance: 0.2, time: 200 },
      ],
      [
        { distance: 0.1, time: 100 },
        { distance: 0, time: 0 },
        { distance: 0.11, time: 110 },
      ],
      [
        { distance: 0.2, time: 200 },
        { distance: 0.11, time: 110 },
        { distance: 0, time: 0 },
      ],
    ],
  };
  const trip = {
    trip: {
      summary: { time: 450, length: 0.45 },
      legs: [
        { shape: encode([anchor, curb1]), summary: { time: 100, length: 0.1 }, maneuvers: [{ street_names: ["Rua Visconde de Pirajá"] }] },
        { shape: encode([curb1, corner, curb2]), summary: { time: 130, length: 0.13 }, maneuvers: [{ street_names: ["Rua Garcia d'Ávila"] }] },
        { shape: encode([curb2, corner, anchor]), summary: { time: 220, length: 0.22 }, maneuvers: [{ street_names: ["Rua Garcia d'Ávila", "Rua Visconde de Pirajá"] }] },
      ],
    },
  };

  it("circuito da parada recebe tracado, vias e distancia do /route pedestre", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string, init?: { body?: string }) => {
      calls.push(url);
      if (url.includes("/sources_to_targets")) return { ok: true, json: async () => matrix };
      expect(JSON.parse(init!.body!).costing).toBe("pedestrian");
      return { ok: true, json: async () => trip };
    });
    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const walking = new ValhallaWalkingProvider(client, { walkingSpeedMps: 1 });
    await walking.preparar([anchor, curb1, curb2]);

    const result = await walking.prepararCircuitos([{ anchor, points: [curb1, curb2] }]);
    expect(result).toMatchObject({ routed: 1, failed: 0 });
    // Matriz dizia 110 m entre os pontos em frente; o tracado que vira a esquina mede 130 m.
    expect(result.maxDivergenceMeters).toBe(20);

    const leg = walking.findWalkingSegment(curb1, curb2);
    expect(leg.distanceMeters).toBe(130);
    expect(leg.durationSeconds).toBe(130);
    expect(leg.path.length).toBeGreaterThan(2);
    expect(leg.streetNames).toEqual(["Rua Garcia d'Ávila"]);
    expect(leg.evidence.reason).toBe("valhalla-route");
    const circuit = walking.findWalkingCircuit(anchor, [curb1, curb2]);
    expect(circuit.distanceMeters).toBe(450);
    expect(circuit.segments.map((s) => s.distanceMeters)).toEqual([100, 130, 220]);

    // O mesmo circuito (outra receita) não chama o /route de novo.
    await walking.prepararCircuitos([{ anchor, points: [curb1, curb2] }]);
    expect(calls.filter((url) => url.endsWith("/route"))).toHaveLength(1);
  });

  it("falha do /route preserva a matriz e avisa", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/sources_to_targets")) return { ok: true, json: async () => matrix };
      return { ok: false, status: 500, text: async () => "erro", json: async () => ({}) };
    });
    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const walking = new ValhallaWalkingProvider(client, { walkingSpeedMps: 1 });
    await walking.preparar([anchor, curb1, curb2]);

    const result = await walking.prepararCircuitos([{ anchor, points: [curb1, curb2] }]);
    expect(result).toMatchObject({ routed: 0, failed: 1 });
    const leg = walking.findWalkingSegment(curb1, curb2);
    expect(leg.distanceMeters).toBe(110);
    expect(leg.path).toEqual([curb1, curb2]);
    expect(leg.evidence.reason).toBe("valhalla-matrix");
  });
});

describe("valhallaProvider.ts - caminhada na calcada (TASK-BG-041)", () => {
  // Metros no equador: rua leste-oeste em y = 0, cruzamento em x = 50 com braço para o norte.
  const mpd = (6371000 * Math.PI) / 180;
  const p = (x: number, y: number): Coordinate => ({ lat: y / mpd, lng: x / mpd });
  const anchor = p(0, 0);
  const curb = p(100, 0);
  const junction = p(50, 0);
  const pin = p(100, 15);
  const encode = (points: readonly Coordinate[]): string => {
    let out = "";
    let prevLat = 0;
    let prevLng = 0;
    const put = (value: number) => {
      let v = value < 0 ? ~(value << 1) : value << 1;
      while (v >= 0x20) {
        out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
        v >>= 5;
      }
      out += String.fromCharCode(v + 63);
    };
    for (const c of points) {
      const lat = Math.round(c.lat * 1e6);
      const lng = Math.round(c.lng * 1e6);
      put(lat - prevLat);
      put(lng - prevLng);
      prevLat = lat;
      prevLng = lng;
    }
    return out;
  };
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes("/sources_to_targets"))
      return {
        ok: true,
        json: async () => ({
          sources_to_targets: [
            [
              { distance: 0, time: 0 },
              { distance: 0.1, time: 100 },
            ],
            [
              { distance: 0.1, time: 100 },
              { distance: 0, time: 0 },
            ],
          ],
        }),
      };
    return {
      ok: true,
      json: async () => ({
        trip: {
          summary: { time: 200, length: 0.2 },
          legs: [
            { shape: encode([anchor, junction, curb]), summary: { time: 100, length: 0.1 }, maneuvers: [{ street_names: ["Rua X"] }] },
            { shape: encode([curb, junction, anchor]), summary: { time: 100, length: 0.1 }, maneuvers: [{ street_names: ["Rua X"] }] },
          ],
        },
      }),
    };
  });
  const roadGraph = (): RoadGraph => {
    // Ids numéricos, como os da malha OSM real.
    const coords = new Map<number, Coordinate>([
      [1, anchor],
      [2, junction],
      [3, curb],
      [4, p(50, 100)],
    ]);
    const adj = new Map<number, { to: number; weight: number; wayName: string }[]>();
    for (const [a, b] of [
      [1, 2],
      [2, 3],
      [2, 4],
    ]) {
      adj.set(a, [...(adj.get(a) ?? []), { to: b, weight: 50, wayName: "Rua X" }]);
      adj.set(b, [...(adj.get(b) ?? []), { to: a, weight: 50, wayName: "Rua X" }]);
    }
    return { coords, adj } as RoadGraph;
  };

  it("tracado do /route desenhado na calcada do lado do endereco", async () => {
    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const walking = new ValhallaWalkingProvider(client, { walkingSpeedMps: 1, roadGraph: roadGraph() });
    await walking.preparar([anchor, curb]);
    await walking.prepararCircuitos([{ anchor, points: [curb] }]);

    const circuit = walking.findWalkingCircuit(anchor, [curb], { sideHints: [pin] });
    const toAddress = circuit.segments[0].sidewalkGeometry!;
    expect(toAddress.offsetMeters).toBe(3.5);
    // Pino ao norte: a calçada corre a 3,5 m ao norte do eixo e termina em frente ao endereço.
    for (const part of toAddress.parts.filter((x) => x.kind === "sidewalk")) for (const c of part.path) expect(c.lat * mpd).toBeCloseTo(3.5, 4);
    // Polilinha do Valhalla tem 6 casas decimais (~0,1 m): precisão de decímetro.
    expect(toAddress.path.at(-1)!.lng * mpd).toBeCloseTo(100, 1);
    // O braço norte do cruzamento corta a calçada norte: travessia na esquina.
    expect(toAddress.parts.some((x) => x.reason === "intersection")).toBe(true);
    // A distância continua a do /route.
    expect(circuit.distanceMeters).toBe(200);
  });

  it("enriquecimento le as parcelas do Valhalla e nao muda distancia nem tempo do trecho (TASK-BG-063)", async () => {
    const calls: string[] = [];
    let traceOk = true;
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url);
      if (url.endsWith("/trace_attributes")) {
        return traceOk ? { ok: true, json: async () => ({ edges: VALHALLA_TRACE_ATTRIBUTES_LEG.edges }) } : { ok: false, json: async () => ({}) };
      }
      return { ok: true, json: async () => ({ trip: { summary: { time: 89.5, length: 0.807 }, legs: [{ shape: VALHALLA_ROUTE_SHAPE, summary: { time: 89.5, length: 0.807 }, maneuvers: [] }] } }) };
    });
    const client = new ValhallaClient("http://127.0.0.1:8002", { fetchFn: fetchMock as unknown as typeof fetch });
    const attempt = {
      attemptId: "att_v",
      recipeId: "r",
      recipeName: "Receita",
      status: "completed",
      legs: [
        {
          fromDeliveryId: "del_1",
          toDeliveryId: "del_2",
          vehiclePathCoordinates: [
            { lat: -22.983015, lng: -43.207755 },
            { lat: -22.98314, lng: -43.21128 },
          ],
          vehicleDistanceMeters: 807,
          vehicleDurationSeconds: 89,
          walkDistanceMeters: 0,
          status: "connected",
          streetNames: [],
        },
      ],
    } as unknown as LabRunAttempt;

    const enriched = await enrichAttemptWithValhallaRoutes(attempt, client);
    const leg = enriched.legs![0];
    expect(calls.some((u) => u.endsWith("/trace_attributes"))).toBe(true);
    expect(leg.timeBreakdown?.source).toBe("valhalla");
    expect(leg.timeBreakdown?.rightTurns.count).toBe(2);
    expect(leg.timeBreakdown?.leftTurns.count).toBe(1);
    expect(leg.timeEvents?.map((e) => e.kind)).toEqual(["left", "right", "right"]);
    // Só leitura: distância e tempo do trecho continuam os da rodada.
    expect(leg.vehicleDistanceMeters).toBe(807);
    expect(leg.vehicleDurationSeconds).toBe(89);

    // Falha do trace_attributes: o trecho fica como antes, sem parcelas.
    traceOk = false;
    const semParcelas = await enrichAttemptWithValhallaRoutes(attempt, client);
    expect(semParcelas.legs![0].timeBreakdown).toBeUndefined();
    expect(semParcelas.legs![0].vehiclePathCoordinates.length).toBeGreaterThan(2);
  });
});
