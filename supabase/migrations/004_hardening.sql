begin;
grant execute on function set_order_status(uuid,text) to authenticated;
drop policy read on product_images;
create policy read on product_images for select using(exists(select 1 from products p where p.id=product_id and p.is_public));
drop policy read on product_variants;
create policy read on product_variants for select using(exists(select 1 from products p where p.id=product_id and p.is_public));
-- Hide quantities; publish only a yes/no.
alter table product_variants add column in_stock boolean generated always as (stock is null or stock>0) stored;
revoke select on product_variants from anon,authenticated;
grant select(id,product_id,size,style,available,in_stock,created_at) on product_variants to anon,authenticated;
create function admin_variants() returns setof product_variants language plpgsql stable security definer set search_path='' as $$ begin
 if not public.is_admin() then raise exception 'forbidden'; end if; return query select * from public.product_variants; end $$;

create table reservations(order_id uuid not null references orders, variant_id uuid not null references product_variants on delete cascade, quantity int not null check(quantity>0), status text not null default 'held' check(status in('held','consumed','released')), expires_at timestamptz not null, primary key(order_id,variant_id));
create index on reservations(expires_at) where status='held';
create table inventory_log(id bigint generated always as identity primary key, variant_id uuid not null, old_stock int, new_stock int, reason text not null, actor uuid, created_at timestamptz default now());
do $$ declare t text; begin foreach t in array array['reservations','inventory_log'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from anon,authenticated',t);
 execute format('grant select on %I to authenticated',t);
 execute format('create policy admin_read on %I for select using(public.is_admin())',t);
end loop; end $$;
create function log_stock() returns trigger language plpgsql security definer set search_path='' as $$ begin
 insert into public.inventory_log(variant_id,old_stock,new_stock,reason,actor) values(new.id,old.stock,new.stock,coalesce(nullif(current_setting('app.reason',true),''),'manual edit'),auth.uid()); return new; end $$;
create trigger stock_log after update of stock on product_variants for each row when(old.stock is distinct from new.stock) execute function log_stock();

drop trigger stock_check on order_items;
drop trigger paid_stock on orders;
drop function check_item(), deduct_stock();

create function release_order(target uuid) returns void language plpgsql security definer set search_path='' as $$ declare r record; begin
 perform 1 from public.orders where id=target for update;
 perform set_config('app.reason','released '||target,true);
 for r in update public.reservations set status='released' where order_id=target and status='held' returning variant_id,quantity loop
  update public.product_variants set stock=stock+r.quantity where id=r.variant_id and stock is not null; end loop;
 perform set_config('app.reason','',true); end $$;
create function release_expired() returns void language plpgsql security definer set search_path='' as $$ declare o uuid; begin
 for o in select id from public.orders where id in(select order_id from public.reservations where status='held' and expires_at<now()) for update skip locked loop
  perform public.release_order(o); end loop; end $$;
-- stock means units still available. Holding subtracts; releasing adds back.
create function reserve_order(target uuid) returns void language plpgsql security definer set search_path='' as $$ declare r record; begin
 perform 1 from public.orders where id=target for update;
 perform public.release_expired();
 perform set_config('app.reason','reserved '||target,true);
 for r in select i.variant_id v, i.quantity q from public.order_items i join public.product_variants p on p.id=i.variant_id where i.order_id=target and p.stock is not null order by i.variant_id loop
  if exists(select 1 from public.reservations where order_id=target and variant_id=r.v and status<>'released') then continue; end if;
  update public.product_variants set stock=stock-r.q where id=r.v and stock>=r.q;
  if not found then raise exception 'insufficient stock'; end if;
  insert into public.reservations values(target,r.v,r.q,'held',now()+interval '30 minutes') on conflict(order_id,variant_id) do update set status='held',quantity=excluded.quantity,expires_at=excluded.expires_at;
 end loop;
 update public.reservations set expires_at=now()+interval '30 minutes' where order_id=target and status='held';
 perform set_config('app.reason','',true); end $$;
create function reserve_new() returns trigger language plpgsql security definer set search_path='' as $$ declare o uuid; begin
 for o in select distinct order_id from added loop perform public.reserve_order(o); end loop; return null; end $$;
create trigger reserve after insert on order_items referencing new table as added for each statement execute function reserve_new();

create or replace function set_order_status(target uuid, new_status text) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.is_admin() then raise exception 'forbidden'; end if;
 update public.orders set status=new_status where id=target and status<>'cancelled' and new_status<>'pending' and (payment_status='paid' or new_status='cancelled');
 if not found then raise exception 'not allowed'; end if;
 if new_status='cancelled' then perform public.release_order(target); end if; end $$;

create or replace function confirm_payment(ref text, amount int, cur text, mail text, result text, info jsonb) returns text language plpgsql security definer set search_path='' as $$
declare pay public.payments; ord public.orders; final text; c uuid; begin
 select * into pay from public.payments where reference=ref for update;
 if pay.id is null then return 'unknown'; end if;
 if pay.status in('success','review') then return pay.status; end if;
 select * into ord from public.orders where id=pay.order_id for update;
 final := case when result='success' then 'success' when result in('failed','reversed') then 'failed' when result='abandoned' then 'abandoned' else 'pending' end;
 if final='success' and (amount is distinct from pay.amount_cents or amount is distinct from ord.total_cents or cur is distinct from 'USD' or pay.user_id<>ord.user_id or ord.payment_status<>'unpaid' or ord.status<>'pending'
   or lower(mail) is distinct from (select lower(email) from auth.users where id=ord.user_id)) then final := 'review'; end if;
 if final='success' then
  -- Late payment: retake released stock, otherwise hold for manual review.
  begin perform public.reserve_order(ord.id); exception when others then final := 'review'; end;
 end if;
 update public.payments set status=final, gateway=info, updated_at=now(), verified_at=now() where id=pay.id;
 if final='success' then
  update public.reservations set status='consumed' where order_id=ord.id and status='held';
  update public.orders set payment_status='paid', status='confirmed' where id=ord.id;
  select id into c from public.carts where user_id=ord.user_id for update;
  delete from public.cart_items i using public.order_items x where x.order_id=ord.id and i.cart_id=c and i.variant_id=x.variant_id and i.quantity<=x.quantity;
  update public.cart_items i set quantity=i.quantity-x.quantity from public.order_items x where x.order_id=ord.id and i.cart_id=c and i.variant_id=x.variant_id;
 end if;
 return final; end $$;
revoke execute on function release_order(uuid), release_expired(), reserve_order(uuid), reserve_new(), log_stock() from public,anon,authenticated;
grant execute on function release_expired(), reserve_order(uuid) to service_role;
revoke execute on function admin_variants() from public,anon;
grant execute on function admin_variants() to authenticated;
commit;
