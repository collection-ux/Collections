begin;
do $$ begin
 if to_regclass('public.reservations') is null then raise exception 'Run 004 first'; end if;
 if to_regprocedure('public.admin_adjust_stock(uuid,integer,text,boolean)') is not null then raise exception '005 is already applied'; end if;
end $$;
alter table payments add column last_checked_at timestamptz;

-- Every line must still map to a sellable variant before stock is held or payment confirmed.
alter function reserve_order(uuid) rename to hold_stock;
revoke execute on function hold_stock(uuid) from public,anon,authenticated,service_role;
create function reserve_order(target uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 perform 1 from public.orders where id=target for update;
 if not exists(select 1 from public.order_items where order_id=target) or exists(
  select 1 from public.order_items i left join public.product_variants v on v.id=i.variant_id left join public.products p on p.id=v.product_id
  where i.order_id=target and (v.id is null or not v.available or not p.available or not p.is_public))
 then raise exception 'unfulfillable order'; end if;
 perform public.hold_stock(target); end $$;
revoke execute on function reserve_order(uuid) from public,anon,authenticated;
grant execute on function reserve_order(uuid) to service_role;

-- Stock changes only through a relative adjustment, so holds and sales are never overwritten.
revoke update on product_variants from authenticated;
grant update(product_id,size,style,available,low_at) on product_variants to authenticated;
create function admin_adjust_stock(target uuid, delta int, note text, untrack boolean) returns void language plpgsql security definer set search_path='' as $$
declare cur int; begin
 if not public.is_admin() then raise exception 'forbidden'; end if;
 if coalesce(trim(note),'')='' then raise exception 'reason required'; end if;
 select stock into cur from public.product_variants where id=target for update;
 if not found then raise exception 'not found'; end if;
 if (untrack or cur is null) and exists(select 1 from public.reservations where variant_id=target and status='held') then raise exception 'stock is held'; end if;
 if not untrack and (delta is null or coalesce(cur,0)+delta<0) then raise exception 'invalid adjustment'; end if;
 perform set_config('app.reason','admin: '||note,true);
 update public.product_variants set stock=case when untrack then null else coalesce(cur,0)+delta end where id=target;
 perform set_config('app.reason','',true); end $$;
revoke execute on function admin_adjust_stock(uuid,int,text,boolean) from public,anon;
grant execute on function admin_adjust_stock(uuid,int,text,boolean) to authenticated;
create function log_new_stock() returns trigger language plpgsql security definer set search_path='' as $$ begin
 insert into public.inventory_log(variant_id,new_stock,reason,actor) values(new.id,new.stock,'variant created',auth.uid()); return new; end $$;
create trigger stock_created after insert on product_variants for each row when(new.stock is not null) execute function log_new_stock();
revoke execute on function log_new_stock() from public,anon,authenticated;
commit;
