import { describe, it, expect } from "vitest";
import { optionalFeatures } from "./emptyOptionalFeatures";

describe("src/components/shell/optionalFeatures.ts - Contrato Neutro", () => {
  it("emptyOptionalFeatures retorna zero abas e zero rotas adicionais por padrao", () => {
    expect(optionalFeatures.getOptionalTabs()).toEqual([]);
    expect(optionalFeatures.getOptionalRoutes()).toEqual([]);
  });

  it("permite iteracao segura sem lancar excecoes", () => {
    const tabs = optionalFeatures.getOptionalTabs();
    const routes = optionalFeatures.getOptionalRoutes();

    expect(tabs.length).toBe(0);
    expect(routes.length).toBe(0);
  });
});
