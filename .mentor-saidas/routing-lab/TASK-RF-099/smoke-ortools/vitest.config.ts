import { defineConfig } from "vitest/config";

export default defineConfig({
  root: process.cwd(),
  test: {
    include: [".mentor-saidas/routing-lab/TASK-RF-099/smoke-ortools/smoke-harness.ts"],
    environment: "node",
    testTimeout: 60_000,
  },
});
