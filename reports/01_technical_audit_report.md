# Maruti Dreamkits Nurse Portal — Complete Technical Audit (Pass 1)

> **Audit Scope & Method:** 100% read-only inspection of the live workspace codebase, runtime configuration, and active SQLite database (`data/app.db`). All findings reflect actual implemented code; zero credentials, passwords, or personal records are exposed.

---

## A. Executive Summary

The Maruti Dreamkits Nurse Portal is a **feature-rich, monolithic single-node TypeScript web application** (React 19 SPA + Express 5 API + local `better-sqlite3` database + local disk file storage). Core nurse onboarding, document verification, clinical safety screening, Verified Badge workflows, eligibility-gated care opportunities, monthly application quotas, two-stage matching, confirmed assignment lifecycle, Care Workspace (tasks, vitals, immutable notes with amendments), Nurse CRM, availability, rewards, referrals, learning, and community moderation are **genuinely implemented in SQLite with real server-side business logic and RBAC**.

However, **the application is NOT ready for multi-portal integration (Family Portal + DreamCare OS) or Vercel serverless deployment in its current state** due to six structural blockers:

| Finding | Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Local SQLite & local disk storage** cannot be shared across Vercel serverless functions or external portals | Implemented (Single-node only) | `server/db/connection.ts`, `server/services/upload.service.ts`, `data/app.db`, `private_uploads/` | **Critical** | Migrate database to Supabase PostgreSQL (`ap-south-1` Mumbai) with RLS and migrate files to private Supabase Storage buckets. |
| **OTP delivery is mocked/local-only** with no SMS/email provider; nurses cannot receive OTPs when `NODE_ENV=production` | Mocked | `server/services/auth.service.ts`, `server/controllers/auth.controller.ts` | **Critical** | Integrate a real Indian SMS/DLT (e.g., MSG91/Twilio) or Supabase Auth OTP provider before public launch. |
| **No password recovery / reset flow** exists for nurses or staff | Missing | `server/routes/auth.routes.ts`, `server/controllers/auth.controller.ts` | **High** | Implement secure OTP/email password reset or migrate identity to Supabase Auth. |
| **Unredacted Government IDs & nurse PII sent to Gemini API** during OCR | Implemented (Unredacted) | `server/controllers/nurse.controller.ts:1095`, `server/ai.ts:33-82` | **Critical** | Obtain explicit DPDP consent, execute a Data Processing Agreement (or move OCR to an approved zero-retention enterprise endpoint), and redact sensitive ID numbers where possible. |
| **No payment gateway integration** (Badge ₹500 fee & Pro subscriptions rely on manual UPI ref/receipt + Admin verification) | Partially Implemented (Manual) | `server/controllers/nurse.controller.ts:1453-1604`, `server/controllers/admin.controller.ts:778-854, 2413-2469` | **High** | Integrate Razorpay/Cashfree webhooks with server-side signature verification for automated reconciliation if self-serve payments are required. |
| **Custom single-portal identity & integer PKs** (`users.id` SQLite `AUTOINCREMENT`) incompatible with unified multi-portal auth | Implemented (Single-portal) | `server/db/migrations.ts`, `server/middleware/auth.middleware.ts` | **Critical** | Adopt Supabase Auth UUIDs (`auth.users.id`) + unified `profiles` / `user_roles` schema across Nurse Portal, Family Portal, and DreamCare OS. |

---

## B. Existing Technology Stack

| Layer | Actual Implementation | Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Frontend Framework** | React `19.1.0`, TypeScript `~5.9.3`, Vite `7.3.2`, Wouter `3.3.5` (SPA routing), TanStack React Query `5.90.21` | Implemented | `package.json`, `vite.config.ts`, `src/App.tsx` | **Low** | Keep Vite + React 19 SPA on Vercel static hosting (or migrate to Next.js only if SSR/SEO is required). |
| **UI & Styling** | Tailwind CSS `4.1.14` (`@tailwindcss/vite`), Radix UI primitives + shadcn/ui components, Framer Motion `12.23.24`, Recharts `2.15.2`, Lucide React | Implemented | `package.json`, `src/components/ui/` | **Low** | Preserve UI layer as-is during backend migration. |
| **PWA** | `vite-plugin-pwa` `2.0.0` with Workbox (`NetworkOnly` strictly enforced for `/api/*`) | Implemented | `vite.config.ts:12-88` | **Low** | Retain `NetworkOnly` for `/api/*` and add Supabase Storage signed URLs to `NetworkOnly` too. |
| **Backend Runtime** | Express `5.2.1` on Node.js `v22.23.5` executed via `tsx server.ts` (`dev` and `start` scripts) | Implemented | `package.json`, `server.ts` | **High** | Monolithic Express `app.listen(3000)` will not run natively on Vercel without refactoring into serverless handlers, Supabase Edge Functions, or hosting the API on a dedicated Node container (e.g., Cloud Run / Fly.io / Railway Mumbai). |
| **Database Engine** | Embedded SQLite via `better-sqlite3` `13.2.0` (`WAL` mode, `foreign_keys = ON`, `busy_timeout = 5000`) | Implemented | `server/db/connection.ts` | **Critical** | Replace synchronous `better-sqlite3` queries with async PostgreSQL (`@supabase/supabase-js` / `pg` / Drizzle) against Supabase Mumbai. |
| **Validation & Security** | Zod `4.x` (`server/validation/schemas.ts`), Node `crypto.scryptSync` + SHA-256 sessions, Multer `diskStorage` | Implemented | `server/validation/schemas.ts`, `server/utils/helpers.ts`, `server/services/upload.service.ts` | **Medium** | Reuse Zod schemas in the shared backend; replace Multer disk storage with signed direct-to-Supabase Storage uploads. |
| **Git / Hosting Config** | **Not a Git repository** (`fatal: not a git repository`, no `.git`, remote, or branch metadata). No `vercel.json`, `Dockerfile`, or Supabase config exists. | Missing | Workspace root `/app/applet` | **High** | Initialize Git repo, configure branch protection & CI/CD, and add deployment manifests (`vercel.json` / container config). |
| **Environment Config** | `.env.example` documents `NODE_ENV`, `PORT`, `SQLITE_DB_PATH`, `ALLOWED_ORIGINS`, `GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`. Runtime also uses undocumented `ADMIN_PASSCODE`. | Partially Implemented | `.env.example`, `server/services/auth.service.ts:159` | **Medium** | Document all env vars, remove `ADMIN_PASSCODE` backdoor in production, and configure Supabase env vars (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). |

