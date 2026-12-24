begin;
insert into product_variants(product_id) select id from products p where not exists(select 1 from product_variants v where v.product_id=p.id);
alter table orders add column fingerprint text;
create table payments(id uuid primary key default gen_random_uuid(), order_id uuid not null references orders, user_id uuid not null references auth.users, reference text not null unique, amount_cents int not null check(amount_cents>0), currency text not null default 'USD' check(currency='USD'), status text not null default 'initialized' check(status in('initialized','pending','abandoned','failed','success','review')), authorization_url text, gateway jsonb, created_at timestamptz default now(), updated_at timestamptz default now(), verified_at timestamptz);
create unique index one_open_payment on payments(order_id) where status in('initialized','pending','abandoned');
create index on payments(user_id);
alter table payments enable row level security;
revoke insert,update,delete on payments from anon,authenticated;
create policy own on payments for select using(user_id=auth.uid());

create function is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin') $$;
do $$ declare t text; begin foreach t in array array['categories','products','product_images','product_variants','shipping_methods'] loop
 execute format('grant insert,update,delete on %I to authenticated',t);
 execute format('create policy admin on %I for all using(public.is_admin()) with check(public.is_admin())',t);
end loop;
foreach t in array array['orders','order_items','payments'] loop execute format('create policy admin_read on %I for select using(public.is_admin())',t); end loop; end $$;
create function set_order_status(target uuid, new_status text) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.is_admin() then raise exception 'forbidden'; end if;
 update public.orders set status=new_status where id=target and (payment_status='paid' or new_status='cancelled');
 if not found then raise exception 'not allowed'; end if; end $$;

create or replace function save_shopping(lines jsonb, wish text[]) returns void language plpgsql security definer set search_path='' as $$
declare c uuid; w uuid; n int; begin
 if auth.uid() is null then raise exception 'sign in required'; end if;
 insert into public.carts(user_id) values(auth.uid()) on conflict(user_id) do update set user_id=excluded.user_id returning id into c;
 delete from public.cart_items where cart_id=c;
 insert into public.cart_items(cart_id,variant_id,quantity)
  select c,v.id,least(99,sum((l->>'qty')::int)) from jsonb_array_elements(lines) l
  join public.products p on p.slug=l->>'id' join public.product_variants v on v.product_id=p.id and v.size=l->>'size' and v.style=l->>'variant' group by v.id;
 get diagnostics n = row_count;
 if n <> (select count(distinct (l->>'id', l->>'size', l->>'variant')) from jsonb_array_elements(lines) l) then raise exception 'unknown item'; end if;
 insert into public.wishlists(user_id) values(auth.uid()) on conflict(user_id) do update set user_id=excluded.user_id returning id into w;
 delete from public.wishlist_items where wishlist_id=w;
 insert into public.wishlist_items(wishlist_id,product_id) select w,id from public.products where slug=any(wish);
end $$;

-- Keeps the cart. Reuses an identical unpaid order.
create or replace function place_order(ship jsonb, method text, request uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; o uuid; sub int; fee int; k text; print text; begin
 if auth.uid() is null then raise exception 'sign in required'; end if;
 select id into c from public.carts where user_id=auth.uid() for update;
 foreach k in array array['name','country','region','city','street','postal','phone','email'] loop
  if coalesce(trim(ship->>k),'')='' then raise exception 'incomplete address'; end if; end loop;
 if exists(select 1 from public.shipping_methods where active) then
  select price_cents into fee from public.shipping_methods where code=method and active;
  if fee is null then raise exception 'choose shipping'; end if;
 end if;
 if exists(select 1 from public.cart_items i join public.product_variants v on v.id=i.variant_id join public.products p on p.id=v.product_id where i.cart_id=c and not(v.available and p.available and p.is_public)) then raise exception 'item unavailable'; end if;
 select sum(p.price_cents*i.quantity), md5(string_agg(concat_ws(':',v.id,i.quantity,p.price_cents),',' order by v.id)||ship::text||coalesce(fee,-1)) into sub,print
  from public.cart_items i join public.product_variants v on v.id=i.variant_id join public.products p on p.id=v.product_id where i.cart_id=c;
 if sub is null then raise exception 'empty cart'; end if;
 select id into o from public.orders where user_id=auth.uid() and fingerprint=print and payment_status='unpaid' and status='pending' limit 1;
 if o is not null then return o; end if;
 insert into public.orders(user_id,request_id,fingerprint,subtotal_cents,shipping_cents,total_cents,shipping) values(auth.uid(),request,print,sub,fee,sub+coalesce(fee,0),ship) returning id into o;
 insert into public.order_items(order_id,variant_id,name,size,style,unit_cents,quantity)
  select o,v.id,p.name,v.size,v.style,p.price_cents,i.quantity from public.cart_items i join public.product_variants v on v.id=i.variant_id join public.products p on p.id=v.product_id where i.cart_id=c;
 return o; end $$;

-- Server only. Called after verification with Paystack. Safe to repeat.
create function confirm_payment(ref text, amount int, cur text, mail text, result text, info jsonb) returns text language plpgsql security definer set search_path='' as $$
declare pay public.payments; ord public.orders; final text; c uuid; begin
 select * into pay from public.payments where reference=ref for update;
 if pay.id is null then return 'unknown'; end if;
 if pay.status in('success','review') then return pay.status; end if;
 select * into ord from public.orders where id=pay.order_id for update;
 final := case when result='success' then 'success' when result in('failed','reversed') then 'failed' when result='abandoned' then 'abandoned' else 'pending' end;
 if final='success' and (amount is distinct from pay.amount_cents or amount is distinct from ord.total_cents or cur is distinct from 'USD' or pay.user_id<>ord.user_id or ord.payment_status<>'unpaid' or ord.status<>'pending'
   or lower(mail) is distinct from (select lower(email) from auth.users where id=ord.user_id)) then final := 'review'; end if;
 update public.payments set status=final, gateway=info, updated_at=now(), verified_at=now() where id=pay.id;
 if final='success' then
  update public.orders set payment_status='paid', status='confirmed' where id=ord.id;
  select id into c from public.carts where user_id=ord.user_id for update;
  delete from public.cart_items i using public.order_items x where x.order_id=ord.id and i.cart_id=c and i.variant_id=x.variant_id and i.quantity<=x.quantity;
  update public.cart_items i set quantity=i.quantity-x.quantity from public.order_items x where x.order_id=ord.id and i.cart_id=c and i.variant_id=x.variant_id;
 end if;
 return final; end $$;
revoke execute on function confirm_payment(text,int,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function confirm_payment(text,int,text,text,text,jsonb) to service_role;
revoke execute on function set_order_status(uuid,text) from public,anon;
commit;
