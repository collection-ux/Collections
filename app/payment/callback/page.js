import Link from 'next/link';
import { redirect } from 'next/navigation';
import { serverClient } from '../../../lib/supabase/server';
import { claim } from '../../../lib/claim';
import { admin, settle } from '../../../lib/flutterwave';
// Query parameters are only lookup hints. `status` is ignored: the server asks Flutterwave.
export default async function Page({ searchParams }) {
  const { tx_ref: reference, transaction_id: transactionId } = await searchParams;
  const db = await serverClient(), { data: { user } } = await db.auth.getUser();
  const { data } = user && typeof reference === 'string' ? await db.from('payments').select('order_id').eq('reference', reference).eq('user_id', user.id).maybeSingle() : {};
  if (data) {
    try { if ((await claim(admin(), 'reference', reference)).length) await settle(reference, transactionId); } catch {}
    redirect(`/account/orders/${data.order_id}`);
  }
  return <div className="wrap"><p className="mb-4">We could not match this payment to your session. Log in and check your orders before paying again.</p><Link className="btn" href="/login">Log in</Link></div>;
}