---

## C. Database and Data Model

### Current State
- **Active Database File:** `data/app.db` (536 KB + 4.2 MB WAL), configured via `SQLITE_DB_PATH`.
- **Stale/Orphaned DB Files:** `data/maruti_dreamkits.sqlite` (4 KB, empty fallback path in `server/db/connection.ts`), `data/nurse_portal.db` (0 bytes), and leftover WAL/SHM files in `private_backups/`.
- **Migrations:** 10 sequential TypeScript migrations (`001_initial_schema` through `010_phase7_network_availability_rewards_learning_reliability`) tracked in `schema_migrations`.
- **Referential Integrity:** `PRAGMA foreign_key_check` reports **0 violations**; **53 custom indexes** exist across **48 tables**.
- **Current Data Snapshot:** Seeded demo/test dataset (`7` users: 1 admin, 1 clinical reviewer, 5 nurses; `5` profiles; `23` nurse skills; `6` nurse documents; `5` duties; `1` duty offer; `1` confirmed assignment; `2` badge applications; `63` files in `private_uploads/`).

### Complete Table Inventory (48 Tables in `data/app.db`)

| Domain | Tables (Row Counts) | Key Relationships & Notes |
| :--- | :--- | :--- |
| **Identity & Sessions** | `users` (7), `sessions` (2), `otp_codes` (13), `user_consents` (0), `privacy_requests` (0) | Integer PK `users.id`; custom SHA-256 `sessions.token_hash`; `user_consents` & `privacy_requests` exist and are wired to `/api/privacy/*`. |
| **Nurse Profile & Verification** | `nurse_profiles` (5), `nurse_skills` (23), `nurse_references` (5), `nurse_documents` (6), `document_versions` (0), `document_download_tokens` (0), `police_verifications` (5), `ai_screenings` (5), `badge_applications` (2), `verification_rules` (23) | Rich, normalized verification model. `nurse_profiles` stores redundant JSON columns (`skills_json`) alongside normalized `nurse_skills`. |
| **Marketplace, Matching & Quotas** | `duties` (5), `duty_offers` (1), `duty_candidate_decisions` (0), `subscription_plans` (2), `nurse_subscriptions` (5), `application_quota_events` (0) | `duties` contains **inline sensitive family/patient PII columns** (`family_contact_name`, `family_phone`, `exact_address`, `patient_private_notes`). No separate `families` or `patients` tables exist. |
| **Confirmed Assignments & Care Workspace** | `assignments` (1), `assignment_status_history` (1), `assignment_care_tasks` (0), `assignment_vitals` (0), `assignment_care_notes` (0), `assignment_note_amendments` (0) | Links via `patient_ref_code` (`PAT-YYYY-NNNN`) string only — **no foreign key to a `patients` or `family_users` table**. Notes are immutable with append-only `assignment_note_amendments`. |
| **Network, CRM, Rewards & Learning (Phase 7)** | `nurse_crm_notes` (0), `nurse_referrals` (0), `reward_rules` (5), `reward_cycles` (1), `reward_ledger` (2), `learning_modules` (7), `learning_completions` (0), `duty_reliability_records` (1), `targeted_announcements` (0) | Full schema & endpoints implemented in `server/controllers/network.controller.ts`. |
| **Comms, Enquiries, Governance & Community** | `notifications` (3), `admin_messages` (0), `support_messages` (0), `family_care_enquiries` (0), `agency_demo_enquiries` (0), `community_posts` (3), `community_comments` (2), `community_likes` (0), `community_reports` (0), `audit_logs` (14), `platform_settings` (12), `schema_migrations` (10) | `family_care_enquiries` & `agency_demo_enquiries` capture public leads only (not linked to authenticated family/agency accounts). |

### Database & Storage Audit Findings

| Finding | Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **SQLite-specific DDL & syntax throughout** (`INTEGER PRIMARY KEY AUTOINCREMENT`, `datetime('now')`, `TEXT` JSON blobs, `BEGIN IMMEDIATE`, `0/1` booleans) | Implemented (SQLite-bound) | `server/db/migrations.ts`, all `server/controllers/*.ts` | **Critical** | Rewrite schema in PostgreSQL (`UUID` PKs, `TIMESTAMPTZ`, `JSONB`, `BOOLEAN`, `ENUM`/check constraints, row-level locking via `SELECT ... FOR UPDATE`). |
| **No `families` or `patients` entities** — family contact info lives denormalized on `duties`, and `assignments.patient_ref_code` is an unlinked synthetic string | Missing | `server/db/migrations.ts` (`duties`, `assignments`), `server/services/assignment.service.ts:228` | **Critical** | Create normalized `families`, `patients`, and `care_requests` tables in Supabase PostgreSQL and replace synthetic `patient_ref_code` with a real `patient_id UUID` FK. |
| **Local disk file storage (`private_uploads/`)** with 63 files, no encryption at rest, no antivirus scanning, and no cloud persistence | Implemented (Local-only) | `server/services/upload.service.ts`, `private_uploads/` | **Critical** | Move all documents, profile photos, and payment receipts to private Supabase Storage buckets (`nurse-documents`, `profile-photos`, `payment-receipts`) with signed short-lived URLs and RLS policies. |
| **Stale DB files & uncleaned backup WALs** in workspace | Hardcoded/Orphaned | `data/maruti_dreamkits.sqlite`, `data/nurse_portal.db`, `private_backups/` | **Medium** | Remove orphaned DB files from deployment artifacts and configure automated Supabase PITR backups. |
| **Redundant dual storage of skills** (`nurse_profiles.skills_json` + `nurse_skills` table) | Implemented (Redundant) | `server/controllers/nurse.controller.ts:546-702` | **Low** | Make `nurse_skills` the single source of truth in PostgreSQL and drop `skills_json`. |

