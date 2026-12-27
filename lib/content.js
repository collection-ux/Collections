import { site } from './site.js';
const { name } = site;
const reach = site.email ? `email ${site.email}` : 'contact us through the Contact page';
const seller = site.legalName || name;

// Each page: title, introduction, then [heading, paragraph, paragraph...] sections.
export const pages = {
  about: ['About us', `${name} is an independent online store for music-inspired fashion, footwear and collectibles, run from ${site.country} for customers around the world.`, [
    ['What we sell', 'T-shirts, hoodies, sweatshirts, sneakers, caps, masks, posters, accessories and collectible cards.'],
    ['Independent store', `${name} is not affiliated with, sponsored by or endorsed by Eminem, his record labels or his representatives.`],
    ['Shopping with us', 'Prices are shown and charged in US dollars. Payments are handled on Flutterwave secure checkout, and your order is confirmed only after the payment is verified.'],
  ]],
  contact: ['Contact us', `Questions about an order, a product or a return? We aim to reply within ${site.replyTime}.`, [
    ['Before you write', 'For an order question, include your order reference from My Orders and the email on your account. Never send card numbers, PINs, passwords or verification codes. We will not ask for them.'],
  ]],
  faqs: ['Frequently asked questions', '', [
    ['Are the collectible cards concert tickets?', 'No. They are display collectibles. They give no admission, VIP access or membership benefits.'],
    ['Is this an official Eminem store?', 'No. This is an independent store that is not affiliated with or endorsed by Eminem.'],
    ['Which currency will I pay in?', 'US dollars. Your bank may add its own conversion or international fees.'],
    ['How do I pay?', 'By card on Flutterwave secure checkout. Your card details are entered there, not on our site.'],
    ['I did not get my verification code.', 'Check your spam folder, wait a minute, then choose Send a new code. Make sure the email address is spelled correctly.'],
    ['I paid but my order says pending.', 'Open the order under My Orders and choose Check payment status. Do not pay again. If it stays pending, contact us.'],
    ['How long does delivery take?', `We prepare orders in ${site.processing}. Delivery usually takes ${site.delivery}. These are estimates.`],
    ['Can I return an item?', `Yes, within ${site.returnDays} days of delivery. See Returns and refunds for the conditions.`],
  ]],
  shipping: ['Shipping policy', 'Where we ship and what it costs. The current rates are listed below and confirmed at checkout.', [
    ['Processing and delivery', `Orders are usually prepared within ${site.processing} after payment is verified. Delivery usually takes ${site.delivery}. These are estimates, not guarantees, and customs checks can add time.`],
    ['Customs and import taxes', 'Prices and shipping fees do not include import duties or taxes charged by your country. The recipient pays them.'],
    ['Your address', 'Check your address and phone number before paying. If a parcel comes back because the details were wrong or it was not collected, sending it again may cost extra.'],
    ['Lost or damaged parcels', `If your parcel is late, lost or damaged, ${reach} with your order reference and photos of any damage.`],
  ]],
  returns: ['Returns and refunds', `You can ask to return an item within ${site.returnDays} days of delivery.`, [
    ['Condition', 'Items must be unused, unwashed and in their original packaging with tags. Masks that have been worn cannot be returned for hygiene reasons, unless faulty.'],
    ['How to return', `First ${reach} with your order reference and the reason. We will send you the return address. Please do not send anything back before that.`],
    ['Return shipping', 'If the item is faulty, damaged or not what you ordered, we cover return shipping. Otherwise you pay it. Use a tracked service.'],
    ['Refunds', `After we receive and check the item, we refund the original payment method within ${site.refundTime}. Your bank may take longer to show it. Original shipping is refunded only if the mistake was ours.`],
    ['Your legal rights', 'This policy does not limit rights you have under the consumer protection laws that apply to you.'],
  ]],
  privacy: ['Privacy policy', `This explains how ${seller} handles your personal information. Last updated ${site.updated}.`, [
    ['What we collect', 'Your name, email, phone number, delivery addresses, cart, wishlist, order history and payment references. We do not receive or store your full card number.'],
    ['Why we use it', 'To run your account, take and deliver orders, confirm payments, send security codes, answer you, prevent fraud and meet legal duties. We do this to fulfil our contract with you, to meet the law and for our legitimate interest in keeping the store secure.'],
    ['Who processes it for us', 'Supabase (accounts and database), Flutterwave (payments), EmailJS and our email provider (security codes), Netlify (website hosting), and delivery companies (your name, address and phone). Some of them process data outside your country.'],
    ['Cookies and browser storage', 'We use cookies to keep you signed in, and browser storage to remember a guest cart and wishlist. We do not use advertising cookies.'],
    ['How long we keep it', 'Account details are kept while your account is open. Order and payment records are kept as long as tax, accounting and dispute rules require.'],
    ['Your rights', `You can ask to see, correct, delete or receive a copy of your information, or object to how we use it: ${reach}. You may also complain to the Nigeria Data Protection Commission or the data protection authority where you live.`],
  ]],
  terms: ['Terms and conditions', `These terms apply when you use this site or buy from ${seller}. Last updated ${site.updated}.`, [
    ['Accounts', 'Give accurate information, keep your password and codes private, and tell us if you think someone else used your account.'],
    ['Prices and payment', 'Prices are in US dollars, and cards are charged in US dollars. Shipping is shown before you pay. An order is accepted only after payment is verified.'],
    ['Availability and errors', 'Items are subject to availability. If something is sold out or priced by obvious mistake, we may cancel the order and refund what you paid.'],
    ['Cancellations', `To cancel, ${reach} as soon as possible. Orders that have not been shipped can be cancelled and refunded. After shipping, use the returns policy.`],
    ['Products and images', 'Colours and finishes can look slightly different on your screen. Collectible cards are not tickets and give no access or benefits.'],
    ['Liability', 'To the extent the law allows, we are not liable for indirect losses, or for delays caused by events outside our control. Nothing here removes rights that the law does not allow to be removed.'],
    ['Governing law', `The laws of ${site.country} apply, without removing consumer protections that apply where you live.`],
  ]],
};
