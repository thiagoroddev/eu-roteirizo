import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkMatrixEquivalence, checkPackageConservation, checkRouteIntegrity, classifySingleFixedEndpointCase, runInjectedPackageLoss } from "./campaignProperties";
import { makePackageConservationCase } from "./campaignCases";

const counts = fc.array(fc.integer({ min: 1, max: 5 }), { minLength: 1, maxLength: 8 });
const uniqueValues = fc.uniqueArray(fc.integer({ min: 0, max: 100 }), { minLength: 1, maxLength: 8 });
const matrixValues = fc.uniqueArray(fc.integer({ min: 0, max: 100 }), { minLength: 2, maxLength: 5 });

describe("campanhas geradas do routing-lab", () => {
  it("conserva ocorrências de pacotes e trata endereço rua+número agregado como normal", () => {
    fc.assert(
      fc.property(counts, (perAddress) => checkPackageConservation(perAddress).passed),
      { seed: 750075, numRuns: 100 }
    );
    const normal = makePackageConservationCase([3, 2]);
    expect(normal.scenario.deliveries).toHaveLength(2);
    expect(normal.scenario.deliveries.flatMap((delivery) => delivery.packages)).toHaveLength(5);
    expect(normal.scenario.deliveries[0].packages[0].addressRaw).toMatch(/Rua Sintética/);
  });

  it("confere permutações e detecta perda/duplicação por oráculo de identidade independente", () => {
    fc.assert(
      fc.property(uniqueValues, (values) => checkRouteIntegrity(values).passed),
      { seed: 750076, numRuns: 100 }
    );
  });

  it("mantém equivalência sync/async/cache e metamorfismo por renomeação bijetiva de IDs", async () => {
    await fc.assert(
      fc.asyncProperty(matrixValues, async (values) => (await checkMatrixEquivalence(values)).passed),
      { seed: 750077, numRuns: 60 }
    );
  });

  it("registra o falso positivo do auditor com controle aceito pelo validador independente", () => {
    const finding = classifySingleFixedEndpointCase();
    expect(finding.classification).toBe("auditor-false-positive");
    expect(finding.auditCode).toBe("leg-sequence-mismatch");
    expect(finding.independentValid).toBe(true);
    expect(finding.controlHasFinding).toBe(false);
  });

  it("injeta perda de pacote, reduz o contraexemplo e reproduz seed/caminho", () => {
    const result = runInjectedPackageLoss(750078);
    expect(result.failed).toBe(true);
    expect(result.replayed).toBe(true);
    expect(result.numShrinks).toBeGreaterThan(0);
    expect(result.counterexample).toBeDefined();
    expect(result.path).toBeTypeOf("string");
  });
});
