/**
 * browser/hooks/useLabStorage.ts - Hook React para persistência reativa no IndexedDB do laboratório.
 *
 * Provê métodos de consulta, salvamento e exclusão de rodadas e cenários no banco dedicado
 * 'eu-roteirizo-routing-lab', mantendo total isolamento dos bancos de dados do produto.
 */

import { useState, useCallback, useEffect } from "react";
import type { LabRunManifest } from "../../core/manifest";
import { listLabRuns, saveLabRun, deleteLabRun, isStorageQuotaExceeded } from "../storage";

export interface UseLabStorageReturn {
  readonly savedRuns: readonly LabRunManifest[];
  readonly isLoading: boolean;
  readonly isQuotaExceeded: boolean;
  readonly refreshRuns: () => Promise<void>;
  readonly persistRun: (manifest: LabRunManifest) => Promise<void>;
  readonly removeRun: (runId: string) => Promise<void>;
}

export function useLabStorage(): UseLabStorageReturn {
  const [savedRuns, setSavedRuns] = useState<readonly LabRunManifest[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);

  const refreshRuns = useCallback(async () => {
    setIsLoading(true);
    try {
      const runs = await listLabRuns();
      setSavedRuns(runs);
      setIsQuotaExceeded(isStorageQuotaExceeded());
    } catch {
      // Ignora falhas temporárias mantendo lista anterior
    } finally {
      setIsLoading(false);
    }
  }, []);

  const persistRun = useCallback(
    async (manifest: LabRunManifest) => {
      await saveLabRun(manifest);
      await refreshRuns();
    },
    [refreshRuns]
  );

  const removeRun = useCallback(
    async (runId: string) => {
      await deleteLabRun(runId);
      await refreshRuns();
    },
    [refreshRuns]
  );

  useEffect(() => {
    void refreshRuns();
  }, [refreshRuns]);

  return {
    savedRuns,
    isLoading,
    isQuotaExceeded,
    refreshRuns,
    persistRun,
    removeRun,
  };
}
