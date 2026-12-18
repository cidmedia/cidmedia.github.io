# Production roadmap

The current site is a static prototype with synthetic data. This is the path to a production recruitment system that keeps the same screens, content structure and data model.

## Target architecture (proposed)

| Layer | Proposal | Notes |
| --- | --- | --- |
| Web app | Keep the static public pages, or move to Next.js for server rendering | CSS tokens and components carry over unchanged |
| API | Node (NestJS or similar) REST API with OpenAPI | Endpoints mirror `js/service.js`, which already holds every data operation |
| Database | PostgreSQL | Tables follow the JSON collections below |
| Files | Private object storage (S3-compatible) with signed URLs and malware scanning | CVs and portfolio uploads are never public |
| Auth | OIDC provider with MFA for admins | Roles carry over: owner, super-admin, recruiter, reviewer, read-only, enforced on the server |
| Messaging | Transactional email provider; WhatsApp Business API | Delivery status is recorded only from provider webhooks |
| Hosting | Managed hosting behind a CDN | The CDN sets HSTS, `frame-ancestors` and `Permissions-Policy` |

## Data model mapping

| Prototype collection (`data/*.json` → IndexedDB) | Production table(s) |
| --- | --- |
| `candidates` | `candidates`, `candidate_roles`, `candidate_links`, `candidate_files`, `status_events`, `notes`, `ratings`, `tags` |
| `campaigns` | `campaigns`, `hiring_targets` |
| `roles`, `role-questions` | `roles`, `role_categories`, `role_questions` |
| `candidate-lists` | `lists`, `list_members` |
| `interviews` | `interviews`, `interview_panel` |
| `communications`, `communication-templates` | `messages` (with provider delivery status), `templates` |
| `activity` | append-only `audit_log` |
| `settings` | `settings` (statuses, rating criteria, file rules) |

## Phases

1. **Confirm content.** CID approves roles, FAQs, recruitment policy wording, contact channels and founder material. Draft answers stay hidden until then.
2. **Backend and auth.** Real login, server-side permissions, database, audit log.
3. **Real applications.** Secure upload endpoint, consent record, confirmation email through a verified provider, duplicate detection on the server, rate limiting and bot protection.
4. **Recruitment operations.** Interview invites with calendar integration, template messaging with delivery receipts, exports generated on the server.
5. **Compliance.** A privacy notice and data-retention policy reviewed under India's DPDP Act 2023, candidate data access and deletion requests, and backups.
6. **Custom domain.** Add `CNAME` once the domain is confirmed and enforce HTTPS.

## What carries over unchanged

Page layouts and CSS, the 9-step form structure and validation rules, the status and pipeline definitions, rating criteria and weights, export column definitions and the formula-injection guard, and the accessibility patterns.