---

## D. Authentication and Permissions

| Finding | Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Custom password + opaque session auth** (`scryptSync` + 16-byte salt + `timingSafeEqual`; 24h SHA-256 hashed Bearer tokens in `sessions` table) | Implemented | `server/utils/helpers.ts`, `server/services/auth.service.ts`, `server/middleware/auth.middleware.ts` | **Medium** | Replace with Supabase Auth JWTs (or shared OIDC/JWT issuer) so Nurse Portal, Family Portal, and DreamCare OS share unified SSO/session governance. |
| **In-memory Bearer token on frontend** (`src/lib/api.ts:3`, never written to `localStorage`/`sessionStorage`) — good XSS defense, but **page refresh logs the user out completely** | Implemented (Volatile UX) | `src/lib/api.ts:1-11`, `src/context/auth-context.tsx:108-141` | **Medium** | Switch to `HttpOnly; Secure; SameSite=Lax` cookies (or Supabase Auth cookie/SSR helpers) so sessions survive reload without exposing tokens to JS. |
| **OTP verification is MOCKED / non-deliverable in production** (`devOtpPreview` returned in non-prod; no SMS/Email gateway exists, so `NODE_ENV=production` cannot deliver codes) | Mocked | `server/services/auth.service.ts:95-145`, `server/controllers/auth.controller.ts:141-208` | **Critical** | Integrate a real Indian DLT-compliant SMS OTP gateway (MSG91/Twilio/Supabase Phone Auth) and Email OTP provider. |
| **Password reset / forgot password flow** | Missing | `server/routes/auth.routes.ts` | **High** | Implement OTP/email-verified password reset with session revocation. |
| **RBAC roles & server-side enforcement** (`nurse`, `admin`, `clinical_reviewer` with 16 permissions in `ROLE_PERMISSIONS`, enforced via `requireAuth`, `requireRole`, `requirePermission`) | Implemented | `server/middleware/auth.middleware.ts`, `server/routes/*.ts` | **Low** | Preserve server-side RBAC and mirror it into PostgreSQL Row-Level Security (RLS) policies; extend roles for `family_member`, `super_admin`, `coordinator`, and `agency_admin` for DreamCare OS. |
| **Undocumented `ADMIN_PASSCODE` env backdoor** bypasses individual password verification for `admin@marutidreamkits.com` | Implemented (Risky) | `server/services/auth.service.ts:159-185` | **High** | Remove shared env passcode bypass before production; enforce individual Admin credentials + MFA. |
| **Preview test-login endpoints** (`/api/auth/test-nurse`, `/api/auth/test-reviewer`) lack rate limiting; gated only by `NODE_ENV !== 'production'` | Implemented (Dev-only) | `server/routes/auth.routes.ts:27-28`, `server/controllers/auth.controller.ts` | **Medium** | Strip test-login routes entirely from production builds (not just runtime `NODE_ENV` checks). |
| **In-memory rate limiting** (`Map` in process memory for auth & enquiries) | Partially Implemented | `server/middleware/rateLimit.middleware.ts` | **High** | Replace with distributed Redis/Upstash or edge rate limiting (Vercel WAF / Supabase Edge) because in-memory Maps reset per serverless invocation. |
| **Account lockout** (5 failed logins → 15-minute `locked_until`) | Implemented | `server/services/auth.service.ts`, `server/controllers/auth.controller.ts:212-255` | **Low** | Retain lockout policy in shared auth layer. |
| **Multi-portal user role gaps** (`family` and `agency` authenticated roles do not exist in `users.role` constraint) | Missing | `server/db/migrations.ts` | **High** | Add `family`, `agency_admin`, `operations_coordinator` roles in shared Supabase identity schema. |

---

## E. Nurse Registration and Profile

| Finding | Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Registration flow** collects full name, email, 10-digit Indian mobile, password, optional referral code, and records DPDP consent in `user_consents` | Implemented | `server/controllers/auth.controller.ts:35-139`, `src/pages/public/AuthPages.tsx` | **Medium** | Blocked in production until real OTP delivery is wired (see Section D). |
| **Comprehensive nurse profile schema** (personal, emergency contact, current/permanent address, coordinates, languages, qualification, institution, council registration & expiry, experience, clinical summary, normalized skills, shift/duration/compensation preferences, travel radius, 4 declarations) | Implemented | `server/controllers/nurse.controller.ts:439-741`, `nurse_profiles`, `nurse_skills`, `nurse_references` | **Low** | Map directly to `nurse_profiles`, `nurse_skills`, `nurse_references` in Supabase PostgreSQL. |
| **Credential locking & automatic re-review trigger** (editing qualification/council/reg no/expiry or skills on an `Approved` profile automatically flips status back to `Under Review`, sets `re_review_required = 1`, locks credentials, and audits) | Implemented | `server/controllers/nurse.controller.ts:446-545, 704-721` | **Low** | Preserve this exact business invariant in the shared backend/DB triggers. |
| **Profile photo upload & private serving** (JPG/PNG ≤ 3 MB via Multer; `GET /api/nurse/photo/:userId` restricted to owner/Admin/Clinical Reviewer) | Implemented (Local disk) | `server/controllers/nurse.controller.ts:743-790`, `server/services/upload.service.ts` | **High** | Migrate storage to private Supabase Storage bucket with signed URLs; add magic-byte file verification (currently relies on Multer MIME/extension checks). |
| **Profile completion calculator** dynamically validates all required fields, baseline docs, police consent, screening, and skills before allowing submission | Implemented | `server/services/status.service.ts`, `server/controllers/nurse.controller.ts:1377-1451` | **Low** | Keep server-side `readyToSubmit` enforcement intact. |
| **Nurse Availability Manager** (status, preferred localities, travel area, shift timing, 12h/24h, visiting/live-in, short/long-term, working days, earliest joining date) | Implemented | `server/controllers/network.controller.ts:317-418`, `src/pages/nurse/NurseNetworkPages.tsx` | **Low** | Wire availability status directly into DreamCare OS real-time dispatch filters. |

