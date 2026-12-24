begin;
alter table product_variants add column stock int check(stock>=0), add column low_at int not null default 3;
alter table shipping_methods add column countries text[] not null default '{}';
create table order_notes(id uuid primary key default gen_random_uuid(), order_id uuid not null references orders, note text not null, created_at timestamptz default now());
alter table order_notes enable row level security;
revoke all on order_notes from anon;
create policy admin on order_notes for all using(is_admin()) with check(is_admin());
create policy admin_inactive on shipping_methods for select using(is_admin());

create function check_item() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if exists(select 1 from public.product_variants where id=new.variant_id and stock<new.quantity) then raise exception 'insufficient stock'; end if; return new; end $$;
create trigger stock_check before insert on order_items for each row execute function check_item();

create function check_shipping() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if not exists(select 1 from public.shipping_methods m where m.active and m.code=new.shipping->>'method' and m.price_cents=new.shipping_cents
   and (m.countries='{}' or lower(trim(new.shipping->>'country'))=any(select lower(trim(c)) from unnest(m.countries) c)))
 then raise exception 'no valid shipping'; end if; return new; end $$;
create trigger shipping_check before insert on orders for each row execute function check_shipping();

-- Runs once, on the unpaid to paid change. No reservation is held before that.
create function deduct_stock() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if exists(select 1 from public.order_items i join public.product_variants v on v.id=i.variant_id where i.order_id=new.id and v.stock<i.quantity) then
  insert into public.order_notes(order_id,note) values(new.id,'STOCK SHORT: paid order exceeds stock'); end if;
 update public.product_variants v set stock=greatest(v.stock-i.quantity,0) from public.order_items i where i.order_id=new.id and i.variant_id=v.id and v.stock is not null;
 return new; end $$;
create trigger paid_stock after update of payment_status on orders for each row when (old.payment_status='unpaid' and new.payment_status='paid') execute function deduct_stock();

create function admin_stats() returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
 if not public.is_admin() then raise exception 'forbidden'; end if;
 return jsonb_build_object(
  'orders',(select count(*) from public.orders), 'pending_orders',(select count(*) from public.orders where status='pending'),
  'paid_orders',(select count(*) from public.orders where payment_status='paid'), 'unpaid_orders',(select count(*) from public.orders where payment_status='unpaid'),
  'customers',(select count(*) from public.profiles where role='customer'), 'products',(select count(*) from public.products),
  'available_products',(select count(*) from public.products where available and is_public), 'low_stock_variants',(select count(*) from public.product_variants where stock<=low_at),
  'payments_needing_review',(select count(*) from public.payments where status='review'),
  'verified_sales_usd',(select coalesce(sum(amount_cents),0)/100.0 from public.payments where status='success'),
  'sales_by_month',(select coalesce(jsonb_object_agg(m,s),'{}') from (select to_char(verified_at,'YYYY-MM') m, sum(amount_cents)/100.0 s from public.payments where status='success' group by 1) x));
end $$;
create function admin_customers() returns table(id uuid, email text, name text, phone text, registered timestamptz, verified boolean, orders bigint, paid_usd numeric) language plpgsql stable security definer set search_path='' as $$ begin
 if not public.is_admin() then raise exception 'forbidden'; end if;
 return query select p.id, u.email::text, trim(p.first_name||' '||p.last_name), p.phone, p.created_at, u.email_confirmed_at is not null,
  count(o.id), coalesce(sum(o.total_cents) filter(where o.payment_status='paid'),0)/100.0
  from public.profiles p join auth.users u on u.id=p.id left join public.orders o on o.user_id=p.id where p.role='customer' group by p.id,u.id order by p.created_at desc;
end $$;
revoke execute on function admin_stats(), admin_customers() from public,anon;
grant execute on function admin_stats(), admin_customers() to authenticated;
commit;
