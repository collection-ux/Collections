# Flutterwave payments

Uses Flutterwave **v3** Standard (hosted checkout): `POST /v3/payments`, `GET /v3/transactions/{id}/verify`,
`GET /v3/transactions/verify_by_reference`, and `verif-hash` webhooks, with a Bearer secret key.
Flutterwave also publishes a v4 API with different credentials; use your **v3** keys here.

## Currency: what is charged and what you receive
| | Currency | Where it is set |
|---|---|---|
| Store display | USD (stored as cents) | unchanged |
| Card charge | USD | `app/api/flutterwave/initialize/route.js` |
| Settlement | Intended NGN | your Flutterwave account, **not this code** |

No exchange rate is applied by this site.

**NGN settlement is not confirmed for your account.** As read on 26 December 2026:
- [Nigeria pricing](https://flutterwave.com/ng/pricing): international cards 4.8%, "charged and settled in your local currency by default".
- [Settlement FAQ](https://www.flutterwave.com/ng/support/payments/settlement-frequently-asked-questions): a payout-balance destination keeps each currency in its own balance (USD stays USD);
  a domiciliary account is also possible; international settlements take about 5 business days.

Ask Flutterwave (hi@flutterwavego.com) and keep the written answer:
> We are a Nigerian merchant charging international cards in USD through Standard checkout. Is USD collection enabled
> for our account? Will it settle in NGN to our Nigerian bank account? At what exchange rate, with what fees, and how
> soon? Which dashboard setting is required? Which card networks are enabled?

In the dashboard, check Settings > Business preferences: the settlement destination should be your NGN bank account,
not the payout balance, if Flutterwave confirms conversion. Fees and rules change, so recheck before launch.

## Dashboard setup (test mode first)
1. Complete business verification and request international / USD card payments.
2. Copy the v3 secret key.
3. Webhooks: URL `https://YOUR-DOMAIN/api/flutterwave/webhook`; secret hash = a long random string (`openssl rand -hex 32`);
   enable v3 webhooks and **retry failed webhooks**. Test and live mode are configured separately.

## Environment variables (server only; set in Netlify)
`FLW_SECRET_KEY`, `FLW_SECRET_HASH`, `FLW_ALLOW_LIVE` (leave `false` until launch), plus the existing Supabase
variables and `NEXT_PUBLIC_SITE_URL` (no trailing slash). No Flutterwave public key is needed.

## Switching over
1. Back up the database. Pause checkout.
2. Before removing Paystack, see which attempts are still open:
   `select reference, order_id, status, created_at from payments where status in ('initialized','pending','abandoned');`
3. Look each one up in the Paystack dashboard. If it was paid, fulfil or refund it by hand. If it was not:
   `update payments set status='failed', updated_at=now() where reference='...' and status in ('initialized','pending','abandoned');`
4. Run `supabase/migrations/008_flutterwave.sql` once, then deploy this code at the same time.
5. Delete the `PAYSTACK_*` variables in Netlify and remove the Paystack webhook URL.

Old Paystack rows are kept. While one is still open, its order cannot be paid through Flutterwave.

**If real customers ever paid through Paystack:** an old Paystack checkout page can stay payable after you switch,
and this site no longer hears about it. Watch the Paystack dashboard for a few weeks and fulfil or refund by hand.

## Test mode checklist
Run `supabase/tests/payments.sql` and `security.sql` on a test project. Then with Flutterwave's test cards:
successful payment; declined card then success on the same page; **leave checkout without paying, then use Check
payment status and Pay again** (this confirms the "no transaction yet" reply is recognised); cancel; close the tab after paying (webhook alone
must confirm); replay a webhook; another account opening your callback URL; admin cancels an order before payment
(must show `review`). Check that the amount and "USD" on the Flutterwave page match the order.
If a good test payment shows `review`, compare the reference, amount, currency and email in the Flutterwave dashboard.

## Live
Set the live key (`FLWSECK-...`), a live secret hash, `FLW_ALLOW_LIVE=true`, an https site URL, then make one small
real purchase with a non-Nigerian card and confirm what reaches your bank before announcing the store.

## Operating notes
- **`review`** means money may have been taken but the order was not confirmed (wrong amount, currency or email,
  cancelled order, sold out after a late payment, second payment). Check Flutterwave and refund if needed.
  Order notes starting `SECOND CHARGE` mean the same.
- **Refunds** are made in the Flutterwave dashboard; the site does not issue them. Then record it:
  `update orders set payment_status='refunded' where id='ORDER_UUID';` Stock is not restocked automatically.
- **Reconciliation** happens on return from checkout, on webhook, on retry and via "Check payment status".
  There is no background job, so compare the Flutterwave dashboard with unpaid orders regularly.
- A checkout link lasts 30 minutes, matching the stock reservation. Pressing Pay again reopens the same link for
  25 minutes; a replacement is made only after 35. If Flutterwave closed it early (too many declines), the customer waits.
- If Flutterwave leaves an attempt `pending`, the order stays blocked. Check it in the dashboard.