---

## F. Verification and Assessment

| Finding | Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Document vault with version history** (PDF/JPG/PNG ≤ 5 MB, locks `Verified` docs against overwrite, archives prior uploads into `document_versions`) | Implemented (Local disk) | `server/controllers/nurse.controller.ts:819-937`, `nurse_documents`, `document_versions` | **High** | Migrate file blobs to private Supabase Storage and enforce magic-byte validation + optional malware scan. |
| **Private document download tokens** (`POST /api/documents/:docId/download-token` issues single-use 60-second SHA-256 hashed token; `GET /api/documents/:docId/file` verifies token or Bearer auth, enforces owner/staff RBAC, and audit-logs privileged access) | Implemented | `server/controllers/nurse.controller.ts:939-1057`, `document_download_tokens` | **Low** | Replace with Supabase Storage `createSignedUrl(path, 60)` generated server-side after RBAC check + audit log. |
| **AI Document OCR (`runDocumentOcr`)** sends raw document bytes + nurse full name, DOB, and council reg no to Gemini `gemini-4-hydrogen`; falls back to deterministic metadata checks if key missing/errors | Implemented (Privacy Risk) | `server/controllers/nurse.controller.ts:1059-1172`, `server/ai.ts:33-138` | **Critical** | See Section I & J: address DPDP PII transfer risk, replace hardcoded preview model ID, and add per-user rate limit on OCR endpoint (currently none). |
| **Police verification workflow** (nurse submits consent + address history + police station; Admin tracks statuses through `Verified`/`Issue Found`; no external police API integration) | Implemented (Manual Ops) | `server/controllers/nurse.controller.ts:1174-1242`, `server/controllers/admin.controller.ts:716-776`, `police_verifications` | **Medium** | Expected manual workflow; optionally integrate Indian BGV API (e.g., AuthBridge / IDfy / Gridlines) in DreamCare OS later. |
| **Clinical safety screening** (10-question MCQ + short-answer exam; deterministic MCQ grading + optional Gemini advisory scoring + mandatory human `Clinical Reviewer` sign-off) | Implemented | `server/controllers/nurse.controller.ts:1244-1375`, `server/controllers/admin.controller.ts:580-640`, `ai_screenings` | **Low** | Retain human-in-the-loop sign-off; add rate limiting on re-submission to prevent brute-forcing/Gemini quota abuse. |
| **Verified Badge (₹500) & Clinical Competency Assessment** (manual UPI/payment reference + receipt upload → Admin verifies payment → slot booking unlocks → Admin/Clinical Reviewer scores 4 domains & awards badge with configurable validity) | Partially Implemented (Manual Payment) | `server/controllers/nurse.controller.ts:1453-1651`, `server/controllers/admin.controller.ts:339-392, 778-942`, `badge_applications` | **High** | Integrate Razorpay/Cashfree checkout + server-side webhook verification if self-serve online payment is expected; otherwise clearly mark as manual bank/UPI reconciliation. |
| **Risk-based verification rules** (`23` configurable rules in `verification_rules` mapping care categories/skills to min qualification, experience, council reg, police check, skill evidence, competency assessment, and Verified Badge) | Implemented | `server/controllers/admin.controller.ts:972-1031`, `verification_rules` | **Low** | Migrate directly to DreamCare OS governance settings. |

---

## G. Opportunities and Applications

