import { getCatalog } from '../../../lib/catalog';
export const dynamic = 'force-dynamic';
export async function GET() {
  const { failed, reason, products } = await getCatalog();
  return Response.json(failed ? { ok: false, reason } : { ok: true, products: products.length }, { status: failed ? 503 : 200 });
}
