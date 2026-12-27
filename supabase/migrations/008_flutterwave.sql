-- Run once, after 007. Deletes nothing. Existing payments are labelled 'paystack'.
-- The default stays 'paystack' so a row written by old code during deployment is not mislabelled; new code sets 'flutterwave'.
begin;
do $$ begin
 if to_regprocedure('public.apply_payment(text,integer,text,text,text,jsonb)') is null then raise exception 'Run 007 first'; end if;
 if to_regprocedure('public.settle_payment(text,integer,text,text,text,jsonb)') is not null then raise exception '008 is already applied'; end if;
end $$;
alter table payments add column provider text not null default 'paystack' check(provider in('paystack','flutterwave'));

alter function confirm_payment(text,int,text,text,text,jsonb) rename to settle_payment;
revoke execute on function settle_payment(text,int,text,text,text,jsonb) from public,anon,authenticated,service_role;

-- Server only. Called after verification with Flutterwave. Safe to repeat.
create function confirm_payment(ref text, amount int, cur text, mail text, result text, info jsonb) returns text language plpgsql security definer set search_path='' as $$
declare pay public.payments; msg text; begin
 select * into pay from public.payments where reference=ref for update;
 if pay.id is null or pay.provider<>'flutterwave' then return 'unknown'; end if;
 if result='success' then
  if pay.status in('success','review') then
   -- A different successful transaction on an already settled reference: flag a possible double charge.
   if info->>'id' is not null and pay.gateway->>'id' is distinct from info->>'id' then
    msg := 'SECOND CHARGE: check Flutterwave transaction '||(info->>'id')||' for '||ref;
    insert into public.order_notes(order_id,note) select pay.order_id,msg where not exists(select 1 from public.order_notes where order_id=pay.order_id and note=msg);
   end if;
   return pay.status;
  end if;
  -- Metadata naming another order can never confirm this one; a null amount sends it to review.
  if info->>'order_id' is not null and info->>'order_id'<>pay.order_id::text then amount := null; end if;
 end if;
 return public.settle_payment(ref,amount,cur,mail,result,info); end $$;
revoke execute on function confirm_payment(text,int,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function confirm_payment(text,int,text,text,text,jsonb) to service_role;
commit;