| Finding | Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Eligibility-gated marketplace** (nurses only see `Open`/`Offered` duties if account is active, profile is `Approved`, and they pass all mandatory gates via `evaluateNurseEligibilityForDuty`) | Implemented | `server/controllers/nurse.controller.ts:262-366`, `server/services/marketplace.service.ts` | **Low** | Maintain strict server-side eligibility projection in PostgreSQL/API layer. |
| **Strict family/patient PII masking** (`sanitizeOpportunityForNurse` & `sanitizeNurseApplicationRow` strip `family_contact_name`, `family_phone`, `exact_address`, `patient_private_notes`, and exact `lat/lng`) | Implemented | `server/services/marketplace.service.ts`, `server/controllers/admin.controller.ts:1083-1088` | **Low** | Enforce at the database layer via Supabase PostgreSQL Views + RLS so raw family PII cannot leak even if an endpoint bug occurs. |
| **Free tier 1-application/month quota enforcement** (runs inside `BEGIN IMMEDIATE` transaction, checks `subscription_plans` (`free`: ₹0 / 1 app; `pro`: ₹299 / 15 apps), counts immutable `application_quota_events` keyed by `(nurse_id, month_ist)` in `Asia/Kolkata`, returns `429 MONTHLY_APPLICATION_LIMIT_REACHED`; withdrawn apps remain counted) | Implemented (Server-enforced) | `server/services/marketplace.service.ts`, `application_quota_events`, `subscription_plans`, `nurse_subscriptions` | **Medium** | Re-implement using PostgreSQL transactional advisory lock or `SERIALIZABLE`/row-level lock on `nurse_subscriptions` to prevent race conditions under concurrent Vercel serverless requests. |
| **Pro subscription billing** (plans exist in DB and Admin can manually assign/upgrade a nurse via `PUT /api/admin/applications/:userId/subscription`; **no nurse self-serve payment/checkout or auto-renewal exists**) | Partially Implemented (Admin-assigned only) | `server/controllers/admin.controller.ts:2358-2469` | **High** | Integrate Razorpay Subscriptions / Payment Links with webhook lifecycle (`active`, `past_due`, `cancelled`, `expired`) before launching paid plans. |
| **Formal duty offer & dual-party confirmation workflow** (Draft → Sent → Viewed → Nurse Accept/Decline/Clarify → Admin records Family Agreement → Admin confirms Assignment; duplicate confirmation blocked) | Implemented | `server/controllers/nurse.controller.ts:1690-1823`, `server/controllers/admin.controller.ts:1615-2114`, `duty_offers` | **Medium** | Connect `family_agreement_status` to actual authenticated Family Portal approval events instead of Admin-only manual recording. |
| **Two-stage matching engine** (Stage A hard eligibility gates + Stage B configurable weighted scoring across 6 factors summing to 100% + Haversine distance; manual override audit-logged) | Implemented (Deterministic) | `server/services/matching.service.ts`, `server/controllers/admin.controller.ts:1330-1613` | **Low** | Note: `rankNursesForDutyWithGemini` in `server/ai.ts` is **dead/unused code** superseded by deterministic `matching.service.ts`. Remove dead AI ranking code or explicitly wire it as opt-in. |
| **Confirmed Assignments & Care Workspace** (7 lifecycle statuses, status history, strict owner-only access, pre-activation masking, auto-revocation on Completed/Cancelled/On Hold/Disputed, daily care tasks with exception alerts, vital sign range validation & auto-flagging, immutable care notes with append-only amendments) | Implemented | `server/controllers/assignment.controller.ts`, `server/services/assignment.service.ts`, `assignments`, `assignment_*` | **Low** | Strong clinical data model; add `patient_id` & `family_id` foreign keys in Supabase so the Family Portal can subscribe to approved care summaries in real time. |
| **Family-ready care export package** (`GET /api/assignments/:assignmentId/family-export` returns JSON labeled `"Structured Local Export (No Live Family Sync Active)"`) | Partially Implemented (Export only) | `server/services/assignment.service.ts:540-646`, `server/controllers/assignment.controller.ts:595-618` | **Medium** | Replace manual JSON export with live, RLS-governed Family Portal read views in shared Supabase PostgreSQL. |

---

## H. Admin Functionality

| Module | Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Admin Dashboard & Analytics** (16+ dynamic SQLite metrics, date-range filters, status breakdowns, filterable audit feed — **zero hardcoded/mocked KPIs**) | Implemented | `server/services/dashboard.service.ts`, `server/controllers/admin.controller.ts:73-94` | **Low** | Port aggregate queries to PostgreSQL materialized views / RPCs in DreamCare OS. |
| **Application Review & Verification Console** (approve/reject/correction/suspend/reinstate, document review, police verification, clinical screening review, skill competency assessment, Verified Badge payment & practical scoring) | Implemented | `server/controllers/admin.controller.ts:96-942`, `src/pages/admin/AdminApplicationDetailPage.tsx` | **Low** | Consolidate into DreamCare OS Supply/Credentialing module. |
| **Duty Creation, Risk Classification, Matching & Offer Confirmation** | Implemented | `server/controllers/admin.controller.ts:1033-2114`, `src/pages/admin/AdminDutiesPage.tsx` | **Medium** | Link duty creation to incoming Family Portal care requests so Admin doesn't re-key family details manually. |
| **Nurse CRM, Network Directory, Duplicate Detection & CSV Export** (includes CSV formula-injection neutralization `escapeCsvCell`) | Implemented | `server/controllers/network.controller.ts`, `src/pages/admin/AdminNetworkPage.tsx` | **Low** | Add audit logging on every CSV export and restrict export to `admin` role only. |
| **Rewards, Referrals, Learning Modules, Reliability & Targeted Announcements** | Implemented | `server/controllers/network.controller.ts` | **Medium** | Targeted announcements currently deliver only in-app `notifications` rows (no push/SMS/WhatsApp). |
| **Family & Agency Enquiries Inbox** (`agency_demo_enquiries` & `family_care_enquiries` with honeypot + 15-min duplicate guard; "For Agencies" UI removed from public nav while backend enquiry routes and Admin Enquiries UI still exist) | Partially Implemented (Backend active, Agency public route removed) | `server/controllers/enquiry.controller.ts`, `server/routes/enquiry.routes.ts`, `src/pages/admin/AdminEnquiriesPage.tsx` | **Low** | Decide whether to retire `/api/enquiries/agency-demo` or route it to DreamCare OS B2B CRM; migrate family enquiries to the Family Portal. |
| **Staff Management & Role Assignment** (create `admin` / `clinical_reviewer`, deactivate accounts with immediate session kill, self-lockout & last-admin protection) | Implemented | `server/controllers/admin.controller.ts:2255-2356` | **Low** | Expand into multi-role DreamCare OS IAM with MFA. |
| **Community Moderation, Admin Messaging & Support Desk** | Implemented | `server/controllers/community.controller.ts`, `server/controllers/admin.controller.ts:2116-2253` | **Low** | Keep in shared backend; connect support/messaging to email/WhatsApp alerts. |

---

## I. AI and Third-Party Integrations

