-- TEST project only, after 008. Everything is rolled back.
begin;
insert into auth.users(id,email) values('00000000-0000-0000-0000-0000000000cc','pay@test.invalid');
insert into categories(name) values('zz-pay');
insert into products(slug,category_id,name,price_cents) select 'zz-pay',id,'x',100 from categories where name='zz-pay';
insert into product_variants(product_id) select id from products where slug='zz-pay';
insert into shipping_methods(code,label,price_cents) values('zz','zz',0);
insert into carts(user_id) values('00000000-0000-0000-0000-0000000000cc');
insert into cart_items(cart_id,variant_id,quantity) select c.id,v.id,3 from carts c, product_variants v join products p on p.id=v.product_id where c.user_id='00000000-0000-0000-0000-0000000000cc' and p.slug='zz-pay';
do $$
declare u uuid:='00000000-0000-0000-0000-0000000000cc'; m text:='pay@test.invalid'; v uuid; o uuid; r text;
begin
 select pv.id into v from product_variants pv join products p on p.id=pv.product_id where p.slug='zz-pay';
 foreach r in array array['amount','currency','email','good'] loop
  insert into orders(user_id,request_id,subtotal_cents,shipping_cents,total_cents,shipping) values(u,gen_random_uuid(),100,0,100,'{"method":"zz"}') returning id into o;
  insert into order_items(order_id,variant_id,name,size,style,unit_cents,quantity) values(o,v,'x','','',100,1);
  insert into payments(order_id,user_id,reference,amount_cents,provider) values(o,u,'zz-'||r,100,'flutterwave');
 end loop;
 assert confirm_payment('zz-amount',99,'USD',m,'success','{}')='review', 'wrong amount';
 assert confirm_payment('zz-currency',100,'NGN',m,'success','{}')='review', 'wrong currency';
 assert confirm_payment('zz-email',100,'USD','other@test.invalid','success','{}')='review', 'wrong email';
 assert confirm_payment('zz-nothing',100,'USD',m,'success','{}')='unknown', 'unknown reference';
 assert confirm_payment('zz-good',100,'USD',m,'failed','{}')='failed', 'failure';
 assert confirm_payment('zz-good',100,'USD',m,'abandoned','{}')='failed', 'failed stays failed';
 assert (select quantity from cart_items where variant_id=v)=3, 'cart kept';
 assert confirm_payment('zz-good',100,'USD',m,'success','{}')='success', 'late success';
 assert confirm_payment('zz-good',100,'USD',m,'success','{}')='success', 'duplicate';
 assert (select quantity from cart_items where variant_id=v)=2, 'cart reduced once';
end $$;
rollback;

-- TEST project only, after 008. Everything is rolled back.
begin;
insert into auth.users(id,email) values('00000000-0000-0000-0000-0000000000dd','flw@test.invalid');
insert into categories(name) values('zz-flw');
insert into products(slug,category_id,name,price_cents) select 'zz-flw',id,'x',100 from categories where name='zz-flw';
insert into product_variants(product_id,stock) select id,5 from products where slug='zz-flw';
insert into shipping_methods(code,label,price_cents) values('zz','zz',0);
do $$
declare u uuid:='00000000-0000-0000-0000-0000000000dd'; m text:='flw@test.invalid'; v uuid; o uuid; o2 uuid; r text;
begin
 select pv.id into v from product_variants pv join products p on p.id=pv.product_id where p.slug='zz-flw';
 foreach r in array array['old','meta','good','cancelled'] loop
  insert into orders(user_id,request_id,subtotal_cents,shipping_cents,total_cents,shipping) values(u,gen_random_uuid(),100,0,100,'{"method":"zz"}') returning id into o;
  insert into order_items(order_id,variant_id,name,size,style,unit_cents,quantity) values(o,v,'x','','',100,1);
  insert into payments(order_id,user_id,reference,amount_cents,provider) values(o,u,'zz-'||r,100,case when r='old' then 'paystack' else 'flutterwave' end);
 end loop;
 assert confirm_payment('zz-old',100,'USD',m,'success','{}')='unknown', 'paystack rows are never settled by Flutterwave';
 assert confirm_payment('zz-meta',100,'USD',m,'success','{"id":1,"order_id":"other"}')='review', 'wrong order id';
 select order_id into o from payments where reference='zz-good';
 assert confirm_payment('zz-good',100,'USD',m,'success',jsonb_build_object('id',2,'order_id',o))='success', 'good';
 assert confirm_payment('zz-good',100,'USD',m,'success','{"id":2}')='success', 'replay';
 assert not exists(select 1 from order_notes where order_id=o), 'replay adds no note';
 assert confirm_payment('zz-good',100,'USD',m,'success','{"id":3}')='success', 'second charge';
 assert confirm_payment('zz-good',100,'USD',m,'success','{"id":3}')='success', 'second charge replay';
 assert (select count(*) from order_notes where order_id=o and note like 'SECOND CHARGE%')=1, 'one note';
 assert confirm_payment('zz-good',100,'USD',m,'failed','{}')='success', 'success cannot be undone';
 select order_id into o2 from payments where reference='zz-cancelled';
 update orders set status='cancelled' where id=o2;
 assert confirm_payment('zz-cancelled',100,'USD',m,'success','{}')='review', 'cancelled order';
 assert not has_function_privilege('authenticated','confirm_payment(text,int,text,text,text,jsonb)','execute'), 'customers cannot confirm';
 assert not has_function_privilege('service_role','settle_payment(text,int,text,text,text,jsonb)','execute'), 'inner function closed';
end $$;
rollback;
