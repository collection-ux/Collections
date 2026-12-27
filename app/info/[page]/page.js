import { notFound } from 'next/navigation';
import { pages } from '../../../lib/content';
import { site } from '../../../lib/site';
import { serverClient } from '../../../lib/supabase/server';
import { money } from '../../../lib/products';
import ContactForm from '../../../components/ContactForm';

export async function generateMetadata({ params }) {
  const entry = pages[(await params).page];
  return entry ? { title: `${entry[0]} | ${site.name}` } : {};
}

// Live rates from Admin > Shipping, so this page always matches checkout.
async function Rates() {
  let rows = [];
  try { rows = (await (await serverClient()).from('shipping_methods').select('*').eq('active', true).order('price_cents')).data || []; } catch {}
  if (!rows.length) return <p className="mb-8 text-mute">Shipping options for your country are shown at checkout.</p>;
  return <ul className="mb-8 border border-line">{rows.map((m) => <li key={m.code} className="flex justify-between gap-4 border-b border-line p-3 last:border-0">
    <span>{m.label}<span className="block text-sm text-mute">{m.countries?.length ? m.countries.join(', ') : 'All countries'}</span></span><b>{money(m.price_cents / 100)}</b></li>)}</ul>;
}

export default async function Page({ params }) {
  const slug = (await params).page;
  if (!Object.hasOwn(pages, slug)) notFound();
  const [title, intro, sections] = pages[slug];
  const details = [['Email', site.email, `mailto:${site.email}`], ['Phone', site.phone, `tel:${site.phone}`], ['Address', site.address]].filter(([, v]) => v);
  return <article className="wrap !max-w-2xl"><h1 className="mb-4 text-5xl">{title}</h1>
    {intro && <p className="mb-8 text-mute">{intro}</p>}
    {slug === 'shipping' && <Rates />}
    {slug === 'contact' && details.length > 0 && <dl className="mb-8 space-y-2">{details.map(([label, value, href]) => <div key={label}><dt className="text-sm text-mute">{label}</dt><dd>{href ? <a className="underline" href={href}>{value}</a> : value}</dd></div>)}</dl>}
    {sections.map(([heading, ...body]) => <section key={heading} className="mb-6"><h2 className="mb-2 text-2xl">{heading}</h2>{body.map((t) => <p key={t} className="text-mute">{t}</p>)}</section>)}
    {slug === 'contact' && (site.email ? <ContactForm to={site.email} /> : <p className="border border-line p-4">Our support email is being set up. Please check back soon.</p>)}
  </article>;
}