| Integration | Actual Usage & Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Google Gemini (`@google/genai` `^3.6.1`)** | **Implemented** with hardcoded `MODEL_ID = 'gemini-4-hydrogen'`. Active callers: (1) `analyzeDocumentWithGemini` (OCR + mismatch check), (2) `evaluateScreeningWithGemini` (screening brief), (3) `moderateCommunityContent` (regex + AI moderation). **Unused/Dead code:** `rankNursesForDutyWithGemini`. | `server/ai.ts`, `server/services/ai.service.ts`, `server/controllers/nurse.controller.ts:1095,1295`, `server/controllers/community.controller.ts:81,147` | **Critical** | 1. Move model ID to an env var (`GEMINI_MODEL_ID`) using a GA stable model.<br>2. Address raw PII/ID document transmission to Gemini (DPDP consent + enterprise zero-retention terms).<br>3. Add per-user rate limits on OCR & screening endpoints.<br>4. Remove dead `rankNursesForDutyWithGemini`. |
| **Google Maps (`@vis.gl/react-google-maps` `1.10.2`)** | **Implemented** for Indian locality autocomplete (`AutocompleteSuggestion`) + travel radius map pin. Uses hardcoded `mapId="DEMO_MAP_ID"`. `GET /api/meta` publicly exposes `googleMapsApiKey` (browser key). | `src/components/maps/ServiceAreaMap.tsx`, `server/routes/index.ts:96` | **Medium** | Restrict the browser API key strictly by HTTP referrer (`*.marutidreamkits.com/*`) and API scope (Maps JS + Places only), replace `DEMO_MAP_ID` with a production Map ID, and stop serving the key redundantly from `/api/meta`. |
| **Payment Gateway (Razorpay / Stripe / PayU)** | **Missing** — zero SDKs, routes, or webhooks exist. Verified Badge ₹500 fee uses manual UPI reference + receipt upload; Pro subscriptions are Admin-assigned only. | `package.json`, `server/controllers/nurse.controller.ts:1453`, `server/controllers/admin.controller.ts:2413` | **High** | Integrate Razorpay (Indian UPI/cards/subscriptions) with HMAC webhook verification in the shared backend. |
| **SMS / WhatsApp / Email Notifications** | **Missing** — zero providers (no MSG91, Twilio, SendGrid, Resend, Nodemailer, FCM/WebPush). All notifications are rows in SQLite `notifications` table only. | `server/services/audit.service.ts`, `package.json` | **Critical** | Integrate MSG91/Twilio (DLT SMS + WhatsApp Business API) and Resend/SES (transactional email) for OTPs, duty offers, and critical vital escalations. |
| **Supabase / External Backend** | **Missing** — zero `@supabase/*` packages, schemas, or API bridges exist. | `package.json` | **Critical** | Provision Supabase project in Mumbai (`ap-south-1`) as the unified backend/DB/Auth/Storage layer. |

---

## J. Security and Privacy Findings

| # | Finding | Status | Location | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Unredacted Government IDs & PII sent to third-party Gemini API** (`analyzeDocumentWithGemini` sends raw base64 ID/certificate + full name, DOB, registration no) | Implemented | `server/controllers/nurse.controller.ts:1095`, `server/ai.ts:33-82` | **Critical** | Require explicit DPDP notice/consent for AI processing, use zero-data-retention Vertex AI (`asia-south1` Mumbai) or compliant enterprise Gemini API, and avoid sending Aadhaar raw images when masked Aadhaar suffices. |
| 2 | **Unauthenticated public files in `public/assets/aistudio/`** — contains an uploaded PDF (`be10XGPT___Nure_Care_App__081471c3.pdf`) and two mobile screenshots publicly served without auth | Hardcoded (Static Asset) | `public/assets/aistudio/` | **High** | Audit and remove non-brand uploaded files (PDF and screenshots) before public deployment; keep only the approved logo. |
| 3 | **Undocumented `ADMIN_PASSCODE` environment backdoor** grants Admin access bypassing password hash verification | Implemented | `server/services/auth.service.ts:159-185` | **High** | Remove env passcode bypass in production and enforce per-admin strong passwords + MFA. |
| 4 | **No rate limiting on AI/OCR, screening, or document upload endpoints** | Missing | `server/routes/nurse.routes.ts`, `server/middleware/rateLimit.middleware.ts` | **High** | Add distributed per-user rate limits on OCR, screening, uploads, and community posting. |
| 5 | **Missing `Content-Security-Policy` (CSP), `Strict-Transport-Security` (HSTS), and `X-Frame-Options` headers** | Partially Implemented | `server.ts:28-63` | **Medium** | Add strict CSP, HSTS (`max-age=31536000; includeSubDomains`), and `frame-ancestors 'none'` in production. |
| 6 | **File upload validation relies on MIME/extension only** without magic-byte inspection or antivirus scanning | Partially Implemented | `server/services/upload.service.ts` | **Medium** | Validate file signatures (magic bytes) before saving and serve all user uploads from a separate storage domain (`*.supabase.co`). |
| 7 | **DPDP / Legal configuration contains unapproved placeholders** (`[PENDING BUSINESS APPROVAL]`) | Hardcoded (Placeholder) | `server/config/constants.ts:670-680`, `platform_settings` | **High** | Populate legally approved Indian DPDP Act 2023 disclosures, Grievance Officer details, and retention schedules before public launch. |
| 8 | **Positive Security Controls Verified:** Parameterized SQL queries across all inspected controllers, `scryptSync` + `timingSafeEqual`, SHA-256 hashed sessions & single-use 60s download tokens, `Cache-Control: private, no-store` on `/api/*`, `NetworkOnly` Workbox rule for `/api/*`, CSV formula-injection escaping, no `localStorage` token storage. | Implemented | `server.ts`, `vite.config.ts`, `src/lib/api.ts`, `server/controllers/*.ts` | **Low** | Preserve every one of these defenses during the Supabase/Vercel migration. |

---

## K. Shared Backend Readiness (Nurse Portal + Family Portal + DreamCare OS)

