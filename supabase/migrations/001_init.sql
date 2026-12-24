create table categories(id uuid primary key default gen_random_uuid(), name text not null unique, created_at timestamptz default now());
create table products(id uuid primary key default gen_random_uuid(), slug text not null unique, category_id uuid not null references categories, name text not null, description text not null default '', price_cents int not null check(price_cents>=0), available boolean not null default true, is_public boolean not null default true, featured boolean not null default false, is_new boolean not null default false, best boolean not null default false, details jsonb not null default '{}', created_at timestamptz default now(), updated_at timestamptz default now());
create table product_images(id uuid primary key default gen_random_uuid(), product_id uuid not null references products on delete cascade, url text not null, position int not null default 0, created_at timestamptz default now(), unique(product_id,position));
create table product_variants(id uuid primary key default gen_random_uuid(), product_id uuid not null references products on delete cascade, size text not null default '', style text not null default '', available boolean not null default true, created_at timestamptz default now(), unique(product_id,size,style));
create table profiles(id uuid primary key references auth.users on delete cascade, first_name text not null default '', last_name text not null default '', phone text not null default '', role text not null default 'customer' check(role in('customer','admin')), created_at timestamptz default now(), updated_at timestamptz default now());
create table addresses(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, name text not null, country text not null, region text not null, city text not null, street text not null, postal text not null, phone text not null, is_default boolean not null default false, created_at timestamptz default now());
create unique index one_default on addresses(user_id) where is_default;
create index on addresses(user_id);
create table carts(id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users on delete cascade, created_at timestamptz default now());
create table cart_items(id uuid primary key default gen_random_uuid(), cart_id uuid not null references carts on delete cascade, variant_id uuid not null references product_variants on delete cascade, quantity int not null check(quantity between 1 and 99), created_at timestamptz default now(), unique(cart_id,variant_id));
create table wishlists(id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users on delete cascade, created_at timestamptz default now());
create table wishlist_items(id uuid primary key default gen_random_uuid(), wishlist_id uuid not null references wishlists on delete cascade, product_id uuid not null references products on delete cascade, created_at timestamptz default now(), unique(wishlist_id,product_id));
create table shipping_methods(code text primary key, label text not null, price_cents int not null check(price_cents>=0), active boolean not null default true);
create table orders(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users, request_id uuid not null, status text not null default 'pending' check(status in('pending','confirmed','processing','shipped','delivered','cancelled')), payment_status text not null default 'unpaid' check(payment_status in('unpaid','paid','refunded')), currency text not null default 'USD', subtotal_cents int not null, shipping_cents int, total_cents int not null, shipping jsonb not null, created_at timestamptz default now(), unique(user_id,request_id));
create table order_items(id uuid primary key default gen_random_uuid(), order_id uuid not null references orders on delete cascade, variant_id uuid references product_variants on delete set null, name text not null, size text not null, style text not null, unit_cents int not null, quantity int not null check(quantity>0), created_at timestamptz default now());
create index on order_items(order_id);

