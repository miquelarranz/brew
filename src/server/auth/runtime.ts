import { type Config, loadConfig } from "../config";
import { createAuthHandlers } from "../handlers/auth";
import { createAdminGuard } from "./admin-guard";
import { createRateLimiter } from "./rate-limit";

const MAX_FAILED_LOGINS = 5;
const WINDOW_MS = 60_000;

/** Wires config, guard, limiter and handlers once per process. */
export function createAuthRuntime(config: Config = loadConfig(), now: () => number = Date.now) {
  return {
    config,
    guard: createAdminGuard(config, now),
    handlers: createAuthHandlers({
      config,
      limiter: createRateLimiter(MAX_FAILED_LOGINS, WINDOW_MS, now),
      now,
      secureCookie: config.baseUrl.startsWith("https://"),
    }),
  };
}

let runtime: ReturnType<typeof createAuthRuntime> | undefined;
export function authRuntime() {
  runtime ??= createAuthRuntime();
  return runtime;
}
