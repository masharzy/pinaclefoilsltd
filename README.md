# Pinnacle Foils Limited ERP — Firebase + Next.js + Google Drive

A **security-first starter application** for a foil packaging business, derived from the supplied 2026 Bill Entry, September Outstanding and Opsonin company ledger Excel examples. It includes a public corporate website and a private staff portal. This is NOT production certified, and no real Firebase or Google credentials are bundled.

## Included

- Public pages: home, company, solutions, quality, contact with the company name, Dhaka address, industry and phone taken from the supplied registration screenshot / challan. Confirm before public release.
- Staff login: Firebase Authentication (email+password), no registration page.
- Server RBAC: stored in Firestore `staff/{uid}`, checked on **each** private request, including menu access.
- Firestore `deny all` client rules. All business reads/writes via Next.js API with Firebase Admin SDK.
- Roles: owner/admin/manager/billing/accounts/viewer; allowlist of per-user permissions.
- Bills: draft, post, void; no silent post edits; automatic serial numbers; optional printed Bill Date, separate Posting Date; product net kg, wastage kg, price per kg, VAT (default 15%); PO/Order/GRN/Challan fields; print.
- Delivery challans: separate, sequential numbering, dated quantities, print.
- Company and product directory, encrypted company address and phone.
- Company-level payments: Cheque, AIT, Reject and Cylinder adjustments.
- Excel-shaped reports: 14-column monthly Bill Entry, monthly Outstanding by company (click to open its monthly account sheet), yearly Company Ledger; CSV export.
- AES-256-GCM-encrypted private Google Drive files: up to 4 MB each for the current upload route; authenticated download via server.
- Daily **encrypted** Firestore snapshot at 01:00 Bangladesh via Vercel Cron; Drive upload; owner preview and **merge restore**. Restoration excludes existing staff permissions and audit logs to avoid security rollback. Attachments are already on Drive and the database backup stores their metadata, not an independent second copy of attachment bytes.
- AES-256-GCM archive encryption with a server-held 32-byte key; no homegrown cryptographic algorithm.
- Audit log for writes, user management, serial changes, upload, and restores.

## Configuration

