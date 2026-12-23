/**
 * Centralized Two-Tier Gender-Adaptive Category & Sub-Segment Taxonomy
 * Main Segments -> Sub-Segments tagged with gender: ['men'], ['women'], or ['men', 'women']
 */

export const WARDROBE_PREFERENCES = [
  { id: 'men', label: 'Men', description: 'Tailored, casual & Indian menswear' },
  { id: 'women', label: 'Women', description: 'Contemporary, drapes & Indian womenswear' },
  { id: 'all', label: 'Unisex / All', description: 'Full catalog across every silhouette' },
];

export const MAIN_SEGMENTS = [
  'All',
  'Tops',
  'Bottoms',
  'Ethnic',
  'Outerwear',
  'Footwear',
  'Accessories',
];

export const SUB_SEGMENTS = {
  Tops: [
    { id: 'T-Shirt', label: 'T-Shirt', gender: ['men', 'women'] },
    { id: 'Shirt', label: 'Shirt', gender: ['men', 'women'] },
    { id: 'Polo', label: 'Polo', gender: ['men', 'women'] },
    { id: 'Hoodie', label: 'Hoodie', gender: ['men', 'women'] },
    { id: 'Sweater', label: 'Sweater', gender: ['men', 'women'] },
    { id: 'Top/Blouse', label: 'Top/Blouse', gender: ['women'] },
    { id: 'Crop Top', label: 'Crop Top', gender: ['women'] },
  ],
  Bottoms: [
    { id: 'Jeans', label: 'Jeans', gender: ['men', 'women'] },
    { id: 'Chinos', label: 'Chinos', gender: ['men', 'women'] },
    { id: 'Trousers', label: 'Trousers', gender: ['men', 'women'] },
    { id: 'Shorts', label: 'Shorts', gender: ['men', 'women'] },
    { id: 'Joggers', label: 'Joggers', gender: ['men', 'women'] },
    { id: 'Skirt', label: 'Skirt', gender: ['women'] },
  ],
  Ethnic: [
    // Men
    { id: 'Kurta', label: 'Kurta', gender: ['men'] },
    { id: 'Kurta Set', label: 'Kurta Set', gender: ['men'] },
    { id: 'Nehru Jacket', label: 'Nehru Jacket', gender: ['men'] },
    { id: 'Sherwani', label: 'Sherwani', gender: ['men'] },
    { id: 'Dhoti', label: 'Dhoti', gender: ['men'] },
    // Women
    { id: 'Saree', label: 'Saree', gender: ['women'] },
    { id: 'Blouse', label: 'Blouse', gender: ['women'] },
    { id: 'Kurti', label: 'Kurti', gender: ['women'] },
    { id: 'Lehenga', label: 'Lehenga', gender: ['women'] },
    { id: 'Salwar Suit', label: 'Salwar Suit', gender: ['women'] },
    { id: 'Dupatta', label: 'Dupatta', gender: ['women'] },
  ],
  Outerwear: [
    { id: 'Jacket', label: 'Jacket', gender: ['men', 'women'] },
    { id: 'Blazer', label: 'Blazer', gender: ['men', 'women'] },
    { id: 'Coat', label: 'Coat', gender: ['men', 'women'] },
    { id: 'Shacket', label: 'Shacket', gender: ['men', 'women'] },
  ],
  Footwear: [
    { id: 'Sneakers', label: 'Sneakers', gender: ['men', 'women'] },
    { id: 'Formal Shoes', label: 'Formal Shoes', gender: ['men', 'women'] },
    { id: 'Boots', label: 'Boots', gender: ['men', 'women'] },
    { id: 'Loafers', label: 'Loafers', gender: ['men', 'women'] },
    { id: 'Sandals', label: 'Sandals', gender: ['men', 'women'] },
    { id: 'Juttis', label: 'Juttis', gender: ['men', 'women'] },
    { id: 'Heels', label: 'Heels', gender: ['women'] },
    { id: 'Flats', label: 'Flats', gender: ['women'] },
  ],
  Accessories: [
    { id: 'Watch', label: 'Watch', gender: ['men', 'women'] },
    { id: 'Cap / Hat', label: 'Cap / Hat', gender: ['men', 'women'] },
    { id: 'Sunglasses', label: 'Sunglasses', gender: ['men', 'women'] },
    { id: 'Belt', label: 'Belt', gender: ['men', 'women'] },
    { id: 'Bag / Backpack', label: 'Bag / Backpack', gender: ['men', 'women'] },
    { id: 'Jewelry', label: 'Jewelry', gender: ['men', 'women'] },
    { id: 'Handbag / Clutch', label: 'Handbag / Clutch', gender: ['women'] },
    { id: 'Earrings', label: 'Earrings', gender: ['women'] },
    { id: 'Bangles', label: 'Bangles', gender: ['women'] },
  ],
};

