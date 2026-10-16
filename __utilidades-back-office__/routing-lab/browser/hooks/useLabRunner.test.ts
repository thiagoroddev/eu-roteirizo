import { describe, it, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useLabRunner } from "./useLabRunner";
import { createIndividualScenario } from "../../core/scenario";
import { PRESET_VEHICLE_DISTANCE, PRESET_MODELED_TIME } from "../../formulas/presets";
import { computeFormulaFingerprint, type LabRunManifest, type LabRunAttempt } from "../../core/manifest";

describe("browser/hooks/useLabRunner.ts - Hook do Worker", () => {
  const scenario = createIndividualScenario({
    id: "scen_mock",
    title: "Cenário de Teste",
    deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 } }],
  });

  it("inicia em estado idle", () => {
    const { result } = renderHook(() => useLabRunner());
    expect(result.current.status).toBe("idle");
    expect(result.current.manifest).toBeNull();
    expect(result.current.progress).toBeNull();
    expect(result.current.completedAttempts).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("gerencia o ciclo de vida de startRun e respostas do worker", () => {
    let workerPostMessage: (data: unknown) => void = () => {};
    let terminateCalled = false;

    const mockWorker = {
      onmessage: null as ((ev: MessageEvent) => void) | null,
      onerror: null as ((ev: ErrorEvent) => void) | null,
      postMessage: (data: unknown) => {
        workerPostMessage(data);
      },
      terminate: () => {
        terminateCalled = true;
      },
    };

    const workerFactory = () => mockWorker as unknown as Worker;

    const { result } = renderHook(() => useLabRunner({ workerFactory }));

    workerPostMessage = (data: unknown) => {
      const req = data as { type: string; payload: { runId: string } };
      if (req.type === "START_RUN") {
        mockWorker.onmessage?.({
          data: { type: "RUN_STARTED", runId: req.payload.runId },
        } as MessageEvent);

        mockWorker.onmessage?.({
          data: {
            type: "PROGRESS",
            progress: {
              runId: req.payload.runId,
              recipeId: "mock-recipe",
              currentRecipeIndex: 0,
              totalRecipes: 1,
              operationsUsed: 10,
              percentComplete: 50,
            },
          },
        } as MessageEvent);

        const mockManifest: LabRunManifest = {
          runId: req.payload.runId,
          createdAt: new Date().toISOString(),
          status: "completed",
          totalDurationMs: 15,
          commonPreparationMs: 5,
          scenarioFingerprint: "scen_hash",
          roadGraphFingerprint: "graph_hash",
          scenarioName: scenario.title,
          deliveryCount: 1,
          packageCount: 1,
          endpoints: scenario.endpoints,
          formula: PRESET_VEHICLE_DISTANCE,
          attempts: [
            {
              attemptId: "att_1",
              recipeId: "mock-recipe",
              recipeName: "Mock Recipe",
              recipeVersion: "1",
              status: "completed",
              score: 100,
              metrics: {
                vehicleDistanceMeters: 1000,
                vehicleTravelSeconds: 120,
                walkingSeconds: 0,
                serviceSeconds: 0,
                stopOverheadSeconds: 30,
                waitSeconds: 0,
                walkStreetMeters: 0,
                estimatedAccessMeters: 0,
                stopCount: 1,
                deliveryCount: 1,
                packageCount: 1,
                totalModeledTimeSeconds: 150,
              },
              operationsUsed: 10,
              stepsUsed: 1,
              durationMs: 10,
            },
          ],
        };

        mockWorker.onmessage?.({
          data: {
            type: "RUN_COMPLETED",
            manifest: mockManifest,
          },
        } as MessageEvent);
      }
    };

    act(() => {
      result.current.startRun({
        runId: "run_test_001",
        scenario,
        roadGraphFingerprint: "graph_123",
        recipeIds: ["mock-recipe"],
        formula: PRESET_VEHICLE_DISTANCE,
      });
    });

    expect(result.current.status).toBe("completed");
    expect(result.current.manifest).not.toBeNull();
    expect(result.current.manifest?.runId).toBe("run_test_001");
    expect(terminateCalled).toBe(true);
  });

  it("envia mensagem de CANCEL_RUN ao worker e atualiza status para cancelled", () => {
    let lastPostedMessage: unknown = null;

    const mockWorker = {
      onmessage: null as ((ev: MessageEvent) => void) | null,
      onerror: null as ((ev: ErrorEvent) => void) | null,
      postMessage: (data: unknown) => {
        lastPostedMessage = data;
      },
      terminate: vi.fn(),
    };

    const { result } = renderHook(() => useLabRunner({ workerFactory: () => mockWorker as unknown as Worker }));

    act(() => {
      result.current.startRun({
        runId: "run_cancel_001",
        scenario,
        roadGraphFingerprint: "graph_123",
        recipeIds: ["mock-recipe"],
        formula: PRESET_VEHICLE_DISTANCE,
      });
    });

    expect(result.current.status).toBe("running");

    act(() => {
      result.current.cancelRun("Parada solicitada");
    });

    expect(lastPostedMessage).toEqual({
      type: "CANCEL_RUN",
      payload: {
        runId: "run_cancel_001",
        reason: "Parada solicitada",
      },
    });

    const cancelledManifest: LabRunManifest = {
      runId: "run_cancel_001",
      createdAt: new Date().toISOString(),
      status: "cancelled",
      totalDurationMs: 20,
      commonPreparationMs: 5,
      scenarioFingerprint: "scen_hash",
      roadGraphFingerprint: "graph_hash",
      scenarioName: scenario.title,
      deliveryCount: 1,
      packageCount: 1,
      endpoints: scenario.endpoints,
      formula: PRESET_VEHICLE_DISTANCE,
      attempts: [],
    };

    act(() => {
      mockWorker.onmessage?.({
        data: {
          type: "RUN_CANCELLED",
          runId: "run_cancel_001",
          manifest: cancelledManifest,
        },
      } as MessageEvent);
    });

    expect(result.current.status).toBe("cancelled");
    expect(result.current.manifest?.status).toBe("cancelled");
  });

  it("reavalia manifest existente com nova fórmula", () => {
    const { result } = renderHook(() => useLabRunner());

    const initialManifest: LabRunManifest = {
      runId: "run_eval_001",
      createdAt: new Date().toISOString(),
      status: "completed",
      totalDurationMs: 10,
      commonPreparationMs: 2,
      scenarioFingerprint: "scen_hash",
      roadGraphFingerprint: "graph_hash",
      scenarioName: scenario.title,
      deliveryCount: 1,
      packageCount: 1,
      endpoints: scenario.endpoints,
      formula: PRESET_VEHICLE_DISTANCE,
      attempts: [
        {
          attemptId: "att_1",
          recipeId: "r1",
          recipeName: "R1",
          recipeVersion: "1",
          status: "completed",
          score: 5000,
          metrics: {
            vehicleDistanceMeters: 5000,
            vehicleTravelSeconds: 600,
            walkingSeconds: 0,
            serviceSeconds: 0,
            stopOverheadSeconds: 0,
            waitSeconds: 0,
            walkStreetMeters: 0,
            estimatedAccessMeters: 0,
            stopCount: 1,
            deliveryCount: 1,
            packageCount: 1,
            totalModeledTimeSeconds: 600,
          },
          operationsUsed: 5,
          stepsUsed: 1,
          durationMs: 2,
        },
      ],
    };

    act(() => {
      result.current.setManifest(initialManifest);
    });

    expect(result.current.manifest?.formula.id).toBe(PRESET_VEHICLE_DISTANCE.id);

    act(() => {
      result.current.reevaluateRun(PRESET_MODELED_TIME);
    });

    expect(result.current.manifest?.formula.id).toBe(PRESET_MODELED_TIME.id);
    expect(result.current.manifest?.attempts[0].score).toBe(600);
  });

  it("captura erro reportado pelo worker e atualiza status para failed", () => {
    const mockWorker = {
      onmessage: null as ((ev: MessageEvent) => void) | null,
      onerror: null as ((ev: ErrorEvent) => void) | null,
      postMessage: vi.fn(),
      terminate: vi.fn(),
    };

    const { result } = renderHook(() => useLabRunner({ workerFactory: () => mockWorker as unknown as Worker }));

    act(() => {
      result.current.startRun({
        runId: "run_error_001",
        scenario,
        roadGraphFingerprint: "graph_123",
        recipeIds: ["mock-recipe"],
        formula: PRESET_VEHICLE_DISTANCE,
      });
    });

    expect(result.current.status).toBe("running");

    act(() => {
      mockWorker.onmessage?.({
        data: {
          type: "ERROR",
          runId: "run_error_001",
          error: "Falha na memória ou restrição da malha",
        },
      } as MessageEvent);
    });

    expect(result.current.status).toBe("failed");
    expect(result.current.error).toBe("Falha na memória ou restrição da malha");
  });

  // Critério 0: useLabRunner.test.ts > encerra Worker sem resposta e preserva tentativas completas
  it("encerra Worker sem resposta e preserva tentativas completas", () => {
    vi.useFakeTimers();
    try {
      let terminateCalled = false;
      let postMessagePayload: unknown = null;

      const mockWorker = {
        onmessage: null as ((ev: MessageEvent) => void) | null,
        onerror: null as ((ev: ErrorEvent) => void) | null,
        postMessage: (data: unknown) => {
          postMessagePayload = data;
          // Não responde a CANCEL_RUN (simula worker bloqueado em laço síncrono pesado)
        },
        terminate: () => {
          terminateCalled = true;
        },
      };

      const { result } = renderHook(() => useLabRunner({ workerFactory: () => mockWorker as unknown as Worker }));

      act(() => {
        result.current.startRun({
          runId: "run_stuck_worker",
          scenario,
          roadGraphFingerprint: "graph_hash_stuck",
          recipeIds: ["recipe_1"],
          formula: PRESET_VEHICLE_DISTANCE,
        });
      });

      expect(result.current.status).toBe("running");

      // Simula emissão de uma tentativa completada antes de travar
      const completedAttempt: LabRunAttempt = {
        attemptId: "att_partial_1",
        recipeId: "recipe_1",
        recipeName: "Receita 1 Parcial",
        recipeVersion: "1.0",
        status: "completed",
        score: 42,
        metrics: {
          vehicleDistanceMeters: 100,
          vehicleTravelSeconds: 10,
          walkingSeconds: 0,
          serviceSeconds: 0,
          stopOverheadSeconds: 0,
          waitSeconds: 0,
          walkStreetMeters: 0,
          estimatedAccessMeters: 0,
          stopCount: 1,
          deliveryCount: 1,
          packageCount: 1,
          totalModeledTimeSeconds: 10,
        },
        operationsUsed: 15,
        stepsUsed: 1,
        durationMs: 5,
      };

      act(() => {
        mockWorker.onmessage?.({
          data: {
            type: "ATTEMPT_COMPLETED",
            runId: "run_stuck_worker",
            attempt: completedAttempt,
          },
        } as MessageEvent);
      });

      expect(result.current.completedAttempts).toHaveLength(1);

      // Usuário solicita o cancelamento
      act(() => {
        result.current.cancelRun("Cancelamento solicitado");
      });

      expect(postMessagePayload).toEqual({
        type: "CANCEL_RUN",
        payload: {
          runId: "run_stuck_worker",
          reason: "Cancelamento solicitado",
        },
      });

      // Imediatamente (antes de 250ms), o worker ainda não foi terminado
      expect(terminateCalled).toBe(false);
      expect(result.current.status).toBe("running");

      // Avança o temporizador além do limiar de 250ms
      act(() => {
        vi.advanceTimersByTime(260);
      });

      // Barreira 2: terminate foi disparado pelo host
      expect(terminateCalled).toBe(true);
      expect(result.current.status).toBe("cancelled");
      expect(result.current.manifest).not.toBeNull();
      expect(result.current.manifest?.status).toBe("cancelled");
      expect(result.current.manifest?.winningAttemptId).toBeNull();
      // Tentativas acumuladas até o cancelamento foram preservadas no manifesto
      expect(result.current.manifest?.attempts).toHaveLength(1);
      expect(result.current.manifest?.attempts[0].attemptId).toBe("att_partial_1");
    } finally {
      vi.useRealTimers();
    }
  });

  it("motivo que não é texto vira o motivo padrão", () => {
    const posted: unknown[] = [];
    const mockWorker = {
      onmessage: null as ((ev: MessageEvent) => void) | null,
      onerror: null as ((ev: ErrorEvent) => void) | null,
      postMessage: (data: unknown) => {
        // Como o navegador: só dados clonáveis atravessam a fronteira do worker.
        structuredClone(data);
        posted.push(data);
      },
      terminate: vi.fn(),
    };
    const { result } = renderHook(() => useLabRunner({ workerFactory: () => mockWorker as unknown as Worker }));
    act(() => {
      result.current.startRun({ runId: "run_event_reason", scenario, roadGraphFingerprint: "g", recipeIds: ["recipe_1"], formula: PRESET_VEHICLE_DISTANCE });
    });

    // Um evento do DOM, como o que o onClick repassava (TASK-BG-083).
    const clickEvent = new MouseEvent("click") as unknown as string;
    act(() => {
      result.current.cancelRun(clickEvent);
    });

    expect(posted.at(-1)).toEqual({ type: "CANCEL_RUN", payload: { runId: "run_event_reason", reason: "Cancelado pelo usuário" } });
  });

  it("falha ao enviar CANCEL_RUN ainda encerra o worker", () => {
    vi.useFakeTimers();
    try {
      let terminateCalled = false;
      const mockWorker = {
        onmessage: null as ((ev: MessageEvent) => void) | null,
        onerror: null as ((ev: ErrorEvent) => void) | null,
        postMessage: (data: unknown) => {
          if ((data as { type?: string }).type === "CANCEL_RUN") throw new DOMException("could not be cloned", "DataCloneError");
        },
        terminate: () => {
          terminateCalled = true;
        },
      };
      const { result } = renderHook(() => useLabRunner({ workerFactory: () => mockWorker as unknown as Worker }));
      act(() => {
        result.current.startRun({ runId: "run_post_fails", scenario, roadGraphFingerprint: "g", recipeIds: ["recipe_1"], formula: PRESET_VEHICLE_DISTANCE });
      });

      expect(() =>
        act(() => {
          result.current.cancelRun("Cancelamento solicitado");
        })
      ).not.toThrow();
      act(() => {
        vi.advanceTimersByTime(260);
      });

      expect(terminateCalled).toBe(true);
      expect(result.current.status).toBe("cancelled");
    } finally {
      vi.useRealTimers();
    }
  });

  // Critério 1: useLabRunner.test.ts > mensagem tardia não substitui rodada nova
  it("mensagem tardia não substitui rodada nova", () => {
    let currentWorkerInstance = 0;
    const workers: Array<{
      id: number;
      onmessage: ((ev: MessageEvent) => void) | null;
      postMessage: (data: unknown) => void;
      terminate: () => void;
    }> = [];

    const workerFactory = () => {
      const id = ++currentWorkerInstance;
      const worker = {
        id,
        onmessage: null as ((ev: MessageEvent) => void) | null,
        onerror: null as ((ev: ErrorEvent) => void) | null,
        postMessage: vi.fn(),
        terminate: vi.fn(),
      };
      workers.push(worker);
      return worker as unknown as Worker;
    };

    const { result } = renderHook(() => useLabRunner({ workerFactory }));

    // Inicia rodada antiga
    act(() => {
      result.current.startRun({
        runId: "run_old",
        scenario,
        roadGraphFingerprint: "graph_1",
        recipeIds: ["mock-recipe"],
        formula: PRESET_VEHICLE_DISTANCE,
      });
    });

    const oldWorker = workers[0];

    // Inicia rodada nova imediatamente depois
    act(() => {
      result.current.startRun({
        runId: "run_new",
        scenario,
        roadGraphFingerprint: "graph_2",
        recipeIds: ["mock-recipe"],
        formula: PRESET_VEHICLE_DISTANCE,
      });
    });

    expect(result.current.status).toBe("running");

    // Mensagens tardias emitidas pelo worker antigo após a rodada nova ter iniciado
    const lateAttempt: LabRunAttempt = {
      attemptId: "att_old_late",
      recipeId: "mock-recipe",
      recipeName: "Late Attempt",
      recipeVersion: "1",
      status: "completed",
      operationsUsed: 1,
      stepsUsed: 1,
      durationMs: 1,
    };

    const lateManifest: LabRunManifest = {
      runId: "run_old",
      createdAt: new Date().toISOString(),
      status: "completed",
      totalDurationMs: 100,
      commonPreparationMs: 10,
      scenarioFingerprint: "scen_hash_old",
      roadGraphFingerprint: "graph_hash_old",
      scenarioName: scenario.title,
      deliveryCount: 1,
      packageCount: 1,
      endpoints: scenario.endpoints,
      formula: PRESET_VEHICLE_DISTANCE,
      attempts: [lateAttempt],
    };

    act(() => {
      // 1. Mensagem de progresso tardia do run antigo
      oldWorker.onmessage?.({
        data: {
          type: "PROGRESS",
          progress: {
            runId: "run_old",
            recipeId: "mock-recipe",
            currentRecipeIndex: 0,
            totalRecipes: 1,
            operationsUsed: 999,
            percentComplete: 99,
          },
        },
      } as MessageEvent);

      // 2. Mensagem de tentativa completada tardia do run antigo
      oldWorker.onmessage?.({
        data: {
          type: "ATTEMPT_COMPLETED",
          runId: "run_old",
          attempt: lateAttempt,
        },
      } as MessageEvent);

      // 3. Mensagem de RUN_COMPLETED tardia do run antigo
      oldWorker.onmessage?.({
        data: {
          type: "RUN_COMPLETED",
          manifest: lateManifest,
        },
      } as MessageEvent);
    });

    // O hook deve ter ignorado todas as mensagens tardias da rodada anterior
    expect(result.current.status).toBe("running");
    expect(result.current.manifest).toBeNull();
    expect(result.current.completedAttempts).toEqual([]);
    expect(result.current.progress).toBeNull();

    // Quando o worker novo responde, seu resultado é aceito normalmente
    const newWorker = workers[1];
    const newManifest: LabRunManifest = {
      runId: "run_new",
      createdAt: new Date().toISOString(),
      status: "completed",
      totalDurationMs: 50,
      commonPreparationMs: 5,
      scenarioFingerprint: "scen_hash_new",
      roadGraphFingerprint: "graph_hash_new",
      scenarioName: scenario.title,
      deliveryCount: 1,
      packageCount: 1,
      endpoints: scenario.endpoints,
      formula: PRESET_VEHICLE_DISTANCE,
      attempts: [],
    };

    act(() => {
      newWorker.onmessage?.({
        data: {
          type: "RUN_COMPLETED",
          manifest: newManifest,
        },
      } as MessageEvent);
    });

    expect(result.current.status).toBe("completed");
    expect(result.current.manifest?.runId).toBe("run_new");
  });
});

