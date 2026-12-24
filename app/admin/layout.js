import { redirect } from 'next/navigation';
import { serverClient } from '../../lib/supabase/server';
export default async function Layout({ children }) {
  const db = await serverClient();
  const { data } = await db.rpc('is_admin');
  if (data !== true) redirect('/');
  return children;
}
