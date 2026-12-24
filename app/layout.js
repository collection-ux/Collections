import './globals.css';
import { getCatalog } from '../lib/catalog';
import StoreProvider from '../components/StoreProvider';
import Shell from '../components/Shell';
import { Oswald, Inter } from 'next/font/google';
const head = Oswald({ subsets: ['latin'], variable: '--head' });
const body = Inter({ subsets: ['latin'], variable: '--body' });
export const metadata = { title: 'EMINEM COLLECTION', description: 'Independent store for music-inspired fashion, footwear and collectibles.' };
export const dynamic = 'force-dynamic';
export default async function Layout({ children }) {
  const catalog = await getCatalog();
  return <html lang="en" className={`${head.variable} ${body.variable}`}><body><StoreProvider catalog={catalog}><Shell>{children}</Shell></StoreProvider></body></html>;
}
