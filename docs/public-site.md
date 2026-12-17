# Public site

Read-only pages at the domain root, no login: `/` (drinking now plus best recipes), `/coffees`, `/coffees/[id]`, a styled 404, `/robots.txt` and `/sitemap.xml`. They use `PublicSiteService`, which returns only public view types.

## What is public

Bags (roaster, name, origin, process, variety, roast date, notes), best recipes (method, grinder, setting, dose, water, yield, temperature, time, pour steps) and tasting notes.

## What stays private

Ratings, puck prep and "next time" notes. This is an assumption from MIQ-152 awaiting the owner's confirmation. The public types do not have these fields, so a page cannot render them; a test checks the serialised output.

## SEO

Pages set a title, description, canonical URL and Open Graph tags from `BASE_URL`. `/admin` is disallowed in `robots.txt` and absent from the sitemap.
