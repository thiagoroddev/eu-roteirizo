#!/usr/bin/env node
/**
 * valhalla/servir.mjs - Sobe o Valhalla local do laboratório em http://127.0.0.1:8002 (TASK-SPIKE-004).
 *
 * Requer `preparar.mjs` antes. Fica em primeiro plano; Ctrl+C encerra.
 * Uso: node __utilidades-back-office__/valhalla/servir.mjs [threads]
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import { ambienteDoVenv, caminhos } from "./preparar.mjs";

if (!existsSync(caminhos.config) || !existsSync(caminhos.ladrilhos)) {
  console.error("Valhalla não preparado. Rode antes: node __utilidades-back-office__/valhalla/preparar.mjs");
  process.exit(1);
}

const threads = String(Number(process.argv[2]) || Math.max(1, availableParallelism() - 2));
console.log(`Valhalla em http://127.0.0.1:8002 com ${threads} threads. Ctrl+C encerra.`);
const servico = spawn(caminhos.python, ["-m", "valhalla", "valhalla_service", caminhos.config, threads], { stdio: "inherit", env: ambienteDoVenv() });
servico.on("exit", (codigo) => process.exit(codigo ?? 0));
for (const sinal of ["SIGINT", "SIGTERM"]) process.on(sinal, () => servico.kill(sinal));
