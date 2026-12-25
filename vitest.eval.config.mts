import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config.mts";

export default mergeConfig({ ...base, test: undefined }, defineConfig({ test: { include: ["evals/*.eval.ts"] } }));
