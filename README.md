# EMINEM COLLECTION, Part 6
## Setup
1. Create a Supabase project. In the SQL editor run `supabase/migrations/001_init.sql`, then `supabase/seed.sql`.
2. Copy `.env.example` to `.env.local` and add the project URL and publishable key. Secret keys go only in the server variables, never in NEXT_PUBLIC_ ones.
3. Authentication settings: keep email confirmation on; set Site URL to your site; add `http://localhost:3000/**` and your live callback URL to Redirect URLs. Configure your own SMTP before launch.
4. `npm install`, `npm run dev`, then `npm run build`.

Open email links in the same browser that requested them.

## Products
The storefront reads Supabase. `lib/products.js` is only the initial seed; the seed never overwrites existing rows. Edit live products in Supabase.

## Flutterwave (run 001, seed, 002 to 007, then 008)
Full setup, currency notes and the go-live checklist are in [FLUTTERWAVE.md](FLUTTERWAVE.md).
1. Put your test secret key (`FLWSECK_TEST-...`), `FLW_SECRET_HASH`, `SUPABASE_SECRET_KEY` and `NEXT_PUBLIC_SITE_URL` in `.env.local`.
2. Add a real shipping rate (below). Orders without one cannot be paid.
3. Set the webhook URL to `https://YOUR-DOMAIN/api/flutterwave/webhook` with the same secret hash.

## Admin and shipping (SQL editor only)
- `update profiles set role='admin' where id='USER_UUID';` (admins may manage catalogue and shipping, and read orders)
- `insert into shipping_methods values('CODE','LABEL',PRICE_IN_CENTS,true);` with your real rates
- Order status: `update orders set status='processing' where id='ORDER_UUID';` (admins can also call `set_order_status`)`

## Check after setup
With two accounts: neither sees the other's orders or addresses; changing role, order totals or payment status from the browser fails; a guest cart merges on login.

## Admin (run 003_admin.sql first)
Assign a role in the SQL editor: `update profiles set role='admin' where id=(select id from auth.users where email='YOU@EXAMPLE.COM');` then open /admin.
- Add category, product (price in cents), then at least one variant (blank size and style if none). Archive by unticking is_public.
- Images are URLs; put licensed files in public/ and use /file.jpg.
- Blank stock means untracked. Stock drops once, when payment is verified. Unpaid orders reserve nothing, so two buyers can pay for the last item; check order notes for STOCK SHORT.
- Cancellations and refunds do not restock: edit stock by hand. Refund in the Flutterwave dashboard (see FLUTTERWAVE.md to record it).
- Add a shipping method before checkout. Blank countries means all.
- Lists show up to 500 rows.

## Stage 7: run 004_hardening.sql
Order: 001, seed, 002, 003, 004, each once. Deploy the new code together with 004, and pause checkout while doing it. Back up first.
- Stock now means units available. Orders hold it for 30 minutes; admin edits should exclude held units.
- Enable the pg_cron extension, then: `select cron.schedule('release-stock','*/5 * * * *','select public.release_expired()');`
- Test project: run supabase/tests/security.sql. Concurrency: set one variant's stock to 1 and place orders from two accounts at once; one must fail.
- Unpaid orders created before 004 reserve stock when payment starts.

## Stage 7 final fixes: run 005_final_fixes.sql
Order: 001, seed.sql, 002, 003, 004, 005. Run each migration once and record it. 005 refuses a second run; earlier files have no such guard.
Back up, pause checkout, and deploy this code together with 005. Then run supabase/tests/security.sql on a test project (it rolls back).
Admin stock edits are now "stock change" (+/-) with a reason; held units are not touched.
Commit package-lock.json after the first successful npm install.

## Payments fix: run 007_failed_recheck.sql
(Flutterwave also needs 008_flutterwave.sql, after this.)
Run once, after 006. Then run supabase/tests/payments.sql on a test project (it rolls back).
