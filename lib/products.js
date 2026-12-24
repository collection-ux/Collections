// Edit catalogue here. Later, replace with a Supabase query returning the same shape.
export const CURRENCY = { code: 'USD', locale: 'en-US' };
export const money = (n) => new Intl.NumberFormat(CURRENCY.locale, { style: 'currency', currency: CURRENCY.code, trailingZeroDisplay: 'stripIfInteger' }).format(n);
export const categories = ['Concert Cards','T-Shirts','Hoodies','Sweatshirts','Shoes','Masks','Caps','Collectibles','Posters','Accessories'];
const apparel = ['S','M','L','XL','XXL'], feet = ['EU 39','EU 40','EU 41','EU 42','EU 43','EU 44','EU 45'];
const p = (id, name, category, price, extra = {}) => ({ id, name, category, price, images: [], details: { SKU: id.toUpperCase(), Materials: 'To be confirmed', Care: 'To be confirmed' },
  variants: category === 'Shoes' ? ['Gloss finish','Matte finish'] : [], available: true,
  sizes: category === 'Shoes' ? feet : ['T-Shirts','Hoodies','Sweatshirts'].includes(category) ? apparel : [],
  description: 'Demonstration item. Final materials, photos and details to be confirmed.', ...extra });
export const products = [
  p('card-vip','VIP Collectible Card','Concert Cards',300,{featured:true,description:'A display collectible. It is not a concert ticket and gives no admission, VIP access or membership benefits.'}),
  p('tee-black','Black Graphic Tee','T-Shirts',200,{featured:true,isNew:true}),
  p('tee-white','White Graphic Tee','T-Shirts',200,{color:'#ddd'}),
  p('hood-black','Signature Hoodie','Hoodies',200,{featured:true,best:true}),
  p('hood-shady','Shady-Inspired Hoodie','Hoodies',200,{isNew:true}),
  p('sweat','Heavyweight Sweatshirt','Sweatshirts',200,{color:'#555'}),
  p('shoe-red','White & Red Sneaker','Shoes',150,{color:'#eee',featured:true,best:true}),
  p('shoe-mono','Black & White Sneaker','Shoes',150,{variants:['Black upper','White upper']}),
  p('shoe-art','Custom Graphic Sneaker','Shoes',150,{color:'#D7192D',isNew:true}),
  p('mask','Stage-Style Mask','Masks',50,{color:'#ccc',best:true}),
  p('cap','Classic Cap','Caps',60),
  p('tin','Collector Tin','Collectibles',80,{isNew:true}),
  p('poster','Original Art Poster','Posters',40),
  p('lanyard','Collection Lanyard','Accessories',25,{best:true}),
];
