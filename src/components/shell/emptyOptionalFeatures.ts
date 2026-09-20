import type { OptionalFeatureRegistration, OptionalShellRoute, OptionalShellTab } from "./optionalFeatures";

export const optionalFeatures: OptionalFeatureRegistration = {
  getOptionalTabs(): readonly OptionalShellTab[] {
    return [];
  },
  getOptionalRoutes(): readonly OptionalShellRoute[] {
    return [];
  },
};

export default optionalFeatures;
