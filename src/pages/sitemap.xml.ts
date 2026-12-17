import type { APIRoute } from "astro";
import { publicSite } from "../server/runtime";

export const GET: APIRoute = () => publicSite().sitemap();
