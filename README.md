# CID – Media Talent Network

**Where Talent Meets Opportunity.** This is Phase 1 of CID (Celebrities Influencers Direct You): a premium static website and an interactive business prototype for a media talent network. It covers talent discovery, recruitment, CVs and portfolios.

- Plain HTML, CSS and vanilla JavaScript (ES modules). No framework, no runtime server, no database.
- Runs directly on GitHub Pages under a repository path (`https://cidmedia.github.io/`) or at a domain root. Every path is relative.
- Installable PWA with offline support.

> **Demonstration only.** The demo dataset holds 72 professionals across 49 categories, 142 portfolio works, 16 employers, 65 jobs (61 open), 180 applications and 8 projects. Every professional, employer, job, application and project in this site is synthetic and labelled as a sample. The dashboards run in a browser-only **Demo Mode**. Nothing a visitor does is sent to CID, an employer or anyone else, and none of it is stored outside that visitor's own browser (`localStorage`).

---

## Run locally

Opening the HTML files with `file://` won't work, because ES modules and the service worker need HTTP. Use any static server:

```bash
node tools/serve.mjs 4173      # serves the site at http://localhost:4173/cid/ (mimics GitHub Pages)
# or
npx serve .                    # domain-root style
```

## Project structure

```
index.html … terms.html     24 public pages (generated, committed)
founders/                   founder profile pages
dashboard/                  13 demo dashboard pages (noindex)
404.html, offline.html      error page and offline fallback
css/                        source stylesheets (variables … motion3d, responsive) → bundled into cid.min.css
js/                         ES modules; main.js loads the page module from <body data-page>
data/                       JSON content and the synthetic demo dataset
assets/                     branding, icons, photos (freely licensed, see photo-credits.html), self-hosted fonts (OFL licences included)
tools/                      Node build scripts (local only, never deployed)
docs/                       testing report and migration roadmap
service-worker.js, manifest.webmanifest, sitemap.xml, robots.txt   generated
```

## Build (optional; the output is committed)

Deployment needs no build. Run the build only after you change content, templates or data:

```bash
node tools/build.mjs        # = generate-data → build-css → build-pages → build-sw
```

| Script | What it does |
| --- | --- |
| `tools/generate-data.mjs` | Writes the synthetic demo dataset to `data/`. It is deterministic. It does **not** overwrite the hand-maintained `company.json`, `founders.json`, `brands.json` or `services.json`; pass `--force` to regenerate those. |
| `tools/build-pages.mjs` | Renders every HTML page from shared templates (head, CSP, SEO, header, footer, dashboard shell), plus `sitemap.xml` and `robots.txt`. |
| `tools/build-sw.mjs` | Writes `manifest.webmanifest`, `favicon.ico` and `service-worker.js`, versioned by a content hash of the precached files. |

Requires Node 18 or later. There are no npm dependencies.

## Deploy to GitHub Pages

The live site is **https://cidmedia.github.io/**, served from the `main` branch of the `cidmedia/cidmedia.github.io` repository (Settings → Pages → Deploy from a branch → `main` / root). There is no build step on GitHub: the generated files are committed.

1. Push this folder to the repository.
2. Pages publishes `main` automatically for a `<name>.github.io` repository; otherwise set **Settings → Pages → Deploy from a branch → main / (root)**.
3. Set the public URL, rebuild and commit, so canonical links, Open Graph tags, `sitemap.xml` and `robots.txt` point to the real address:

   ```bash
   CID_SITE_URL="https://<your-user>.github.io/cid/" node tools/build.mjs
   ```

   (PowerShell: `$env:CID_SITE_URL="https://<your-user>.github.io/cid/"; node tools/build.mjs`)

`.nojekyll` is included so GitHub Pages serves every file as is.

### Custom domain

There is deliberately **no `CNAME` file**. Add one only once the domain is confirmed:

1. Create a `CNAME` file containing just the domain, for example `www.example.com`.
2. Configure DNS: a `CNAME` record pointing to `<your-user>.github.io`, or the GitHub Pages `A`/`AAAA` records for an apex domain.
3. Rebuild with `CID_SITE_URL="https://www.example.com/"` and commit.
4. Turn on **Enforce HTTPS** in Pages settings.

The site works at the domain root without other changes. `404.html` uses root-absolute links there; everything else is relative.

## Updating real content

| What | Where | Notes |
| --- | --- | --- |
| WhatsApp, email, enquiry form, address | `data/company.json` → `contact` | All are empty right now, so enquiry buttons show a "channels being confirmed" notice and a copy-to-clipboard option. Once a value is set, the matching button appears (WhatsApp `wa.me`, `mailto:` or an `https://` form URL). Never put in a number or address that has not been confirmed. |
| Founder photographs | `data/founders.json` → `photo` | Use only photographs the founder has approved. Put the file under `assets/` (for example `assets/founders/madly-yummy.jpg`), set `"photo": "assets/founders/madly-yummy.jpg"` and rebuild. Until then a monogram is shown. The current files are the founders' 150×150 Instagram profile pictures, shown as a round avatar with a credit line (`photoCredit`). Replace them with high-resolution approved portraits when available. |
| Founder biography | `data/founders.json` → `approvedBio` | An array of paragraphs, approved by the founder. Do not invent dates or achievements. |
| Founder Instagram posts | `data/founders.json` → `instagramPosts` | Full post or reel URLs (`https://www.instagram.com/p/…/` or `/reel/…/`) chosen by the founder. They load only after the visitor clicks **Load Instagram posts**, which keeps embeds consent-gated. Instagram is never scraped. |
| Associated brands, services | `data/brands.json`, `data/services.json` | |
| Illustrative photos | `assets/photos/`, `data/photo-credits.json`, `js/photos.js` | Freely licensed photos from Wikimedia Commons (CC0, public domain, CC BY, CC BY-SA), credited on `photo-credits.html`. They show equipment, studios and scenes, never the fictional professionals or their work. To replace one, keep the same file name (a 1600 px large version, a 1200 px `-md` version and a 720 px `-sm` version; pages let the browser choose by screen size) and update its credit entry. |
| Categories, skills, settings | `data/categories.json`, `data/skills.json`, `data/settings.json` | |

