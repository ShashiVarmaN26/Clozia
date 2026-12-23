/**
 * 2026–27 Trend Signals Dataset & Swatch Helpers
 * Momentum scores rise dynamically when users like/save matching posts in Feed.
 */

export const INITIAL_TREND_SIGNALS = {
  season: '2026–27 Edit',
  colors: [
    {
      id: 'trend-burgundy-noir',
      name: 'Burgundy Noir',
      hex: '#4A0E2F',
      family: 'warm-accent',
      momentum: 94,
      keywords: ['burgundy', 'maroon', 'wine', 'plum'],
      note: 'Rich nocturnal accent elevating ivory and charcoal tailoring.',
    },
    {
      id: 'trend-future-dusk',
      name: 'Future Dusk',
      hex: '#4C516D',
      family: 'cool-dark',
      momentum: 93,
      keywords: ['dusk', 'navy', 'indigo', 'midnight', 'slate'],
      note: 'Moody blue-violet neutral replacing flat black for evening layers.',
    },
    {
      id: 'trend-ivory',
      name: 'Ivory',
      hex: '#F0EAD6',
      family: 'light-neutral',
      momentum: 92,
      keywords: ['ivory', 'ecru', 'cream', 'linen', 'white'],
      note: 'Warm unbleached linen and raw silk anchor year-round minimalism.',
    },
    {
      id: 'trend-camel',
      name: 'Camel',
      hex: '#C6A96E',
      family: 'warm-neutral',
      momentum: 91,
      keywords: ['camel', 'oatmeal', 'sand', 'stone', 'beige', 'tan', 'cognac'],
      note: 'Sun-warmed camel tones bridging casual handlooms and structured coats.',
    },
    {
      id: 'trend-forest-emerald',
      name: 'Forest Emerald',
      hex: '#2D5F3A',
      family: 'earth',
      momentum: 89,
      keywords: ['emerald', 'forest', 'green', 'olive', 'dark green'],
      note: 'Deep botanical green that pairs effortlessly with stone and espresso.',
    },
    {
      id: 'trend-storm-gray',
      name: 'Storm Gray',
      hex: '#6B7D8E',
      family: 'cool-neutral',
      momentum: 87,
      keywords: ['storm', 'gray', 'grey', 'charcoal', 'sky blue', 'blue'],
      note: 'Muted slate-blue gray ideal for pleated trousers and soft tailoring.',
    },
    {
      id: 'trend-sage-green',
      name: 'Sage Green',
      hex: '#B2BDA0',
      family: 'earth',
      momentum: 86,
      keywords: ['sage', 'olive', 'mint', 'earthy'],
      note: 'Calming muted botanical perfect for relaxed oxfords and summer layers.',
    },
  ],
  silhouettes: [
    { id: 'sil-relaxed-pleats', name: 'Relaxed Pleats', momentum: 92, subs: ['Trousers', 'Chinos'] },
    { id: 'sil-soft-shoulder', name: 'Soft-Shoulder Tailoring', momentum: 90, subs: ['Blazer', 'Coat', 'Nehru Jacket'] },
    { id: 'sil-handloom-drape', name: 'Fluid Handloom Drape', momentum: 94, subs: ['Kurta', 'Kurta Set', 'Saree', 'Kurti'] },
    { id: 'sil-utility-layer', name: 'Structured Overshirt', momentum: 88, subs: ['Shacket', 'Jacket'] },
    { id: 'sil-fine-knit', name: 'Open-Collar Fine Knit', momentum: 89, subs: ['Polo', 'Sweater', 'Crop Top'] },
  ],
};

export const COLOR_HEX_MAP = {
  ivory: '#F0EAD6',
  ecru: '#EFE8D5',
  cream: '#F4EFE1',
  oatmeal: '#D8CCBA',
  stone: '#C7BCAA',
  beige: '#CFC2AC',
  camel: '#C6A96E',
  cognac: '#9D5D38',
  terracotta: '#9E563E',
  rust: '#9A4E38',
  sage: '#B2BDA0',
  'sage green': '#B2BDA0',
  olive: '#626850',
  'forest emerald': '#2D5F3A',
  'sky blue': '#9BB5CE',
  'storm gray': '#6B7D8E',
  indigo: '#2B3E5E',
  navy: '#232F42',
  'future dusk': '#4C516D',
  charcoal: '#434343',
  espresso: '#3B2C24',
  black: '#1F1D1C',
  obsidian: '#1F1D1C',
  'champagne gold': '#C9AD79',
  burgundy: '#4A0E2F',
  'burgundy noir': '#4A0E2F',
};

export function getColorHex(colorName = '') {
  const key = String(colorName).toLowerCase().trim();
  return COLOR_HEX_MAP[key] || '#C7BCAA';
}
