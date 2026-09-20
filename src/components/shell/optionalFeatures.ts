import type { ComponentType, ReactElement } from "react";

export interface OptionalShellTab {
  readonly to: string;
  readonly label: string;
  readonly icon: ComponentType<{ className?: string }>;
  readonly end?: boolean;
}

export interface OptionalShellRoute {
  readonly path: string;
  readonly element: ReactElement;
  readonly layout?: "shell" | "focus";
}

export interface OptionalFeatureRegistration {
  getOptionalTabs(): readonly OptionalShellTab[];
  getOptionalRoutes(): readonly OptionalShellRoute[];
}
