import { notFound } from 'next/navigation';
import { pages } from '../../../lib/content';
export default async function Page({ params }) {
  const entry = pages[(await params).page];
  if (!entry) notFound();
  return <article className="wrap !max-w-2xl"><h1 className="mb-4 text-5xl">{entry[0]}</h1><p className="whitespace-pre-line text-mute">{entry[1]}</p></article>;
}
