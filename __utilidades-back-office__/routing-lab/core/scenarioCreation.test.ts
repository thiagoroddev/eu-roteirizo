import { describe, expect, it } from "vitest";
import { createScenarioFromPoints, type CreationPoint } from "./scenarioCreation";
const base = { id: "custom_test", title: "Teste", importedAt: "2026-01-01T00:00:00Z" };
const at = { lat: -22.98, lng: -43.2 };
const point = (address: string, extra: Partial<CreationPoint> = {}): CreationPoint => ({ ...at, address, ...extra });
describe("shared creation", () => {
  it("characterizes residential/commercial defaults and title fallback", () => {
    const s = createScenarioFromPoints({ ...base, title: " ", points: [point("sem número"), point("Rua Loja, 2, Loja 4", { locationType: "COMMERCIAL" })] });
    expect(s.title).toBe("Romaneio Criado (2 paradas)");
    expect(s.importedOrder).toEqual(["del_1", "del_2"]);
    expect(s.deliveries[0].packages[0]).toEqual({
      id: "pkg_created_1",
      trackingNumber: "BRCR0000001",
      sequence: 1,
      addressRaw: "Rua Residencial 1, 1, Apto 10",
      locationType: "HOME",
      originalIndex: 1,
    });
    expect(s.deliveries[1].packages[0].locationType).toBe("OFFICE");
    expect(s.deliveries[1].notes).toBe("Loja 2");
  });
  it("groups normalized street+number; keeps complements/packages and selects canonical pin", () => {
    const input = [
      point("Rua Alfa, 10, Apto 1"),
      point("R. ÁLFA, 10, Loja 2", {
        lat: at.lat + 0.001,
        packages: [
          { id: "second_a", addressRaw: "Rua Alfa, 10, Loja 2", locationType: "OFFICE" },
          { id: "second_b", addressRaw: "Rua Alfa, 10, Apto 3", locationType: "HOME" },
        ],
      }),
    ];
    const s = createScenarioFromPoints({ ...base, points: input });
    expect(s.deliveries).toHaveLength(1);
    expect(s.deliveries[0].coordinate.lat).toBe(at.lat + 0.001);
    expect(s.deliveries[0].packages.map((p) => p.id)).toEqual(["pkg_created_1", "second_a", "second_b"]);
    expect(input[0].packages).toBeUndefined();
  });
  it("does not merge different streets at identical coordinates and building number", () => {
    const s = createScenarioFromPoints({ ...base, points: [point("Rua Alfa, 10"), point("Rua Beta, 10")] });
    expect(s.deliveries).toHaveLength(2);
    expect(s.deliveries.map((d) => d.coordinate)).toEqual([at, at]);
  });
  it.each([{ lat: NaN }, { lat: 91 }, { lng: Infinity }, { lng: -181 }, { lat: "-22.98" }])("rejects invalid coordinates without coercion: %j", (invalid) => {
    expect(() => createScenarioFromPoints({ ...base, points: [point("Rua Alfa, 1", invalid as unknown as Partial<CreationPoint>)] })).toThrow(/latitude/);
  });
  it("rejects a package ID that canonical normalization would trim", () => {
    expect(() => createScenarioFromPoints({ ...base, points: [point("Rua Alfa, 1", { packages: [{ id: " spaced " }] })] })).toThrow(/pacote/);
  });
  it("rejects conflicting IDs, packages across buildings, access and fixed endpoints", () => {
    expect(() => createScenarioFromPoints({ ...base, points: [point("Rua Alfa, 1", { pointId: "p" }), point("Rua Beta, 1", { pointId: "p" })] })).toThrow(/PointId/);
    expect(() => createScenarioFromPoints({ ...base, points: [point("Rua Alfa, 1", { packages: [{ id: "p" }, { id: "p" }] })] })).toThrow(/pacote/);
    expect(() =>
      createScenarioFromPoints({
        ...base,
        points: [
          point("Rua Alfa, 1", {
            packages: [
              { id: "p", addressRaw: "Rua Alfa, 1" },
              { id: "q", addressRaw: "Rua Beta, 1" },
            ],
          }),
        ],
      })
    ).toThrow(/endereços diferentes/);
    expect(() => createScenarioFromPoints({ ...base, points: [point("Rua Alfa, 1"), point("Rua Alfa, 1", { estimatedAccessMeters: 10 })] })).toThrow(/conflitantes/);
    expect(() => createScenarioFromPoints({ ...base, points: [point("Rua Alfa, 1", { estimatedAccessMeters: Infinity })] })).toThrow(/Acesso/);
    expect(() => createScenarioFromPoints({ ...base, points: [point("Rua Alfa, 1")], endpoints: { start: { kind: "fixedDelivery", deliveryId: "del_missing" }, end: { kind: "free" } } })).toThrow(
      /inexistente/
    );
  });
});
