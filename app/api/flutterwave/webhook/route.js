import { validWebhook } from '../../../../lib/signature';
import { settle } from '../../../../lib/flutterwave';
import { payConfigError } from '../../../../lib/env';
export async function POST(request) {
  if (!validWebhook(request.headers, process.env.FLW_SECRET_HASH)) return new Response(null, { status: 401 });
  if (payConfigError(process.env)) return new Response(null, { status: 503 });
  let event;
  try { event = await request.json(); } catch { return new Response(null, { status: 400 }); }
  const data = event?.data;
  // Failed attempts are ignored here: the customer may still be retrying on the same checkout page.
  if (event?.event !== 'charge.completed' || data?.status !== 'successful' || typeof data.tx_ref !== 'string') return new Response(null, { status: 200 });
  try {
    // The body is only a hint. settle() verifies with Flutterwave, and the database is idempotent.
    const state = await settle(data.tx_ref, data.id);
    // A non-final answer returns 500 so Flutterwave retries (enable retries in the dashboard).
    return new Response(null, { status: ['success', 'review', 'unknown'].includes(state) ? 200 : 500 });
  } catch { return new Response(null, { status: 500 }); }
}
