# GO-LIVE TODO — Shopno Bilash Properties

Short working list of what to do when real data starts. Technical detail is in `DEPLOYMENT_GUIDE.md`;
this file is the "what do I do, in order" version, plus the rules that keep demo data away from real data.

## A. Keeping demo data away from real data

Where the demo data is:
- The hosted **Neon PostgreSQL** database (`DATABASE_URL` in `.env.local`) holds the current practice records
  (e.g. "Silver Oak Residency", demo owners/customers, test expense rows). Nothing has been deleted there yet.
- Old local SQLite files `prisma/dev.db` and `prisma/prisma/dev.db` are leftovers from local testing.
- Demo images/files: `public/simba-demo/`, `public/team/demo-partner-1.webp`, `public/uploads/blueprints/meridian-demo-*.svg`,
  `public/uploads/projects/*-sample-cover-photo.webp`.

Rules that protect real data:
- `scripts/seed-demo.ts`, `seed-demo-tower.ts` and `seed-demo-real-plan.ts` **refuse to run** unless `DATABASE_URL` is a local
  `file:` SQLite database. They can never write into the Neon/live database. Keep it that way.
- Demo rows use ids starting with `demo-` / `createdBy: "demo-seed"`, and the Simba tour marks its records with "Simba Demo".
- **Admin → Backup → Demo data panel** ("Remove demo data", `src/lib/demoData.ts`) removes ALL business records
  (projects, units, owners, sales, payments, expenses…) and optionally the website content. It keeps staff accounts, company
  settings, page wording, founder profile, company policy and the audit log.
  It cannot tell demo from real, so **use it once, before any real record is entered, and never afterwards.**
- `removeDemoRecords()` (`src/features/simba/demoCleanup.ts`) only removes records carrying the "Simba Demo" marker and what hangs
  under them. This one is safe even after real data exists.

## B. Do in this order (clean start)

1. [ ] Export a backup first: `node scripts/export-data.mjs backup.json` (keep the file somewhere safe).
2. [ ] Decide: keep the Neon database and wipe demo business data once (Admin → Backup → Remove demo data), or start a fresh empty
       Neon project and run `npx prisma migrate deploy` + `npx prisma db seed`. A fresh project is the cleanest.
3. [ ] After the wipe, check Admin: no projects/units/owners/expenses left, staff login still works.
4. [ ] Change the admin password (Admin → Settings). Replace `admin@shopnobilash.test` with a real email.
5. [ ] Replace demo website content: team members, company story, news, gallery, project and property pages (real photos, real
       phone numbers, address, social links).
6. [ ] Delete the demo files listed in section A (`public/simba-demo`, demo/sample uploads, `prisma/dev.db` copies) only after
       checking nothing in `src/` still points to them.
7. [ ] Netlify env vars: `DATABASE_URL`, fresh `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, `ADMIN_BOOTSTRAP_*`. Do NOT set
       `NEXT_PUBLIC_ENABLE_DEV_LOGIN`.
8. [ ] Buy the domain, connect it in Netlify, wait for SSL.
9. [ ] Privacy Policy / Terms: get legal sign-off (they still say "pending legal adviser confirmation").
10. [ ] Test the Enquire/Contact form with a real submission. Remember: SMS/WhatsApp/email notifications are recorded but not
        actually sent yet (no provider wired).
11. [ ] Enter real data in this order: company settings → projects → buildings/floors/units → owners/customers → sales and installments.

## C. After launch
- [ ] Regular database backup (Neon dashboard backups + `scripts/export-data.mjs`).
- [ ] Never run the demo seed scripts or "Remove demo data" on the live database again.
- [ ] Publish code changes through GitHub Desktop (commit + push); Netlify redeploys automatically.

## C. Cleaned up on 2026-12-01 (before the long break)

- Local dev server stopped; `.next` build cache and `tsconfig.tsbuildinfo` deleted (they are rebuilt automatically).
- Moved OUT of the project (not deleted) into `E:\website\_removed-demo-files-2026-12-01\`: `prisma/dev.db` and `prisma/prisma/dev.db`
  (local demo database), `public/uploads/{projects,units,blueprints,documents}` (demo/test uploads) and `public/team/demo-partner-1.webp`.
  Delete that folder once you are sure; to bring the local demo back, copy `dev.db` back into `prisma/`.
- KEPT on purpose because real code points at them: `public/simba-demo/` (About-page backdrop + Simba guide files), `public/uploads/demo/`
  (floor-plan samples used by the demo seed scripts), `public/uploads/founder/`, and `docs/floor-plans/` (the real plan, with a website-ready copy).
- NOT touched: the live Netlify site and the Neon database. Demo rows still there must be removed by you
  (Admin → Backup → Remove demo data) before real data goes in — see section B.
- To run locally again after this: `npx prisma migrate deploy` / `npx prisma db seed` with `DATABASE_URL=file:./dev.db`, then `start-local.bat`.
