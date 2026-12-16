import { defineMiddleware } from "astro:middleware";
import { checkRequest } from "./server/auth/admin-guard";
import { authRuntime } from "./server/auth/runtime";

export const onRequest = defineMiddleware((context, next) => {
  const { config, guard } = authRuntime();
  return checkRequest(context.request, { baseUrl: config.baseUrl, guard }) ?? next();
});
