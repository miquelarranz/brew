import type { PublicBag, PublicSiteService } from "../services/public-site";

const xmlEscape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** HTTP only for the read-only public site, plus robots.txt and sitemap.xml. */
export function createPublicSiteHandlers(service: PublicSiteService, baseUrl: string) {
  return {
    home: () => service.home(),
    coffees: () => service.coffees(),
    coffee: (id: string) => service.coffee(id),
    baseUrl,

    bagDescription(bag: PublicBag): string {
      const origin = [bag.origin, bag.process].filter(Boolean).join(", ");
      return `${bag.roaster ? `${bag.name} by ${bag.roaster}.` : `${bag.name}.`}${origin ? ` ${origin}.` : ""}`;
    },

    robots(): Response {
      const body = `User-agent: *\nDisallow: /admin\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
      return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
    },

    async sitemap(): Promise<Response> {
      const paths = ["/", "/coffees", ...(await service.bagIds()).map((id) => `/coffees/${id}`)];
      const urls = paths.map((p) => `  <url><loc>${xmlEscape(baseUrl + p)}</loc></url>`).join("\n");
      const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
      return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8" } });
    },
  };
}

export type PublicSiteHandlers = ReturnType<typeof createPublicSiteHandlers>;
