# CID – Media Recruitment & Candidate Management System

An interactive static prototype for CID (Celebrities Influencers Direct You) recruitment, hosted on GitHub Pages at **https://cidmedia.github.io/**.

- **Public recruitment portal** (no login): landing page with a live campaign countdown, available roles, founders, how to apply and FAQs; a 9-step application form; and success, closed, privacy, terms, offline and 404 pages.
- **Admin recruitment portal** (`admin/`, demonstration mode): dashboard, candidates, candidate details, add/edit candidate, shortlist, candidate lists, compare, recruitment pipeline (kanban), interviews, selected team, roles, campaign, reports and export, communications, activity log and settings.
- Plain HTML, CSS and vanilla JavaScript (ES modules). No framework, no server and no database. Installable PWA.

> **Demonstration only.** All 64 candidates, their CVs, portfolios, interviews and messages are **synthetic** and labelled as such. Data lives in an IndexedDB demo store in the visitor's own browser. **Reset demo data** (admin top bar or Settings) restores the seed. Nothing is sent to CID or anyone else. See [docs/SECURITY.md](docs/SECURITY.md).

## Run locally

ES modules and the service worker need HTTP, so `file://` won't work.

```bash
node tools/serve.mjs 4173     # http://localhost:4173/cid/  (mimics a GitHub Pages sub-path)
```

Admin demo: open `admin/login.html` and pick a demo role (Owner, Super Admin, Recruiter, Reviewer or Read-only). No password is involved, and this is **not** security.

## Build (the output is committed)

```bash
node tools/build.mjs          # generate-data → build-css → build-pages → build-sw
```

| Script | Output |
| --- | --- |
| `tools/generate-data.mjs` | Synthetic `data/candidates.json`, `campaigns.json`, `candidate-lists.json`, `interviews.json`, `communications.json`, `activity.json`, sample CV PDFs (`assets/sample-cvs/`) and script PDFs. It is deterministic, but campaign dates are relative to the build date (the campaign opens 9 days before the build and runs for 30 days, Asia/Kolkata). |
| `tools/build-css.mjs` | `css/cid.min.css` bundle |
| `tools/build-pages.mjs` | Every HTML page from shared templates (CSP, SEO, header/footer, admin shell), plus `sitemap.xml` and `robots.txt` |
| `tools/build-sw.mjs` | `manifest.webmanifest`, `favicon.ico`, and `service-worker.js` versioned by a content hash |

It needs Node 18 or later and has no npm dependencies. Set `CID_SITE_URL` to build for another address.

## Project structure

```
index.html, apply.html, application-success.html, application-closed.html,
privacy-policy.html, terms.html, photo-credits.html, offline.html, 404.html
admin/                 17 admin pages (noindex) + index redirect
css/                   variables, base, components, public, application-form, admin*, animations, responsive → cid.min.css
js/                    main.js loads the page module named by <body data-page>
  store.js             IndexedDB demo store (seeded from data/*.json, cross-tab sync, reset)
  service.js           all data operations + demo permission checks
  security.js          URL checks, CSV/Excel export with formula-injection protection, file checks
  validation.js, campaign.js, file-preview.js, ui.js, dom.js, icons.js
  admin/               one module per admin page; shell.js renders the shared admin chrome
data/                  roles, role questions, templates, settings, company content + synthetic dataset
assets/vendor/         Chart.js 4.4.7 (MIT), GSAP 3.12.7 + ScrollTrigger (GSAP Standard License), self-hosted
assets/sample-*        synthetic CVs, portfolio media and scripts used by the demo
tools/                 build scripts (not used by the live site)
docs/                  TESTING.md, SECURITY.md, ROADMAP.md
```

## Deploy

The repository `cidmedia/cidmedia.github.io` publishes from **main / root** (Settings → Pages → Deploy from a branch). There is no build on GitHub: commit the built files and push.

`.github/workflows/check.yml` is a **check-only** workflow: it builds and syntax-checks the site on each push and pull request. It does not deploy, so branch publishing is unaffected.

**Custom domain:** there is deliberately no `CNAME` file. Once a domain is confirmed, add `CNAME`, configure DNS, rebuild with `CID_SITE_URL="https://your-domain/"`, commit, and turn on *Enforce HTTPS*.

## Updating real content

| What | Where |
| --- | --- |
| Campaign title, dates, status, hiring targets | Admin → Campaign (demo), or seed in `tools/generate-data.mjs` |
| Roles and role-specific questions | Admin → Roles, or `data/roles.json`, `data/role-questions.json` |
| Homepage text, FAQs, how to apply | `data/company.json`. FAQs marked `draft: true` are hidden until CID confirms the answer |
| Contact channels (email, WhatsApp, phone) | `data/company.json` → `contact`. Empty means hidden. **Never enter a channel that hasn't been confirmed.** |
| Founders | `data/founders.json`. Use only approved photos and biographies |
| Statuses, rating criteria and weights, file rules, form options | `data/settings.json` |
| Message templates | `data/communication-templates.json` |

Rebuild after any change: `node tools/build.mjs`.

## Key behaviours

- **Application form:** 9 steps (role, personal, professional, role questions, best works, social links, CV, final questions and consents, review). It validates each step and shows an error summary, checks for duplicates, and refuses to submit while offline or when the campaign is closed. Drafts keep only non-personal choice fields. **Use sample candidate** fills in a fictional persona.
- **Simulated submission:** a real visitor's personal details are **never stored**. The saved record is anonymised ("Demo Applicant NN", `example.com` email, `00000` phone, sample CV). The success page says plainly that nothing was sent and no email or WhatsApp message went out.
- **Ratings:** the weighted score uses only the criteria that were rated. Missing ratings are not treated as zero, and nothing is selected automatically.
- **Communications:** templates fill in candidate fields. Opening a mail, phone or WhatsApp app only records "opened", never "delivered". External contact is disabled for synthetic records.
- **Exports:** CSV and Excel (SpreadsheetML) exports neutralise cells starting with `= + - @`, tab or CR.
- **Campaign states:** automatic (upcoming, open or closed by date), or a manual override (paused, closed, shortlisting, completed, archived). The public pages follow the current state.

## Design and libraries

- Dark theme by default, with a light theme toggle. Brand palette: black `#080808`, gold `#D4AF37`, silver `#C0C0C0`. Fonts: Cormorant Garamond and Manrope, self-hosted.
- **GSAP** animates the homepage intro and the scroll fade of the hero. **Chart.js** draws the dashboard and reports charts; every chart has a "Show data" table. All motion respects `prefers-reduced-motion`.
- Third-party licences: Chart.js MIT (`assets/vendor/LICENSE-chartjs.md`); GSAP under the GreenSock Standard "No Charge" License (https://gsap.com/standard-license), free for this kind of use; fonts under the OFL (licences in `assets/fonts/`); photos credited on `photo-credits.html`.

## Accessibility

Semantic landmarks, a skip link, visible focus, labelled controls with linked error messages, an error summary, keyboard-operable tabs, dialogs, the search combobox and the kanban (a "Move to" select on every card), live regions, data tables behind the charts, and reduced-motion support. The target is WCAG 2.2 AA; see [docs/TESTING.md](docs/TESTING.md).

## Next steps

See [docs/ROADMAP.md](docs/ROADMAP.md) for the move to production: real authentication, backend storage, secure CV handling and verified messaging.
