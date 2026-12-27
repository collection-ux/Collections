-- Run in the SQL editor of a TEST project after 004. Everything is rolled back.
begin;
insert into auth.users(id,email) values('00000000-0000-0000-0000-00000000000a','admin@test.invalid'),('00000000-0000-0000-0000-00000000000c','cust@test.invalid');
update profiles set role='admin' where id='00000000-0000-0000-0000-00000000000a';
insert into categories(name) values('zz-test');
insert into products(slug,category_id,name,price_cents,is_public) select 'zz-hidden',id,'x',100,true from categories where name='zz-test';
insert into product_variants(product_id,stock) select id,1 from products where slug='zz-hidden';
insert into shipping_methods(code,label,price_cents) values('zz','zz',0);
insert into orders(id,user_id,request_id,subtotal_cents,shipping_cents,total_cents,shipping)
 select ('00000000-0000-0000-0000-0000000000'||n)::uuid,'00000000-0000-0000-0000-00000000000c',gen_random_uuid(),100,0,100,'{"method":"zz"}' from unnest(array['01','02']) n;
do $$ declare v uuid; o1 uuid:='00000000-0000-0000-0000-000000000001'; o2 uuid:='00000000-0000-0000-0000-000000000002'; begin
 select pv.id into v from product_variants pv join products p on p.id=product_id where slug='zz-hidden';
 insert into order_items(order_id,variant_id,name,size,style,unit_cents,quantity) values(o1,v,'x','','',100,1);
 assert (select stock from product_variants where id=v)=0, 'reserve';
 begin insert into order_items(order_id,variant_id,name,size,style,unit_cents,quantity) values(o2,v,'x','','',100,1); assert false, 'oversold';
 exception when raise_exception then null; end;
 update reservations set expires_at=now()-interval '1 minute' where order_id=o1;
 perform release_expired();
 assert (select stock from product_variants where id=v)=1, 'expiry';
 insert into payments(order_id,user_id,reference,amount_cents,provider) values(o1,'00000000-0000-0000-0000-00000000000c','zz-ref',100,'flutterwave');
 assert confirm_payment('zz-ref',100,'USD','cust@test.invalid','success','{}')='success', 'settle';
 assert confirm_payment('zz-ref',100,'USD','cust@test.invalid','success','{}')='success', 'repeat';
 assert (select stock from product_variants where id=v)=0, 'deducted once';
end $$;
select set_config('test.p',id::text,true) from products where slug='zz-hidden';
do $$ begin
 begin insert into order_items(order_id,variant_id,name,size,style,unit_cents,quantity) values('00000000-0000-0000-0000-000000000002',null,'gone','','',100,1); assert false, 'null variant accepted';
 exception when raise_exception then null; end;
end $$;
update products set is_public=false where slug='zz-hidden';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}',true);
do $$ begin
 assert not exists(select 1 from product_variants pv where pv.product_id=current_setting('test.p')::uuid), 'hidden product';
 begin perform set_order_status('00000000-0000-0000-0000-000000000001','shipped'); assert false, 'customer changed status'; exception when raise_exception then null; end;
 begin update profiles set role='admin'; assert false, 'self promotion'; exception when insufficient_privilege then null; end;
 begin perform admin_adjust_stock(current_setting('test.p')::uuid,1,'x',false); assert false, 'customer adjusted stock'; exception when raise_exception then null; end;
 begin update product_variants set stock=99; assert false, 'direct stock edit'; exception when insufficient_privilege then null; end;
 begin perform stock from product_variants; assert false, 'stock visible'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}',true);
select set_order_status('00000000-0000-0000-0000-000000000001','shipped');
rollback;
