import type { APIRoute } from "astro";
import { buildManifest } from "../pwa/manifest";

export const GET: APIRoute = () =>
  new Response(JSON.stringify(buildManifest()), {
    headers: { "content-type": "application/manifest+json" },
  });
