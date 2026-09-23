/**
 * browser/hooks/useLabStorage.ts - Hook React para persistência reativa no IndexedDB do laboratório.
 *
 * Provê métodos de consulta, salvamento e exclusão de rodadas e cenários no banco dedicado
 * 'eu-roteirizo-routing-lab', mantendo total isolamento dos bancos de dados do produto.
 */

import { useState, useCallback, useEffect, useRef } from "react";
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
  const isMountedRef = useRef(true);
  const [savedRuns, setSavedRuns] = useState<readonly LabRunManifest[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshRuns = useCallback(async () => {
    if (!isMountedRef.current) return;
    setIsLoading(true);
    try {
      const runs = await listLabRuns();
      if (!isMountedRef.current) return;
      setSavedRuns(runs);
      setIsQuotaExceeded(isStorageQuotaExceeded());
    } catch {
      // Ignora falhas temporárias mantendo lista anterior
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const persistRun = useCallback(
    async (manifest: LabRunManifest) => {
      await saveLabRun(manifest);
      if (isMountedRef.current) {
        await refreshRuns();
      }
    },
    [refreshRuns]
  );

  const removeRun = useCallback(
    async (runId: string) => {
      await deleteLabRun(runId);
      if (isMountedRef.current) {
        await refreshRuns();
      }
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