**Overall Readiness Verdict: `Not Ready — Requires Backend & Database Re-platforming (Schema & Domain Logic are ~75% Reusable)`**

| Dimension | Readiness | Concrete Gap / Evidence | Risk | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Database Portability** | **Not Ready** | Embedded single-file SQLite (`data/app.db`) cannot be accessed by Family Portal or DreamCare OS. | **Critical** | Migrate to a single shared **Supabase PostgreSQL (`ap-south-1` Mumbai)** database. |
| **Identity & Multi-Portal Auth** | **Not Ready** | Custom `users` table with integer PKs, 3 hardcoded roles (`nurse`, `admin`, `clinical_reviewer`), and volatile in-memory Bearer token. No `family` or `agency` roles. | **Critical** | Unify authentication on **Supabase Auth** (UUIDs, JWT custom claims / `user_roles` table, `HttpOnly` session cookies). |
| **Family & Patient Data Linkage** | **Not Ready** | No `families`, `patients`, or `care_requests` tables. Family contact PII is stored inline on `duties`, and `assignments.patient_ref_code` is a synthetic string (`PAT-2026-0001`). | **Critical** | Introduce `families`, `patients`, `care_requests`, and `family_agreements` tables; link `duties.care_request_id` and `assignments.patient_id` via real UUID foreign keys. |
| **File & Document Sharing** | **Not Ready** | Private documents and photos reside on local container disk (`private_uploads/`). | **Critical** | Centralize on **Supabase Storage** private buckets with RLS policies. |
| **Real-Time Sync & Care Workspace** | **Partially Ready** | `assignments`, `assignment_care_tasks`, `assignment_vitals`, `assignment_care_notes`, and `assignment_note_amendments` already have clean relational schemas and strict access rules, plus a structured `buildFamilyReadyAssignmentPackage` contract. | **Medium** | Expose RLS-filtered Supabase Realtime subscriptions / views on `assignment_care_tasks`, `assignment_vitals`, and `assignment_care_notes`. |
| **Vercel Serverless Compatibility** | **Not Ready** | Monolithic `server.ts` binds port `3000`, uses synchronous native C++ `better-sqlite3`, in-memory `Map` rate limiters, and local filesystem writes. | **Critical** | Deploy React SPA frontends on **Vercel** and run shared backend API via **Mumbai Node container + Supabase Edge Functions** talking asynchronously to Supabase PostgreSQL + Upstash Redis. |

---

## L. Migration Requirements (Target: Vercel + Supabase PostgreSQL Mumbai)

1. **Database Schema Translation (SQLite → Supabase PostgreSQL `ap-south-1`):**
   - Convert all 48 tables from SQLite DDL to versioned Supabase SQL migrations (`UUID` PKs, `TIMESTAMPTZ`, `JSONB`, `BOOLEAN`, `ENUM`/check constraints).
   - Split family PII out of `duties` into `families` and `patients` tables; add `care_requests`.
   - Replace `BEGIN IMMEDIATE` quota enforcement with a PostgreSQL RPC using `SELECT ... FOR UPDATE` on `nurse_subscriptions` + `application_quota_events`.
   - Implement **Row-Level Security (RLS)** on all tables.
2. **Authentication Migration:**
   - Replace custom `sessions` + `otp_codes` + `scryptSync` with **Supabase Auth** (Email + Indian Mobile OTP via MSG91/Twilio hook).
   - Store RBAC roles in `user_roles` + JWT custom claims; remove `ADMIN_PASSCODE` and dev test logins.
   - Migrate frontend auth from volatile in-memory Bearer token to `HttpOnly` cookie session persistence.
3. **Storage Migration (`private_uploads/` → Supabase Storage):**
   - Create 3 private buckets: `nurse-documents`, `nurse-photos`, `payment-receipts` with 60s signed URLs + audit logging.
   - Remove unused non-brand files from `public/assets/aistudio/`.
4. **Backend API Refactoring:**
   - Port Express business services to async PostgreSQL queries + Upstash Redis rate limiting.
   - Integrate MSG91 (SMS/WhatsApp), Resend/SES (Email), Razorpay (Payments/Webhooks), and Vertex AI Mumbai (ZDR).
5. **Deployment & Repo Hygiene:**
   - Initialize Git repository, CI/CD, Vercel SPA rewrites, and strict CSP/HSTS headers.

---

## M. Critical Risks

| Priority | Risk | Business / Clinical Impact | Trigger / Root Cause |
| :--- | :--- | :--- | :--- |
| **P0 — Critical** | **Complete registration failure in production** | Zero new nurses can verify accounts or log in via OTP when `NODE_ENV=production`. | `issueOtp()` has no SMS/email transport; `devOtpPreview` is suppressed in production. |
| **P0 — Critical** | **Data loss & inability to connect Family Portal / DreamCare OS** | Deploying current SQLite + local disk app on Vercel will fail or lose all nurse profiles, documents, and clinical logs. | `better-sqlite3` (`data/app.db`) and `multer.diskStorage` (`private_uploads/`) rely on single-host local disk. |
| **P0 — Critical** | **DPDP Act 2023 & Healthcare Privacy Non-Compliance** | Regulatory exposure from transmitting unredacted Indian Government IDs to a preview Gemini model without ZDR guarantees, plus unapproved legal placeholders. | `server/ai.ts:33-82`, `server/config/constants.ts:670-680`. |
| **P1 — High** | **Privilege / Security Exposure via Backdoor & Public Assets** | Shared `ADMIN_PASSCODE` bypasses individual admin accountability; unauthenticated PDF/screenshots exposed under `/assets/aistudio/`; AI OCR endpoint unthrottled. | `server/services/auth.service.ts:159`, `public/assets/aistudio/`, `server/routes/nurse.routes.ts`. |
| **P1 — High** | **Revenue & Ops Bottleneck on Payments** | Badge fees (₹500) and Pro subscriptions cannot scale without automated payment verification and renewal handling. | No Razorpay/payment gateway; manual UPI/Admin assignment only. |
| **P1 — High** | **Session Loss on Browser Refresh** | Nurses on mobile lose logged-in state on reload/PWA resume. | Token stored strictly in JS module variable `inMemoryToken` (`src/lib/api.ts:3`). |

