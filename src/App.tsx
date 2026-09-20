/**
 * App - route table of the app shell (ADR-003).
 *
 * Two layouts (fluxo §11, rev. 26/06):
 * - AppShell: top-level tabs — HOME (`/`, upload) and Rotas (`/rotas`, saved).
 * - FocusShell: focus screens WITHOUT the bottom nav — the Sumário and map
 *   screens plug their routes under it with TASK-RF-022.
 *
 * The router itself (BrowserRouter) is provided by main.tsx; hosting is
 * Cloudflare Pages with an SPA fallback (public/_redirects) — see ADR-003.
 */

import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell, FocusShell } from "./components/shell/AppShell";
import { DeliverySettingsProvider } from "./contexts/DeliverySettingsContext";
import { optionalFeatures } from "@shell-optional-features";
import HomePage from "./pages/HomePage";
import RoutesPage from "./pages/RoutesPage";
import SummaryPage from "./pages/SummaryPage";
import MapPage from "./pages/MapPage";

function App() {
  const optionalRoutes = optionalFeatures.getOptionalRoutes();
  const shellRoutes = optionalRoutes.filter((r) => r.layout !== "focus");
  const focusRoutes = optionalRoutes.filter((r) => r.layout === "focus");

  return (
    // Global delivery-time preference (RF-007.2) — the ⚙️ (AppHeader) edits it,
    // the estimate screens read it; wraps both shells so it's shared app-wide.
    <DeliverySettingsProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/rotas" element={<RoutesPage />} />
          {shellRoutes.map((r) => (
            <Route key={r.path} path={r.path} element={r.element} />
          ))}
        </Route>
        {/* Focus screens (no bottom nav — fluxo §11): Sumário and the map. */}
        <Route element={<FocusShell />}>
          <Route path="/sumario" element={<SummaryPage />} />
          <Route path="/mapa" element={<MapPage />} />
          {focusRoutes.map((r) => (
            <Route key={r.path} path={r.path} element={r.element} />
          ))}
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </DeliverySettingsProvider>
  );
}

export default App;
