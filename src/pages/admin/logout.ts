import type { APIRoute } from "astro";
import { authRuntime } from "../../server/auth/runtime";

export const POST: APIRoute = () => authRuntime().handlers.logout();
