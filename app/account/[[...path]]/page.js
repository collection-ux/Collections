import { notFound } from 'next/navigation';
import Account from '../../../components/Account';
export default async function Page({ params }) {
  const { path = [] } = await params;
  const [section = '', order] = path;
  const ok = path.length < 2 ? ['', 'orders', 'profile', 'addresses', 'wishlist', 'settings'].includes(section) : path.length === 2 && section === 'orders' && /^[0-9a-f-]{36}$/.test(order);
  if (!ok) notFound();
  return <Account key={path.join('/')} section={section} order={order} />;
}
