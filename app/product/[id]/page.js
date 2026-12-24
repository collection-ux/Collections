import { notFound } from 'next/navigation';
import ProductView from '../../../components/ProductView';
import { getCatalog } from '../../../lib/catalog';
export default async function Page({ params }) {
  const { id } = await params;
  const { products, failed } = await getCatalog();
  if (!failed && !products.some((p) => p.id === id)) notFound();
  return <ProductView key={id} id={id} />;
}