After editing data or any file in `css/`, run `node tools/build.mjs` so the static HTML and the service worker version update.

## Demo Mode

Pick a role from the ribbon at the top of the page or from `demo.html`:

| Role | Can explore |
| --- | --- |
| Guest | Public site, talent discovery, jobs, portfolios, compare, team builder |
| Media Professional | Overview, profile editor, CV builder (templates, print, PDF), portfolio and best works, applications |
| Employer | Overview, post a job, candidates (stages, notes, interviews), recruitment pipeline |
| CID Recruiter | Admin overview, talent management, recruitment pipeline, workforce |
| CID Administrator | Everything, plus categories and platform settings |

- Changes are saved to `localStorage` (`cid-demo-state`) and merged over the JSON seed data.
- **Reset demo data** (ribbon, or Settings) restores the original dataset.
- Role switching is **not authentication.** It only changes which demonstration screens appear.
- The CV page can preview a file you choose (PDF, PNG or JPEG, up to 5 MB) **only in your browser, through a temporary blob URL**. The file is never uploaded, saved or cached.
- Skill match % = matched required skills ÷ total required skills, and the UI shows this calculation. There is no AI scoring.

## Design and technology choices

- **Brand palette:** `#080808` black, `#D4AF37` gold, `#C0C0C0` silver, `#F5F5F5` light, `#18181B` surface. Dark theme by default; a light theme is available from the header toggle, and the choice is remembered.
- **Typography:** Cormorant Garamond for display and Manrope for UI, both self-hosted.
- **Motion:** the homepage has three signature animations: (1) a cinematic hero with cross-fading photos, a slow zoom and a word-by-word headline reveal; (2) a stats band that counts up when it scrolls into view; (3) a two-row film strip that slides in opposite directions as you scroll. Elsewhere: smooth cross-page View Transitions (in supporting browsers), photo wipe-ins, photo hover zoom, card lift and a gold shine on primary buttons, plus scroll reveals and the 2D-canvas spotlight. The homepage hero is a 3D stage: the logo card, floating cards and gold orbit rings tilt toward the cursor at different depths, a spotlight follows the pointer, and the hero recedes as you scroll. Cards across the site tilt in 3D with a light glare, sections rise in with a 3D reveal, and the job board staggers cards in and morphs them into place when filters or sorting change. All of it turns off under `prefers-reduced-motion`, and pointer effects run only with a mouse or trackpad. Dashboards are kept calm.
- **Performance:** one minified stylesheet, preloaded scripts, minified generated data, responsive photo sizes, hero slides loaded only when shown, and a service worker that registers after the page has loaded.

### Changes from the brief

The brief suggested GSAP, Three.js, Swiper and Lucide. They were replaced with small vanilla equivalents:

| Suggested | Used instead | Why |
| --- | --- | --- |
| GSAP | CSS transitions and IntersectionObserver | No CDN dependency; the strict CSP (`script-src 'self'`) holds; less JS |
| Three.js | 2D-canvas spotlight and particles | About 2 KB instead of about 600 KB; works offline; no WebGL needed on low-end phones |
| Swiper | CSS scroll-snap carousel with buttons and keyboard support | Native touch scrolling, accessible, no dependency |
| Lucide | Inline SVG icon set (`js/icons.js`) | Works offline and under the CSP; icons are static path data, never user input |

You can add any of these libraries later. Self-host the files so the CSP can stay as it is.

## Security notes and GitHub Pages limitations

- **Content-Security-Policy** (meta tag on every page): `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; frame-src https://www.instagram.com blob:; object-src 'none'; base-uri 'self'; form-action 'self'`. There are no inline scripts, no inline styles in the HTML and no `eval`.
- User-visible text is set with `textContent` through a small `h()` helper. URLs are checked against an allowlist. External links use `rel="noopener noreferrer"`.
- There are no API keys, secrets or tracking scripts.
- GitHub Pages **cannot set HTTP response headers**, so `frame-ancestors`, `X-Frame-Options`, HSTS preload and `Permissions-Policy` are unavailable. Add them at a CDN or reverse proxy, or in the Phase 2 backend.
- `localStorage` is not secure storage. The prototype therefore keeps only synthetic demo state in it: never real CVs, contact details, passwords or identity documents.
- The service worker caches only same-origin GET requests for site files and seed data. It never caches uploads, blob previews or third-party responses.
- Demo dashboards, synthetic profiles and sample job pages are `noindex` and excluded from `sitemap.xml`. Fictional vacancies carry **no** `JobPosting` structured data.
- Don't commit real recruitment records, CVs or private documents to this repository. `.gitignore` blocks `private/` and `uploads/` as a safeguard.

## Accessibility

Semantic landmarks, a skip link, visible focus styles, keyboard-operable menus, dialogs, tabs and kanban (arrow keys plus a "Move to" select), live-region announcements, labelled form controls, and reduced-motion support. See `docs/TESTING.md` for what has been verified.

## Next steps

See `docs/ROADMAP.md` for the Phase 2 migration: a real backend, authentication, secure CV storage, moderation and payments.
