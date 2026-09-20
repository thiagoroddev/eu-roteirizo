/**
 * browser/entry.tsx - Ponto de entrada do módulo do laboratório no shell da aplicação.
 *
 * Implementa o contrato OptionalFeatureRegistration, permitindo que a aplicação
 * plugue a aba e a rota do laboratório de forma desacoplada quando rodando sob Vite mode "laboratory".
 */

import { createElement } from "react";
import type { OptionalFeatureRegistration, OptionalShellTab, OptionalShellRoute } from "@/components/shell/optionalFeatures";
import { FlaskConical } from "lucide-react";
import { LaboratoryPage } from "./LaboratoryPage";

export const laboratoryFeatures: OptionalFeatureRegistration = {
  getOptionalTabs(): readonly OptionalShellTab[] {
    return [
      {
        to: "/laboratorio",
        label: "Laboratório",
        icon: FlaskConical,
        end: false,
      },
    ];
  },

  getOptionalRoutes(): readonly OptionalShellRoute[] {
    return [
      {
        path: "/laboratorio",
        element: createElement(LaboratoryPage),
        layout: "shell",
      },
    ];
  },
};

export const optionalFeatures = laboratoryFeatures;
export default laboratoryFeatures;