do $$ declare t text; begin foreach t in array array['categories','products','product_images','product_variants','profiles','addresses','carts','cart_items','wishlists','wishlist_items','shipping_methods','orders','order_items'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke insert,update,delete on %I from anon,authenticated',t);
end loop; end $$;
create policy read on categories for select using(true);
create policy read on products for select using(is_public);
create policy read on product_images for select using(exists(select 1 from products p where p.id=product_id));
create policy read on product_variants for select using(exists(select 1 from products p where p.id=product_id));
create policy read on shipping_methods for select using(active);
create policy own on profiles for select using(id=auth.uid());
create policy edit on profiles for update using(id=auth.uid()) with check(id=auth.uid());
grant update(first_name,last_name,phone) on profiles to authenticated;
create policy own on addresses for all using(user_id=auth.uid()) with check(user_id=auth.uid());
grant insert,update,delete on addresses to authenticated;
create policy own on carts for select using(user_id=auth.uid());
create policy own on cart_items for select using(exists(select 1 from carts c where c.id=cart_id and c.user_id=auth.uid()));
create policy own on wishlists for select using(user_id=auth.uid());
create policy own on wishlist_items for select using(exists(select 1 from wishlists w where w.id=wishlist_id and w.user_id=auth.uid()));
create policy own on orders for select using(user_id=auth.uid());
create policy own on order_items for select using(exists(select 1 from orders o where o.id=order_id and o.user_id=auth.uid()));

create function new_user() returns trigger language plpgsql security definer set search_path='' as $$ begin
 insert into public.profiles(id,first_name,last_name) values(new.id,coalesce(new.raw_user_meta_data->>'first_name',''),coalesce(new.raw_user_meta_data->>'last_name','')); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

-- Replaces the signed-in customer's cart and wishlist in one transaction.
create function save_shopping(lines jsonb, wish text[]) returns void language plpgsql security definer set search_path='' as $$
declare c uuid; w uuid; begin
 if auth.uid() is null then raise exception 'sign in required'; end if;
 insert into public.carts(user_id) values(auth.uid()) on conflict(user_id) do update set user_id=excluded.user_id returning id into c;
 delete from public.cart_items where cart_id=c;
 insert into public.cart_items(cart_id,variant_id,quantity)
  select c,v.id,least(99,sum((l->>'qty')::int)) from jsonb_array_elements(lines) l
  join public.products p on p.slug=l->>'id' join public.product_variants v on v.product_id=p.id and v.size=l->>'size' and v.style=l->>'variant'
  group by v.id;
 insert into public.wishlists(user_id) values(auth.uid()) on conflict(user_id) do update set user_id=excluded.user_id returning id into w;
 delete from public.wishlist_items where wishlist_id=w;
 insert into public.wishlist_items(wishlist_id,product_id) select w,id from public.products where slug=any(wish);
end $$;

create function set_default_address(target uuid) returns void language plpgsql set search_path='' as $$ begin
 if not exists(select 1 from public.addresses where id=target) then raise exception 'not found'; end if;
 update public.addresses set is_default=false where is_default;
 update public.addresses set is_default=true where id=target; end $$;

-- Prices, totals and statuses come only from the database.
create function place_order(ship jsonb, method text, request uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; o uuid; sub int; fee int; k text; begin
 if auth.uid() is null then raise exception 'sign in required'; end if;
 select id into c from public.carts where user_id=auth.uid() for update;
 select id into o from public.orders where user_id=auth.uid() and request_id=request;
 if o is not null then return o; end if;
 foreach k in array array['name','country','region','city','street','postal','phone','email'] loop
  if coalesce(trim(ship->>k),'')='' then raise exception 'incomplete address'; end if; end loop;
 if exists(select 1 from public.shipping_methods where active) then
  select price_cents into fee from public.shipping_methods where code=method and active;
  if fee is null then raise exception 'choose shipping'; end if;
 end if;
 if exists(select 1 from public.cart_items i join public.product_variants v on v.id=i.variant_id join public.products p on p.id=v.product_id where i.cart_id=c and not(v.available and p.available and p.is_public)) then raise exception 'item unavailable'; end if;
 select sum(p.price_cents*i.quantity) into sub from public.cart_items i join public.product_variants v on v.id=i.variant_id join public.products p on p.id=v.product_id where i.cart_id=c;
 if sub is null then raise exception 'empty cart'; end if;
 insert into public.orders(user_id,request_id,subtotal_cents,shipping_cents,total_cents,shipping) values(auth.uid(),request,sub,fee,sub+coalesce(fee,0),ship) returning id into o;
 insert into public.order_items(order_id,variant_id,name,size,style,unit_cents,quantity)
  select o,v.id,p.name,v.size,v.style,p.price_cents,i.quantity from public.cart_items i join public.product_variants v on v.id=i.variant_id join public.products p on p.id=v.product_id where i.cart_id=c;
 delete from public.cart_items where cart_id=c;
 return o; end $$;
revoke execute on function save_shopping(jsonb,text[]), place_order(jsonb,text,uuid), set_default_address(uuid), new_user() from public,anon;
grant execute on function save_shopping(jsonb,text[]), place_order(jsonb,text,uuid), set_default_address(uuid) to authenticated;
