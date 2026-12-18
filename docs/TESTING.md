# Testing report: recruitment prototype (v2.0.0)

Date: 19 December 2026. Environment: local static server (`node tools/serve.mjs 4173`, served under `/cid/` to mimic GitHub Pages), Playwright on Chromium.

## Summary

| Area | Result |
| --- | --- |
| Build (`node tools/build.mjs`) | Passes: 64 candidates, 16 interviews, 10 lists, 28 communication logs, 56 CV PDFs; 27 pages; 91 files precached |
| ES module syntax (`node --input-type=module --check`) | Passes for every file in `js/` and `js/admin/` |
| Admin smoke test: 18 admin URLs at 1366 px and 375 px | No page errors, no console errors, no horizontal overflow, no stray "null" text, no leftover loading skeletons, every page has an `h1` |
| Public pages at 320, 375, 768, 1024, 1440 and 2560 px | No horizontal overflow, no console errors |
| CSP | No violations; no inline scripts or styles |
| Offline | Cached pages (home, admin dashboard) open offline; uncached URLs show `offline.html`; submitting offline is refused |

## Flows checked

| Flow | Result |
| --- | --- |
| Homepage | Countdown runs, campaign status pill, roles filter and search with the "Show all roles" toggle, founder photos load, FAQs (draft answers hidden) |
| Apply: empty step 1 | Error summary lists "Primary role is required" and the employment-preference error; fields get `aria-invalid` |
| Apply: sample candidate | All 9 steps complete; success page shows the reference (e.g. CID-2026-000065) and states the submission was simulated |
| Apply: manual entry with real-looking data | Stored record is anonymised ("Demo Applicant 66", `applicant66@example.com`, `00000 00066`, `example.com` link, sample CV); no entered personal text is persisted; draft cleared |
| Campaign closed (admin override) | Homepage shows "Applications Closed" and links to `application-closed.html`; `apply.html` replaces the form with a closed notice; reopening restores it |
| Admin login and role switch | Demo roles; a read-only notice appears for restricted roles; the `next` parameter accepts same-site paths only |
| Dashboard | KPIs, campaign countdown, Chart.js charts with "Show data" tables, upcoming interviews, reminders |
| Candidates | Filters mirrored in the URL, sorting, table and card views, bulk actions, CSV export |
| Candidate details | 12 tabs, status change with history, shortlist, tags, reviewer, priority, notes, ratings (missing criteria excluded from the score) |
| Pipeline | Columns with counts, "Move to" select on every card, drag and drop, rejected column toggle |

## Known limitations

- Visual checks were done in Chromium. Firefox and Safari were not run in this pass.
- The accessibility review was manual (keyboard, labels, focus, contrast spot checks). No automated axe audit was run.
- Campaign dates are relative to the build date, so a rebuild moves the countdown.
