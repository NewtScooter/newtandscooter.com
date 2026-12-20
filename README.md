# Newt & Scooter Studios

Hand-organized static website files for Cloudflare Pages. There is no build step. Upload or deploy the contents of this folder as the site's document root.

## Structure

- `index.html` — homepage
- `contact.html` — contact page
- `privacy.html` — privacy policy
- `site.css` and `site.js` — styles and share-button behavior
- `assets/images/` — logos, Wodipop artwork, and the transparent newt cutout
- `robots.txt` and `sitemap.xml` — search crawler files

The canonical, social preview, structured data, robots, and sitemap URLs are set to `https://newtandscooter.com`. Configure that custom domain for the Cloudflare Pages project after its first deployment.

## Florilegium launch notifications

The form on `/florilegium/` posts to the Pages Function at `/api/subscribe`. It stores normalized addresses in the `launch_subscribers` D1 table. No route exposes the list. `launch_rate_limits` holds temporary daily-hashed client identifiers for abuse control; stale records are periodically deleted. The form collects consent for launch notifications only.

### Production setup

Use the **existing** Pages project for newtandscooter.com. Authenticate Wrangler in the Cloudflare account owning that project (`npx wrangler login`), then:

1. Run `npx wrangler d1 create florilegium-launch`. If it already exists, use the existing database instead.
2. Run `npx wrangler d1 execute florilegium-launch --remote --file=migrations/0001_launch_subscribers.sql` from this repository.
3. In Cloudflare: Workers & Pages → the existing Pages project → Settings → Bindings → Add → D1 database binding. Set variable name `DB` and select `florilegium-launch` for **production**.
4. Deploy this repository using the existing Git integration, or run `npx wrangler pages deploy . --project-name <existing-pages-project> --branch main` for a Direct Upload project. Dashboard drag-and-drop does not compile Pages Functions. Do not create a duplicate Pages project.
5. Submit a test email on the production page and confirm its row through D1 Explore data. Remove only the test row when finished.

Cloudflare's Free plan is sufficient within its published limits; no external mailing service is used.

### Viewing and exporting

In the Cloudflare dashboard, open D1 SQL database → `florilegium-launch` → Explore data, and select `launch_subscribers` (or run `SELECT email, subscribed_at FROM launch_subscribers ORDER BY subscribed_at`). Access is restricted to authorized Cloudflare account users. Cloudflare documents database export through Wrangler, not a dashboard CSV export: `npx wrangler d1 export florilegium-launch --remote --output=florilegium-launch.sql`. Treat that file as private. Confirm any dashboard export functionality in the account before relying on it.

### Local tests

Run `npm test` with Node 22 or newer. The tests use Node's built-in SQLite against the actual migration and Function; no third-party runtime package is required.
