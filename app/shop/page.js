import Shop from '../../components/Shop';
export default async function Page({ searchParams }) {
  const { category, q } = await searchParams;
  return <Shop key={`${category}|${q}`} initial={category} query={typeof q === 'string' ? q : ''} />;
}
