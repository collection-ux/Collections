import { serverClient } from '../../../../lib/supabase/server';
import { admin, settle } from '../../../../lib/flutterwave';
import { reconcile } from '../../../../lib/reconcile';
import { claim, CHECKABLE } from '../../../../lib/claim';
// Re-verifies the signed-in customer's own unresolved payments for one order.
export async function POST(request) {
  try {
    const db = await serverClient(), { data: { user } } = await db.auth.getUser();
    if (!user) return Response.json({ error: 'Log in first.' }, { status: 401 });
    const { orderId } = await request.json();
    const own = await db.from('orders').select('id').eq('id', orderId).eq('user_id', user.id).maybeSingle();
    if (own.error || !own.data) return Response.json({ error: 'Order not found.' }, { status: 404 });
    const server = admin();
    const { status, body } = await reconcile({
      settle,
      countOpen: async () => { const { count, error } = await server.from('payments').select('id', { count: 'exact', head: true }).eq('order_id', own.data.id).eq('provider', 'flutterwave').in('status', CHECKABLE); if (error) throw error; return count; },
      claim: () => claim(server, 'order_id', own.data.id),
    });
    return Response.json(body, { status });
  } catch { return Response.json({ error: 'Status could not be checked. Do not pay again yet.' }, { status: 502 }); }
}
