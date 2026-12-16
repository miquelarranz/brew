import type { APIRoute } from "astro";
import { authRuntime } from "../../server/auth/runtime";

export const GET: APIRoute = () => authRuntime().handlers.loginPage();
export const POST: APIRoute = ({ request }) => authRuntime().handlers.login(request);
