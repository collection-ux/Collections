import { randomUUID } from 'node:crypto';
import { serverClient } from '../../../../lib/supabase/server';
import { admin, paystack, settle } from '../../../../lib/paystack';
import { startPayment } from '../../../../lib/initialize';
import { payConfigError } from '../../../../lib/env';
const must = ({ data, error }) => {
  if (error) {
    console.error('Payment database error:', error.message, error.code);
    throw new Error('Database error');
  }
  return data;
};
export async function POST(request) {
  try {
    const problem = payConfigError(process.env);
    if (problem) { console.error(problem); return Response.json({ error: 'Payments are unavailable.' }, { status: 503 }); }
    const db = await serverClient(), { data: { user } } = await db.auth.getUser();
    if (!user?.email_confirmed_at) return Response.json({ error: 'Log in with a verified email.' }, { status: 401 });
    const { orderId } = await request.json();
    const server = admin(), site = process.env.NEXT_PUBLIC_SITE_URL;
    const { status, body } = await startPayment(user, orderId, {
      site, settle,
      getOrder: async (id, uid) => must(await db.from('orders').select('*').eq('id', id).eq('user_id', uid).maybeSingle()),
      getPayments: async (id) => must(await server.from('payments').select('*').eq('order_id', id)),
      reserve: async (id) => must(await server.rpc('reserve_order', { target: id })),
      retire: async (ref) => must(await server.from('payments').update({ status: 'failed' }).eq('reference', ref).in('status', ['initialized', 'pending', 'abandoned'])),
      newReference: () => `EC-${randomUUID()}`,
      insert: async (row) => !(await server.from('payments').insert(row)).error,
      saveUrl: async (ref, url) => !(await server.from('payments').update({ authorization_url: url }).eq('reference', ref).select('id').single()).error,
      initialize: ({ orderId: id, ...rest }) => paystack('/transaction/initialize', { ...rest, currency: 'USD', callback_url: `${site}/payment/callback`, metadata: { order_id: id, cancel_action: `${site}/account/orders/${id}` } }),
    });
    return Response.json(body, { status });
  } catch (error) {
  console.error('Payment route error:', error?.message || error);
  return Response.json(
    { error: 'Payment could not start. Your cart is unchanged.' },
    { status: 502 }
  );
}
}
