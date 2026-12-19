# Public site

Read-only pages at the domain root, no login: `/` (landing page for visitors, drinking now plus best recipes for the admin),  `/coffees`, `/coffees/[id]`, a styled 404, `/robots.txt` and `/sitemap.xml`. They use `PublicSiteService`, which returns only public view types.

## Landing page

A visitor without an admin session sees a static landing page at `/` (`src/components/landing.astro`): headline, one sentence, screenshots, a capabilities list, **Sign in** (to `/admin/login`) and **Request access** (a `mailto:` link, there is no sign-up). The screenshots are in `public/landing` and show demo data only. Set `ACCESS_REQUEST_EMAIL` for the Request access address; the button is hidden when it is unset or invalid. A signed-in admin sees the drinking-now home as before. `/coffees` stays public for everyone.

## What is public

Bags (roaster, name, origin, process, variety, roast date, notes), best recipes (method, grinder, setting, dose, water, yield, temperature, time, pour steps) and tasting notes.

## What stays private

Ratings, puck prep and "next time" notes. This is an assumption from MIQ-152 awaiting the owner's confirmation. The public types do not have these fields, so a page cannot render them; a test checks the serialised output.

## SEO

Pages set a title, description, canonical URL and Open Graph tags from `BASE_URL`. `/admin` is disallowed in `robots.txt` and absent from the sitemap.
