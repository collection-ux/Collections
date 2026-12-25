-- Rechecking a retired (failed) payment must not reopen it: that collides with a newer open attempt.
begin;
do $$ begin
 if to_regprocedure('public.apply_payment(text,integer,text,text,text,jsonb)') is not null then raise exception '007 is already applied'; end if;
end $$;
alter function confirm_payment(text,int,text,text,text,jsonb) rename to apply_payment;
revoke execute on function apply_payment(text,int,text,text,text,jsonb) from public,anon,authenticated,service_role;
create function confirm_payment(ref text, amount int, cur text, mail text, result text, info jsonb) returns text language plpgsql security definer set search_path='' as $$
declare s text; begin
 select status into s from public.payments where reference=ref for update;
 if s='failed' and result is distinct from 'success' then return 'failed'; end if;
 return public.apply_payment(ref,amount,cur,mail,result,info); end $$;
revoke execute on function confirm_payment(text,int,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function confirm_payment(text,int,text,text,text,jsonb) to service_role;
commit;
