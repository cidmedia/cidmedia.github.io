# Migration roadmap: from the static prototype to the CID platform

Phase 1 is a static prototype on GitHub Pages. It shows the experience with synthetic data and stores nothing on a server. This document sets out how to turn it into a production platform without throwing away the design, content structure or data model.

## Target architecture (proposed)

| Layer | Proposal | Notes |
| --- | --- | --- |
| Web app | Next.js (App Router, TypeScript), server-rendered public pages | Keeps the SEO of the static pages; reuse the CSS tokens and components as is, or move them to CSS Modules |
| API | NestJS (TypeScript), REST plus OpenAPI | Modules match the dashboards: talent, portfolio, jobs, applications, recruitment, workforce, admin |
| Database | PostgreSQL | Relational data with strong integrity; `jsonb` for flexible profile sections |
| Files | S3-compatible object storage with private buckets and signed URLs | CVs and identity documents are never public; virus scanning on upload |
| Auth | OIDC provider or NestJS with Argon2id, plus optional MFA | Roles: professional, employer member, recruiter, admin; per-organisation access for employers |
| Search | PostgreSQL full-text search to start, OpenSearch or Meilisearch at scale | Facets match today's filters |
| Email / WhatsApp | Transactional email service; WhatsApp Business API | Only verified CID channels |
| Hosting | Container platform or managed Node hosting, with a CDN in front | The CDN sets the security headers GitHub Pages can't (HSTS, `frame-ancestors`, `Permissions-Policy`) |
| Observability | Structured logs, error tracking, uptime checks | No personal data in logs |

Any equivalent stack works. The data model below is what carries over.

## How the data model maps over

| Prototype (`data/*.json` + `localStorage`) | Production table(s) | Key changes |
| --- | --- | --- |
| `talent.json` | `professionals`, `professional_skills`, `professional_languages`, `experience`, `education`, `certifications` | Linked to a `users` row; verification status and timestamps; contact details private and encrypted at rest |
| `portfolios.json` | `portfolio_works`, `portfolio_media`, `work_credits` | Media in object storage; moderation status (`pending/approved/rejected`), as the admin queue already shows |
| Best works order (`store.bestWorks`) | `professional_best_works (professional_id, work_id, position)` | |
| `employers.json` | `organisations`, `organisation_members` | Verification workflow; members invited by email |
| `jobs.json` + `jobsAdded` | `jobs`, `job_skills` | Real postings may then use `JobPosting` structured data, and only real ones |
| `applications.json` + overrides | `applications`, `application_stage_events`, `application_notes`, `interviews` | Stage changes become an append-only event log, so history can be audited |
| CV builder state (`store.cv`) | `cvs` (structured `jsonb`), `cv_files` (uploaded documents) | Uploads stored privately, scanned, with access control by role and application |
| `projects.json` (projects, assignments) | `projects`, `project_roles`, `assignments` | `findConflicts()` becomes a database constraint or check on overlapping date ranges |
| `categories.json`, `skills.json`, `settings.json` | `categories`, `skills`, `settings` | Edited from the admin dashboard instead of JSON |
| `notifications.json` | `notifications` | Delivered in-app and by email |
| Demo activity log | `audit_log` | Who did what and when, for recruiter and admin actions |
| `company.json`, `founders.json`, `brands.json`, `services.json` | CMS collection or `content_pages` | Founder-approved content only |

## Suggested phases

1. **Foundation.** Auth, users and roles, organisations, the PostgreSQL schema, and the API skeleton with OpenAPI. Move the public pages to Next.js with the same markup and CSS.
2. **Professionals.** Profile editor, CV builder with private uploads, portfolio uploads with moderation, and public profiles that the professional chooses to make visible.
3. **Recruitment.** Job posting by verified employers, applications, the pipeline (the kanban UI already exists), interviews and notifications.
4. **CID operations.** Admin verification queues, talent management, workforce calendar and conflicts, reporting.
5. **Growth.** Influencer campaigns, saved searches and alerts, team packages and quotes, payments or invoicing, and international expansion (i18n and currency).

## Security and privacy requirements for production

- Consent and privacy notice before any personal data is collected; a clear lawful basis; data retention periods; the ability to export and delete data. Follow India's DPDP Act and any market-specific rules.
- CVs and documents: private storage, signed short-lived URLs, malware scanning, access limited to the owner, the employers they applied to, and CID staff with a reason.
- Contact details are never shown publicly; introductions go through CID.
- Rate limiting, CSRF protection, input validation on the server, and a strict CSP carried over from Phase 1.
- Role-based access checked on the server for every request. Today's client-side demo gate is **not** a security control.
- Audit logs for recruitment decisions and admin actions.
- Backups, restore drills, and a written incident-response plan.

## What carries over unchanged

- Brand tokens (`css/variables.css`), components and page layouts.
- Information architecture and page list.
- The skill-match formula (matched required skills ÷ required skills), which stays explainable.
- Accessibility patterns: skip link, focus management, keyboard kanban, live regions.
- The content rules: no invented contact details, no fabricated achievements, no scraping, no `JobPosting` markup for non-real vacancies.
