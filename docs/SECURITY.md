# Security and privacy limitations

This site is a **static demonstration prototype** on GitHub Pages. It shows how CID recruitment would work. It is **not** a secure recruitment system and must not be used to collect real applications.

## What the prototype does NOT provide

| Area | Limitation |
| --- | --- |
| Admin login | `admin/login.html` only chooses a demo role, stored in `localStorage`. There is no password and no server check. Anyone can open every admin page. Role permissions are UI guards for demonstration only. |
| Data storage | All data lives in the visitor's browser (IndexedDB, with an in-memory fallback). Each visitor has their own copy. Nothing reaches CID. |
| Applications | Submissions are simulated. A real visitor's name, email, phone, links and files are **replaced** with synthetic values before anything is saved. The real values exist only in memory until the page is left. |
| Files | Selected CVs and portfolio files are previewed through temporary `blob:` URLs, revoked on leaving the page. They are never uploaded, stored or cached. Stored records point to bundled synthetic samples. Word documents are not previewed, and uploaded HTML is never rendered. |
| Messaging | No email, SMS or WhatsApp is sent. Opening a mail, phone or WhatsApp app is logged only as "opened", never as delivered. External actions are disabled for synthetic records. There is no bulk sending. |
| Search engines | `noindex` and `robots.txt` keep admin pages out of search results. They are **not** access control. |
| HTTP headers | GitHub Pages cannot set response headers, so there is no HSTS preload, `frame-ancestors`, `X-Frame-Options` or `Permissions-Policy`. The CSP is delivered by `<meta>` tag. |

## Protections that are in place

- **Strict CSP** on every page: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'`. No inline scripts or styles, no `eval`, no third-party scripts, no tracking.
- **Safe DOM:** text is written with `textContent`; URLs go through `safeUrl()` (http/https only, no embedded credentials). External links use `rel="noopener noreferrer"`. No arbitrary websites are embedded.
- **Spreadsheet formula injection:** CSV and Excel exports prefix cells that start with `=`, `+`, `-`, `@`, tab or CR with `'`.
- **File checks:** extension, MIME type and size limits from `data/settings.json`; executables, scripts and macro documents are blocked.
- **Minimal data:** no Aadhaar, passport, bank details, religion, caste or other sensitive characteristics are requested. Drafts keep only non-personal choice fields.
- **Service worker:** precaches site files and synthetic seed data only. It never caches sample CVs or portfolios, range requests, blob previews or third-party responses. Offline submission is refused.
- **Repository hygiene:** no real candidate data, CVs or secrets. `.gitignore` blocks `private/`, `uploads/` and `.env*`. Demo emails use the reserved `example.com` domain, and demo phones use the non-dialable `00000` prefix.
- **No `CNAME`** until a custom domain is confirmed.

## Before going live with real candidates

Real authentication with MFA, server-side authorisation, an encrypted database, private file storage with malware scanning, verified email and WhatsApp providers with delivery receipts, audit logs, a data-retention and deletion policy, a consent record, and a privacy notice reviewed for India's DPDP Act 2023. See [ROADMAP.md](ROADMAP.md).