describe("browser/hooks/useLabRunner.ts - referência avaliada (TASK-BG-032)", () => {
  const scenario = createIndividualScenario({
    id: "scen_hook_reference",
    title: "Referência no hook",
    deliveries: [{ pointId: "p1", coordinate: { lat: -22.95, lng: -43.19 }, packages: [{ id: "k1" }] }],
  });
  const reference = {
    routeName: "Humano",
    stops: [{ id: "h", anchor: { position: { lat: -22.9501, lng: -43.1901 } }, deliveryIds: [...scenario.importedOrder], packageCount: 1, kind: "singleton" as const }],
    sequence: [...scenario.importedOrder],
    coverage: {
      plannedDeliveryIds: [...scenario.importedOrder],
      unplannedDeliveryIds: [],
      isComplete: true,
      isPartial: false,
      isEmpty: false,
      universeDeliveryCount: 1,
      plannedDeliveryCount: 1,
      unknownUniverse: false,
    },
  };
  const metrics = {
    vehicleDistanceMeters: 1200,
    vehicleTravelSeconds: 170,
    walkStreetMeters: 40,
    estimatedAccessMeters: 0,
    walkingSeconds: 30,
    serviceSeconds: 120,
    stopOverheadSeconds: 30,
    stopCount: 1,
    deliveryCount: 1,
    packageCount: 1,
    waitSeconds: 0,
    totalModeledTimeSeconds: 350,
  };
  const context = { version: 1 as const, runId: "run_hook", protocolFingerprint: "p", formulaFingerprint: "antiga", deliveries: [{ id: scenario.importedOrder[0], packageIds: ["k1"] }] };
  const attempt = (overrides: Partial<LabRunAttempt>): LabRunAttempt => ({
    attemptId: "a",
    recipeId: "r",
    recipeName: "R",
    recipeVersion: "1",
    status: "completed",
    validity: "valid",
    executionMode: "grouped",
    comparisonContext: context,
    metrics,
    score: 350,
    operationsUsed: 0,
    stepsUsed: 0,
    durationMs: 0,
    ...overrides,
  });
  const fakeWorkers = () => {
    const created: { posted: unknown[]; terminated: boolean; onmessage: ((ev: MessageEvent) => void) | null }[] = [];
    const factory = () => {
      const worker = {
        posted: [] as unknown[],
        terminated: false,
        onmessage: null as ((ev: MessageEvent) => void) | null,
        onerror: null,
        onmessageerror: null,
        postMessage(data: unknown) {
          worker.posted.push(data);
        },
        terminate() {
          worker.terminated = true;
        },
      };
      created.push(worker);
      return worker as unknown as Worker;
    };
    return { created, factory };
  };
  const requestIdOf = (worker: { posted: unknown[] }) => (worker.posted[0] as { type: string; payload: { requestId: string } }).payload.requestId;

  it("avaliação superada não substitui a referência atual", () => {
    const { created, factory } = fakeWorkers();
    const { result } = renderHook(() => useLabRunner({ workerFactory: factory }));
    act(() => result.current.evaluateReference({ scenario, reference, roadGraphFingerprint: "g1", formula: PRESET_MODELED_TIME }));
    act(() => result.current.evaluateReference({ scenario, reference, roadGraphFingerprint: "g2", formula: PRESET_MODELED_TIME }));
    expect(created).toHaveLength(2);
    expect((created[0].posted[0] as { type: string }).type).toBe("EVALUATE_REFERENCE");
    expect(created[0].terminated).toBe(true);
    const [first, second] = created.map(requestIdOf);
    expect(first).not.toBe(second);

    act(() => created[0].onmessage?.({ data: { type: "REFERENCE_EVALUATED", requestId: first, attempt: attempt({ comparisonRole: "reference", score: 1 }) } } as MessageEvent));
    expect(result.current.referenceAttempt).toBeNull();
    expect(result.current.referenceStatus).toBe("evaluating");

    act(() => created[1].onmessage?.({ data: { type: "REFERENCE_EVALUATED", requestId: second, attempt: attempt({ comparisonRole: "reference", score: 2 }) } } as MessageEvent));
    expect(result.current.referenceAttempt?.score).toBe(2);
    expect(result.current.referenceStatus).toBe("ready");

    // Rodada e referência não compartilham Worker.
    act(() => result.current.startRun({ runId: "run_x", scenario, roadGraphFingerprint: "g", recipeIds: ["r"], formula: PRESET_MODELED_TIME }));
    expect(created).toHaveLength(3);
    expect((created[2].posted[0] as { type: string }).type).toBe("START_RUN");

    act(() => result.current.clearReference());
    expect(result.current.referenceAttempt).toBeNull();
    expect(result.current.referenceStatus).toBe("idle");
  });

  it("reevaluateRun sem Worker usa reEvaluateRunManifest e reescora a avulsa", () => {
    const { created, factory } = fakeWorkers();
    const { result } = renderHook(() => useLabRunner({ workerFactory: factory }));
    act(() => result.current.evaluateReference({ scenario, reference, roadGraphFingerprint: "g", formula: PRESET_MODELED_TIME }));
    act(() =>
      created[0].onmessage?.({
        data: { type: "REFERENCE_EVALUATED", requestId: requestIdOf(created[0]), attempt: attempt({ comparisonRole: "reference", comparisonContext: { ...context, runId: "avulsa" } }) },
      } as MessageEvent)
    );

    // Sem manifesto, a fórmula nova ainda reescora a referência avulsa.
    act(() => result.current.reevaluateRun(PRESET_VEHICLE_DISTANCE));
    expect(result.current.referenceAttempt?.score).toBe(1200);

    const manifest = {
      runId: "run_hook",
      createdAt: new Date().toISOString(),
      status: "completed",
      totalDurationMs: 1,
      commonPreparationMs: 0,
      scenarioFingerprint: "s",
      roadGraphFingerprint: "g",
      scenarioName: scenario.title,
      deliveryCount: 1,
      packageCount: 1,
      endpoints: scenario.endpoints,
      formula: PRESET_MODELED_TIME,
      attempts: [attempt({ comparisonRole: "candidate" })],
    } as LabRunManifest;
    act(() => result.current.setManifest(manifest));
    act(() => result.current.reevaluateRun(PRESET_MODELED_TIME));
    expect(result.current.manifest?.attempts[0].comparisonContext?.formulaFingerprint).toBe(computeFormulaFingerprint(PRESET_MODELED_TIME));
    expect(result.current.manifest?.winnersByCohort).toBeDefined();
  });
});
