// Original placeholder mockups. Set product.image to a licensed file in /public to replace.
const shapes = {
  'T-Shirts': 'M60 35 90 25q10 14 20 0l30 10 35 30-22 27-18-13v96H65V79L47 92 25 65Z',
  Hoodies: 'M70 50q0-35 30-35t30 35l30 15 18 100-25 5-13-60v70H60v-70l-13 60-25-5L40 65Z',
  Shoes: 'M22 105q25 12 55-25l25 20q25 25 70 30 12 8 8 30H22Z',
  Masks: 'M50 40q50-30 100 0 5 90-50 135Q45 130 50 40Z M68 80h22v10H68Z M110 80h22v10h-22Z',
  'Concert Cards': 'M55 20h90v160H55Z',
  Caps: 'M35 120q5-70 70-65t55 60l30 20-45 5q-55-15-110 0Z',
  Posters: 'M45 20h110v160H45Z',
};
export default function Art({ item, view = 0 }) {
  if (item.images[view]) return <img src={item.images[view]} alt={item.name} loading="lazy" className="aspect-square w-full bg-card object-contain" />;
  const card = item.category === 'Concert Cards';
  return <svg viewBox="0 0 200 200" role="img" aria-label={`${item.name} mockup`} className="aspect-square w-full bg-gradient-to-br from-panel via-card to-red/30 transition duration-500 group-hover:scale-105">
    <path transform={['', 'translate(200 0) scale(-1 1)', 'translate(-60 -60) scale(1.6)'][view]} fillRule="evenodd" fill={item.color || '#222'} stroke={card ? '#d4af37' : '#777'} strokeWidth="2" d={shapes[item.category === 'Sweatshirts' ? 'T-Shirts' : item.category] || 'M45 60h110v100H45Z'} />
    {card && view === 0 && <text x="100" y="110" textAnchor="middle" fontSize="36" fontWeight="700" fill="#d4af37">VIP</text>}
  </svg>;
}