export const ITEM_STATUSES = [
  { id: 'Clean', tone: 'bg-[#EEF3EC] text-[#455940] border-[#D5E0D1]' },
  { id: 'In Laundry', tone: 'bg-[#F8EFE6] text-[#8B5D2A] border-[#EAD9C4]' },
  { id: 'At Tailor', tone: 'bg-[#EFF1F5] text-[#435169] border-[#D5DCE6]' },
  { id: 'Dry Cleaning', tone: 'bg-[#F4EEF4] text-[#664A66] border-[#E0D4E0]' },
  { id: 'Lent Out', tone: 'bg-[#F9ECEA] text-[#96423A] border-[#EBD2CE]' },
];

export const OCCASIONS = ['Everyday', 'Work', 'Formal', 'Evening', 'Sport'];

export const COLOR_PALETTE = [
  { name: 'Ivory', hex: '#F4F0E6', group: 'light-neutral' },
  { name: 'Oatmeal', hex: '#D8CCBA', group: 'light-neutral' },
  { name: 'Stone', hex: '#C7BCAA', group: 'light-neutral' },
  { name: 'Camel', hex: '#A9865B', group: 'warm-neutral' },
  { name: 'Cognac', hex: '#9D5D38', group: 'warm-accent' },
  { name: 'Terracotta', hex: '#9E563E', group: 'warm-accent' },
  { name: 'Sage', hex: '#7A8E78', group: 'earth' },
  { name: 'Olive', hex: '#626850', group: 'earth' },
  { name: 'Sky Blue', hex: '#9BB5CE', group: 'cool-light' },
  { name: 'Indigo', hex: '#2B3E5E', group: 'dark-neutral' },
  { name: 'Navy', hex: '#232F42', group: 'dark-neutral' },
  { name: 'Charcoal', hex: '#434343', group: 'dark-neutral' },
  { name: 'Espresso', hex: '#3B2C24', group: 'dark-neutral' },
  { name: 'Black', hex: '#1F1D1C', group: 'dark-neutral' },
  { name: 'Champagne Gold', hex: '#C9AD79', group: 'warm-accent' },
  { name: 'Burgundy', hex: '#6B2C32', group: 'warm-accent' },
];

/**
 * Returns sub-segments matching a given main segment and wardrobe preference.
 * If showAll is true or preference === 'all', returns every sub-segment for that category.
 */
export function getSubSegmentsFor(mainSegment, preference = 'men', showAll = false) {
  if (!mainSegment || mainSegment === 'All') return [];
  const list = SUB_SEGMENTS[mainSegment] || [];
  if (showAll || preference === 'all') return list;
  return list.filter((sub) => sub.gender.includes(preference));
}

/**
 * Checks whether an item matches the active wardrobe preference.
 * Items without explicit gender are treated as unisex (['men', 'women']).
 */
export function itemMatchesPreference(item, preference = 'men', showAll = false) {
  if (showAll || preference === 'all') return true;
  if (!item) return true;
  const g = item.gender;
  if (!g) return true;
  if (Array.isArray(g)) return g.includes(preference);
  if (g === 'unisex' || g === 'all') return true;
  return g === preference;
}

/**
 * Returns flat list of all sub-segments for AI / search helpers.
 */
export function getAllSubSegmentsFlat(preference = 'all') {
  return Object.entries(SUB_SEGMENTS).flatMap(([category, subs]) =>
    subs
      .filter((s) => preference === 'all' || s.gender.includes(preference))
      .map((s) => ({ ...s, category }))
  );
}

/**
 * Computes color compatibility between two color names for Shop Scan and AI pairing.
 */
export function areColorsHarmonious(colorA, colorB) {
  if (!colorA || !colorB) return true;
  const norm = (s) => s.toLowerCase().trim();
  const findGroup = (name) => {
    const n = norm(name);
    const match = COLOR_PALETTE.find(
      (c) => norm(c.name) === n || n.includes(norm(c.name)) || norm(c.name).includes(n)
    );
    return match ? match.group : 'neutral';
  };
  const gA = findGroup(colorA);
  const gB = findGroup(colorB);
  const neutrals = ['light-neutral', 'warm-neutral', 'dark-neutral', 'neutral'];
  if (neutrals.includes(gA) || neutrals.includes(gB)) return true;
  if (gA === gB) return true;
  if (gA === 'earth' && gB === 'warm-accent') return true;
  if (gA === 'warm-accent' && gB === 'earth') return true;
  if (gA === 'cool-light' && gB === 'earth') return true;
  if (gA === 'earth' && gB === 'cool-light') return true;
  return false;
}
