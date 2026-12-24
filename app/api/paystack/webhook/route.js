import { validSignature } from '../../../../lib/signature';
import { settle } from '../../../../lib/paystack';
export async function POST(request) {
  const raw = await request.text();
  if (!validSignature(raw, request.headers, process.env.PAYSTACK_SECRET_KEY, process.env.PAYSTACK_WEBHOOK_SECRET)) return new Response(null, { status: 401 });
  try {
    const event = JSON.parse(raw);
    if (event.event === 'charge.success' && typeof event.data?.reference === 'string') await settle(event.data.reference);
    return new Response(null, { status: 200 });
  } catch { return new Response(null, { status: 500 }); }
}