---

## N. Recommended Next Steps (Sequenced Execution Plan)

1. **Immediate Pre-Migration Hygiene (Week 1):** Initialize Git repo, purge unauthenticated non-logo files in `public/assets/aistudio/`, finalize DPDP Act 2023 legal disclosures, and referrer-restrict Google Maps browser key.
2. **Provision Shared Foundation — Supabase Mumbai (`ap-south-1`) (Weeks 1–2):** Translate 48 SQLite tables into PostgreSQL UUID migrations + `families`, `patients`, `care_requests`, `user_roles`, `payment_transactions`; enable RLS and private Storage buckets.
3. **Unify Auth, OTP & Comms (Weeks 2–3):** Migrate to Supabase Auth + MSG91 DLT SMS OTP + password recovery + `HttpOnly` cookies; remove `ADMIN_PASSCODE` and dev test-login routes.
4. **Refactor Backend Services & Payments (Weeks 3–4):** Port Express services to async PostgreSQL + Upstash Redis; move AI calls to Vertex AI Mumbai ZDR; integrate Razorpay checkout & webhooks.
5. **Connect Family Portal & DreamCare OS (Weeks 5–6):** Point `nurse.marutidreamkits.com` (Vercel) to the shared backend; build Family Portal intake & RLS-governed live Care Workspace views; extract `/admin/*` into DreamCare OS.

---

## Current Architecture Diagram (As Actually Implemented)

```mermaid
flowchart TB
    subgraph Client["Browser / Mobile PWA (React 19 + Vite 7 + Wouter + Tailwind 4)"]
        PublicUI["Public Website\n(/, /how-it-works, /homecare-services,\n/legal, /register, /login)"]
        NurseUI["Nurse Portal\n(/nurse/dashboard, profile, documents,\npolice, screening, badge, duties,\nassignments, workspace, rewards, learning)"]
        AdminUI["Admin & Clinical Reviewer Console\n(/admin/dashboard, applications,\nduties, matching, network, enquiries)"]
        MemAuth["In-Memory Bearer Token\n(src/lib/api.ts — lost on refresh)"]
        SW["Workbox Service Worker\n(NetworkOnly for /api/*)"]
        MapsWidget["ServiceAreaMap\n(@vis.gl/react-google-maps\nDEMO_MAP_ID)"]
    end

    subgraph Monolith["Single-Process Node.js 22 Server (server.ts — Port 3000)"]
        Express["Express 5 API + Vite/Static SPA\n(Strict CORS, no-store on /api/*)"]
        RateLimit["In-Memory Map Rate Limiter\n(Auth & Enquiries only)"]
        AuthMW["Auth & RBAC Middleware\n(nurse | admin | clinical_reviewer\n+ 16 permissions)"]
        
        subgraph Routes["REST API Routers (/api/*)"]
            RAuth["auth.routes\n(scrypt + SHA-256 sessions\nMocked OTP / No Password Reset\nADMIN_PASSCODE env bypass)"]
            RNurse["nurse.routes\n(Profile, Docs, 60s Download Tokens,\nPolice, Screening, Manual Badge Pay,\nEligibility Marketplace, IST Quota)"]
            RAdmin["admin.routes\n(16 Dynamic KPIs, Reviews,\nTwo-Stage Deterministic Matching,\nManual Family Agreement, Staff)"]
            RAssign["assignment.routes\n(Care Workspace, Tasks, Vitals,\nImmutable Notes + Amendments,\nLocal JSON Family Export)"]
            RNet["network / community / enquiry / privacy\n(CRM, CSV Export, Rewards, Learning,\nCommunity Moderation, DPDP Consents)"]
        end

        Multer["Multer diskStorage\n(MIME/Size checks only)"]
    end

    subgraph LocalStorage["Local Container Disk (NOT Shared / NOT Serverless-Safe)"]
        SQLite[("SQLite WAL: data/app.db\n48 Tables | 53 Indexes | 10 Migrations\n(Orphan DBs in data/ & private_backups/)")]
        DiskFiles[("private_uploads/\n(63 local files)")]
        PublicStatic[("public/assets/aistudio/\n(Logo + unauth PDF & screenshots)")]
    end

    subgraph External["External APIs & Missing Integrations"]
        Gemini["Google Gemini API\n(@google/genai — gemini-4-hydrogen)\nReceives unredacted IDs/PII for OCR,\nScreening Brief & Moderation"]
        GMaps["Google Maps JS & Places API\n(Browser key via VITE env & /api/meta)"]
        Missing["MISSING INTEGRATIONS\n- SMS/Email OTP Gateway\n- Payment Gateway (Razorpay)\n- Supabase PostgreSQL / Storage\n- Live Family Portal / DreamCare OS Sync"]
    end

    PublicUI & NurseUI & AdminUI --> MemAuth
    MemAuth -->|"HTTPS + Bearer Token"| Express
    PublicUI -->|"Static Assets"| PublicStatic
    MapsWidget --> GMaps

    Express --> RateLimit --> AuthMW --> Routes
    Routes -->|"Sync better-sqlite3"| SQLite
    RNurse & RAdmin --> Multer --> DiskFiles
    RNurse & RNet -->|"OCR / Screening / Moderation"| Gemini
    RAuth -.->|"No provider (devOtpPreview only)"| Missing
    RNurse -.->|"Manual UPI Ref / Admin Verify"| Missing
    RAssign -.->|"Local JSON Export Only"| Missing
```
