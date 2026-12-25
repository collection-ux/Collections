-- TEST project only, after 007. Everything is rolled back.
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
  insert into payments(order_id,user_id,reference,amount_cents) values(o,u,'zz-'||r,100);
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
