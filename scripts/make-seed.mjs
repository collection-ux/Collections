import { writeFileSync } from 'node:fs';
import { products, categories } from '../lib/products.js';
const q = (s) => `'${String(s).replaceAll("'", "''")}'`, id = (p) => `(select id from products where slug=${q(p.id)})`;
const sql = categories.map((c) => `insert into categories(name) values(${q(c)}) on conflict do nothing;`);
for (const p of products) {
  sql.push(`insert into products(slug,category_id,name,description,price_cents,available,featured,is_new,best,details) values(${q(p.id)},(select id from categories where name=${q(p.category)}),${q(p.name)},${q(p.description)},${p.price * 100},${p.available},${!!p.featured},${!!p.isNew},${!!p.best},${q(JSON.stringify(p.details))}) on conflict(slug) do nothing;`);
  for (const s of p.sizes.length ? p.sizes : ['']) for (const v of p.variants.length ? p.variants : ['']) sql.push(`insert into product_variants(product_id,size,style) values(${id(p)},${q(s)},${q(v)}) on conflict do nothing;`);
  p.images.forEach((u, i) => sql.push(`insert into product_images(product_id,url,position) values(${id(p)},${q(u)},${i}) on conflict(product_id,position) do nothing;`));
}
writeFileSync('supabase/seed.sql', `begin;\n${sql.join('\n')}\ncommit;\n`);
