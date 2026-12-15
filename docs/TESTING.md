# Testing report: Phase 1 static prototype

Date: 14 December 2026. Environment: local static server (`node tools/serve.mjs`, served under `/cid/` to mimic GitHub Pages) and Playwright (Chromium).

## Summary

| Area | Result |
| --- | --- |
| Build (`node tools/build.mjs`) | Passes. 39 pages generated; the service worker precaches 102 files |
| Syntax check of all ES modules and the service worker (`node --check` in module mode) | Passes |
| Import/export resolution across `js/` | Every import resolves |
| Console errors across all 39 pages | None after the fixes listed below (the only expected one is the HTTP 404 status on `404.html`) |
| Horizontal overflow at 320, 360, 390, 768, 1280 and 2560 px | None after fixes |
| CSP | No violations; no inline scripts or styles in the HTML |
| Offline | Cached pages and seed data work offline; uncached pages show `offline.html` |

## Flows checked

| Flow | Result |
| --- | --- |
| Role switching from the Demo ribbon and from `demo.html` (Guest / Professional / Employer / Recruiter / Admin) | Works; dashboards show a role gate for roles they don't support |
| Apply wizard (8 steps) on a job detail page | Saves a local demo application; a duplicate application for the same profile is blocked; profiles that already applied are marked and disabled |
| Recruitment kanban | Moves work with the "Move to" select, the ← / → buttons and the arrow keys; the move is announced in a live region; keyboard focus follows the moved card |
| Compare tray on the talent directory | Adds and removes people, limit of 4; compact layout on phones |
| Contact and enquiry with no configured channels | Shows a "channels being confirmed" notice; no false success message |
| Theme toggle (dark ↔ light) | Works; the choice persists |
| Mobile navigation | Opens and closes; Escape closes it and returns focus to the toggle |
| Skip link | First Tab stop on every page |
| Service worker update | Shows a "new version available" toast with a reload action |

## Defects found and fixed during testing

1. **The CSP meta tag lost its `style-src` directive.** A template placeholder cleanup was too broad. The regex is narrower now and the output was verified.
2. **The admin dashboard and talent management pages didn't load** because of a syntax error: an extra `)` in `js/admin.js`.
3. **94 px horizontal overflow on phones of 360 px and narrower.** The header brand text didn't shrink. The brand text is now hidden at 420 px and below, and the brand can shrink.
4. **Overflow in split and team-builder layouts and in dashboard lists on small phones.** Grid tracks now use `minmax(0, 1fr)` and list rows wrap.
5. **The apply wizard let users go through all 8 steps for a job the profile had already applied to.** It now starts on a profile that hasn't applied, marks the others, and the job page shows the persona's current application stage.
6. **The kanban lost keyboard focus after a move,** because each move causes two re-renders. Focus is now restored to the moved card.
7. **Founder copy said "equal stakes / equal ownership",** which the brief never stated. Changed to neutral wording so no ownership split is invented.
8. **Approved founder photos and biographies had no rendering path.** `photo` (a path under `assets/` only) and `approvedBio` in `data/founders.json` now render when present. The data generator no longer overwrites the hand-maintained content files.

## Update: photos, larger dataset and homepage motion

- The dataset is now 72 professionals, 142 works, 16 employers, 65 jobs and 180 applications. All 40 pages were re-checked at 360 and 1280 px: no console errors, no horizontal overflow.
- Freely licensed photos were added to the hero, category cards, page headers, talent and profile covers, portfolio works and the film strip, with credits on photo-credits.html.
- Fixed during this pass: the stats counter clashed with the saved-items badge (both used `data-count`); the gold headline line didn't render inside animated word spans; the portfolio detail cover button had zero width; a 360 px overflow on portfolio detail pages.

## Not yet tested

- **Lighthouse or axe audits.** No tool was available in this environment. Run Lighthouse in Chrome DevTools (Performance, Accessibility, Best Practices, SEO, PWA) after the first deploy.
- **Measured colour contrast.** The tokens were chosen for contrast but haven't been measured with a checker.
- **Real devices and browsers.** Only Chromium was used. Check Safari on iOS (install hint, `100dvh`, sticky elements) and Firefox.
- **Screen readers** (NVDA, VoiceOver). The live regions and labels exist but haven't been heard in use.
- **The deployed GitHub Pages URL.** It hasn't been deployed yet; the `/cid/` subpath was simulated locally.
- **Instagram embeds with real post URLs.** None are configured yet, so only the consent-gate fallback was seen.

## How to re-run

```bash
node tools/build.mjs
for f in js/*.js service-worker.js; do node --input-type=module --check < "$f" || echo "FAIL $f"; done
node tools/serve.mjs 4173    # open http://localhost:4173/cid/
```

Manual checklist for each release: every page at 320 / 390 / 768 / 1280 px with no horizontal scroll and no console errors, every demo role's dashboards, the apply wizard, the kanban by keyboard, Reset demo data, offline reload, and both themes.