1. Run `npm install` (Node 22 recommended). Copy `.env.example` to `.env.local`.
2. Create a dedicated Firebase project with Authentication (Email/Password) + Cloud Firestore + App Check (reCAPTCHA Enterprise); enter public Firebase config as `NEXT_PUBLIC_*` variables.
3. Create a **least-privileged** Firebase service account for server SDK. Put `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` into protected server environment variables. Never expose private keys with `NEXT_PUBLIC_` prefix.
4. Deploy deny-all rules with `npx firebase-tools deploy --only firestore:rules` (requires Firebase CLI authentication).
5. Generate secrets locally: `openssl rand -base64 32` for `ENCRYPTION_KEY_BASE64`, `openssl rand -hex 32` for `CRON_SECRET`. Back them up offline; losing the encryption key makes encrypted data/backups undecryptable.
6. Configure a private Google Drive folder for documents and a separate private folder for backups. For a **personal Drive**, authorize a dedicated Google account via OAuth2 offline refresh token (see `GOOGLE_OAUTH_*`). For a Google Workspace **Shared Drive**, service account credentials can be used (`GOOGLE_SERVICE_ACCOUNT_JSON`), with folder permissions and sufficient storage. A service account is NOT a free personal Drive storage account.
7. To initialize the first owner, load `.env.local` into the shell securely, set `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (14+ characters) and run `node scripts/bootstrap-admin.mjs`. This script is intentionally local/admin-only and refuses to overwrite existing staff profile.
8. Run `npm run dev` to inspect the site and use `/login` to access the private workspace.
9. Deploy to Vercel as a Next.js project; set all secrets in the dashboard as encrypted environment variables. `vercel.json` triggers daily backup at **19:00 UTC = 01:00 Asia/Dhaka**. Protect cron with Vercel's `CRON_SECRET` environment variable. Cron accuracy and duration depend on the plan; monitor backup logs and alert on failure.
10. After App Check has been configured and verified, set `APP_CHECK_ENFORCE=1` in production. Do not disable it permanently. Ensure Firebase Authentication email/password accounts are invited only by the admin panel.

## Deployment to another Node.js host

Keep Node 22+, `npm run build` and `npm start`; set the same environment variables. Replace Vercel Cron with a trusted provider scheduler that makes a GET request to `/api/cron/backup` with `Authorization: Bearer <CRON_SECRET>`. Google Drive and Firebase remain cloud services, independent of the web hosting provider.

## Security notes / limitations

- Firebase Security Rules **do not protect server-side Admin SDK access**; server role checks are critical. They are implemented in every private route. Automated security testing, penetration testing and external audit are still required before live financial use.
- AES-GCM is server-side encryption. Trusted server operators possessing the key can decrypt sensitive fields. **This is NOT end-to-end / zero-knowledge encryption.** True owner-only decryption requires an additional client-held key and separate workflow, and would limit server-side report computation.
- The Google Drive integration requires real OAuth setup / permissions and has **not** been exercised against a real Drive account. The daily cron is specified, **not running until deployed**.
- The starter reports fetch a maximum of 2,499 records per collection and bill lists 1,200 records. Replace with indexed queries, aggregates, and pagination for large datasets.
- Backup restore skips staff accounts and historical audit entries to avoid resurrecting revoked access. Serial counters never deliberately decrease. Backup restore is merge-based; it may overwrite records sharing the same ID. It is not a point-in-time, atomic full disaster recovery system. Test with staging data first.
- Issued challans are immutable; old bills can be voided, not destructively edited. Verify accounting policy for debit/credit notes and invoice revisions.
- Drive attachment upload currently has a 4MB limit (Vercel request limit). Implement a resumable/quarantined upload pipeline before accepting larger scans and archives.
- Contact form is intentionally nonfunctional until real verified contact info + antispam controls are supplied.
- Bill and Challan serials MUST be initialized in **Settings** using the latest paper register. Creation fails closed when either counter is unconfigured. Sample `25896` is an old July challan, NOT necessarily the next serial in November.
- For production, add server-side throttling/abuse protection, phishing-resistant MFA/Google Cloud Identity Platform controls, managed secrets/KMS, backup failure alerts, separate backup retention policy, immutable audit logs, and security reviews.

## Source assumptions

The uploaded Bill Entry workbook uses Bill Number, Bill Date, Date of Challan, Challan Number, PO No., Quantity, Rate/Kg, Bill Amount, 15% VAT, Total Amount, Wastage, Grand Total Quantity, Product Name, Company Name. Monthly Outstanding uses Previous + Bills - Cheque - AIT - Reject + Cylinder. Actual export templates can be refined after checking all Excel sheets for edge cases.

## Test

`npm test` validates core billing math (15% VAT, wastage qty, outstanding example, running ledger). Full Next.js build tests require installing dependencies.

## Security hardening implemented

- Next.js 16.4.6 / React 19.3.1 and Firebase Admin 14.5.1 pinned to current verified versions (19 Nov 2026); upgrade following vendor advisories.
- Next.js 16 `proxy.js` supplies request-specific script CSP nonces and forces dynamic rendering via the root layout; evaluate reCAPTCHA behaviour in production.
- Distributed Firestore-based request throttling on business mutations, user management, backup commands and document uploads. Configure Firestore TTL for `_rateLimits.expiresAt`.
- Payment creation uses a browser-generated idempotency key and Firestore `create()` to prevent duplicates from retried submissions.
- Private Drive document bytes and backup archives are encrypted at the application layer; the Drive account sees ciphertext, not PDFs/XLSX.
- Do not use a shared Drive upload folder as the ONLY copy of critical documentation. Establish independent offline/key escrow and restore drills.

## Demo data

Optional: in a BRAND-NEW test Firebase project only, load your server environment and run `ALLOW_DEMO_SEED=yes npm run seed:demo`. The command refuses to seed any database where sample target collections already contain records. It creates 2 sample companies, 4 bills and 4 challans plus a payment. Demo data is NOT loaded into production automatically.

## Company identity sources (November 2026)

- Business registry screenshot: **Pinnacle Foils Limited (পিনাকেল ফয়েলস লিমিটেড)**, Printing & Packaging, Dhour/Nishatnagar/Turag, Dhaka, factory category A, reference `26-93-1-036-00023` and expiry shown 22 April 2027.
- July 2026 challan: historical logo spells **Pinacle** (single *n*), and includes phone `01711-240842`; official registry screenshot spells **Pinnacle** (double *n*). This build uses the registry spelling digitally and retains the old logo as a historical asset. Verify the legal spelling and trademark before final print production.
- No verified business email or new product certificate is provided, so none is invented.
- Settings values override printed letterhead; public pages use verified static source fields from `lib/company.js`.

**Deployment note:** this repository contains source code only. It is not connected to a live Firebase/GDrive instance, cron has not yet run, and security tests are not a certification. Database key custody, Google OAuth, Firebase service credentials, owner bootstrap, Firestore rules deployment, Vercel environment and live testing must be done by an authorized administrator before operational use.

## Google-only staff authentication (Nov 2026 update)

- Enable **Google** in Firebase Console → Authentication → Sign-in method; disable Email/Password provider. Add the production and any custom domains to Authorized Domains.
- Staff creation is **invitation only**. An authorized administrator enters a Google email, role and menu permissions; `staff_invites/{sha256(lowercaseEmail)}` is written by the backend.
- The first **verified Google** sign-in redeems a matching invitation atomically into a `staff/{uid}` record. Non-invited Google users receive 403 and have no business API access.
- One-time owner setup: run `npm run bootstrap:admin` (or `node scripts/bootstrap-admin.mjs`) from a trusted terminal with `BOOTSTRAP_ADMIN_EMAIL` and private Firebase service account environment variables. Do not set/bootstrap a password. The account is activated only when the invited owner signs in with Google.
- Firestore client rules remain deny-all. All invites and staff are handled only by the server-side Firebase Admin SDK.
- Public site now has an English/Bangla switcher (Anek Bangla font), animated interactive product visualization and illustrative foil artwork. The artwork is NOT a photo of Pinnacle Foils' factory.
