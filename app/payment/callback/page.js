import Link from 'next/link';
import { redirect } from 'next/navigation';
import { serverClient } from '../../../lib/supabase/server';
import { claim } from '../../../lib/claim';
import { admin, settle } from '../../../lib/paystack';
export default async function Page({ searchParams }) {
  const { reference } = await searchParams;
  const db = await serverClient(), { data: { user } } = await db.auth.getUser();
  const { data } = user && typeof reference === 'string' ? await db.from('payments').select('order_id').eq('reference', reference).eq('user_id', user.id).maybeSingle() : {};
  if (data) {
    try { if ((await claim(admin(), 'reference', reference)).length) await settle(reference); } catch {}
    redirect(`/account/orders/${data.order_id}`);
  }
  return <div className="wrap"><p className="mb-4">We could not match this payment to your session. Log in and check your orders before paying again.</p><Link className="btn" href="/login">Log in</Link></div>;
}
