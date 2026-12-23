/**
 * AI Trip Planner & Activity-Based Packing Engine
 * --------------------------------------------------------------------------
 * Pulls day-by-day Outfit & Accessory suggestions strictly from Clean items
 * in the user's Closet, matches selected activity tags + gender preference,
 * identifies Missing Essentials not currently owned, and fetches live weather
 * via Open-Meteo with a clean seasonal fallback when offline.
 */

import { itemMatchesPreference } from '../data/categories.js';

export const ACTIVITY_TAGS = [
  'Beaches',
  'Nightlife',
  'Sightseeing',
  'Trekking',
  'Cafes',
  'Temples / Ethnic',
  'Business',
  'Gym / Sports',
];

export const TRAVEL_STYLES = [
  { id: 'Light Carry-On', label: 'Light Carry-On', multiplier: 0.75, note: 'Capsule layers, minimal pairs' },
  { id: 'Standard', label: 'Standard', multiplier: 1.0, note: 'Balanced day-to-night options' },
  { id: 'Heavy', label: 'Heavy', multiplier: 1.35, note: 'Extra backups & accessories' },
];

export const CHECKLIST_GROUPS = [
  'Clothing',
  'Footwear',
  'Accessories',
  'Essentials / Toiletries',
  'Electronics & Docs',
];

const SEASONAL_FALLBACKS = {
  goa: { temp: 29, summary: 'Sunny & breezy coastal', humidity: 64, source: 'Seasonal forecast' },
  jaipur: { temp: 23, summary: 'Crisp sunny days, cool evenings', humidity: 38, source: 'Seasonal forecast' },
  udaipur: { temp: 24, summary: 'Pleasant lakeshore sun', humidity: 41, source: 'Seasonal forecast' },
  mumbai: { temp: 28, summary: 'Warm humid coast', humidity: 68, source: 'Seasonal forecast' },
  bengaluru: { temp: 23, summary: 'Mild & breezy', humidity: 54, source: 'Seasonal forecast' },
  manali: { temp: 9, summary: 'Cold mountain air', humidity: 52, source: 'Seasonal forecast' },
  kochi: { temp: 30, summary: 'Tropical warm & humid', humidity: 74, source: 'Seasonal forecast' },
  delhi: { temp: 18, summary: 'Cool clear winter air', humidity: 45, source: 'Seasonal forecast' },
  coorg: { temp: 21, summary: 'Misty hills, light breeze', humidity: 70, source: 'Seasonal forecast' },
};

const WMO_MAP = {
  0: 'Clear skies',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Misty',
  51: 'Light drizzle',
  61: 'Light rain',
  80: 'Passing showers',
};

export async function fetchDestinationWeather(destination = 'Goa') {
  const key = destination.toLowerCase().trim();
  const fallback =
    Object.entries(SEASONAL_FALLBACKS).find(([k]) => key.includes(k))?.[1] || {
      temp: 25,
      summary: 'Mild seasonal weather',
      humidity: 52,
      source: 'Seasonal fallback',
    };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return fallback;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(destination)}&count=1`,
      { signal: controller.signal }
    );
    if (!geoRes.ok) {
      clearTimeout(timer);
      return fallback;
    }
    const geo = await geoRes.json();
    const place = geo?.results?.[0];
    if (!place) {
      clearTimeout(timer);
      return fallback;
    }
    const wRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!wRes.ok) return fallback;
    const wData = await wRes.json();
    if (!wData?.current) return fallback;
    return {
      temp: Math.round(wData.current.temperature_2m),
      summary: WMO_MAP[wData.current.weather_code] || 'Pleasant',
      humidity: Math.round(wData.current.relative_humidity_2m),
      source: 'Live Open-Meteo',
    };
  } catch {
    return fallback;
  }
}

export function getDaysBetween(startDate, endDate) {
  if (!startDate || !endDate) return 4;
  const s = new Date(startDate);
  const e = new Date(endDate);
  const diff = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
  return Number.isFinite(diff) && diff >= 1 ? Math.min(21, diff) : 4;
}

export function formatTripDates(startDate, endDate) {
  if (!startDate || !endDate) return 'Dec 18 – Dec 21';
  const fmt = (iso) => {
    const d = new Date(`${iso}T00:00:00`);
    return Number.isNaN(d.getTime())
      ? iso
      : d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  };
  return `${fmt(startDate)} – ${fmt(endDate)}`;
}

const MISSING_BY_ACTIVITY = {
  Beaches: [
    { label: 'Swimwear / Resort Trunks', group: 'Clothing', shopQuery: 'shorts', keywords: ['swim', 'trunk', 'bikini'] },
    { label: 'Easy Slip-On Slides', group: 'Footwear', shopQuery: 'sandal', keywords: ['slide', 'flip'] },
    { label: 'SPF 50 Sunscreen', group: 'Essentials / Toiletries', shopQuery: null, keywords: ['sunscreen'] },
    { label: 'Tortoise Sunglasses', group: 'Accessories', shopQuery: 'sunglass', keywords: ['sunglass'] },
    { label: 'Cotton Twill Sun Cap', group: 'Accessories', shopQuery: 'cap', keywords: ['cap', 'hat'] },
  ],
  Nightlife: [
    { label: 'Statement Belt', group: 'Accessories', shopQuery: 'belt', keywords: ['belt'] },
    { label: 'Travel Fragrance Atomizer', group: 'Essentials / Toiletries', shopQuery: null, keywords: ['perfume', 'fragrance'] },
  ],
  Trekking: [
    { label: 'Trail Grip Shoes / Boots', group: 'Footwear', shopQuery: 'sneaker', keywords: ['boot', 'trail', 'trek'] },
    { label: 'Moisture-Wicking Socks (×3)', group: 'Clothing', shopQuery: null, keywords: ['sock'] },
    { label: 'Compact Daypack', group: 'Accessories', shopQuery: 'bag', keywords: ['backpack', 'daypack'] },
  ],
  Cafes: [
    { label: 'Minimalist Leather Watch', group: 'Accessories', shopQuery: 'watch', keywords: ['watch'] },
    { label: 'Light Tote / Crossbody', group: 'Accessories', shopQuery: 'clutch', keywords: ['tote', 'bag', 'clutch'] },
  ],
  Sightseeing: [
    { label: 'Refillable Water Bottle', group: 'Essentials / Toiletries', shopQuery: null, keywords: ['bottle'] },
    { label: 'Portable Power Bank', group: 'Electronics & Docs', shopQuery: null, keywords: ['power bank'] },
  ],
  'Temples / Ethnic': [
    { label: 'Handloom Dupatta / Stole', group: 'Accessories', shopQuery: 'kurta', keywords: ['dupatta', 'stole'] },
    { label: 'Comfort Juttis', group: 'Footwear', shopQuery: 'juttis', keywords: ['jutti'] },
  ],
  Business: [
    { label: 'Garment Steamer / Wrinkle Spray', group: 'Essentials / Toiletries', shopQuery: null, keywords: ['steamer'] },
    { label: 'Laptop Charger & Adapter', group: 'Electronics & Docs', shopQuery: null, keywords: ['laptop'] },
  ],
  'Gym / Sports': [
    { label: 'Breathable Gym Shorts', group: 'Clothing', shopQuery: 'shorts', keywords: ['short', 'jogger', 'gym'] },
    { label: 'Sweat Towel & Electrolytes', group: 'Essentials / Toiletries', shopQuery: null, keywords: ['towel'] },
  ],
};

function groupForClosetItem(item) {
  if (!item) return 'Clothing';
  if (item.category === 'Footwear') return 'Footwear';
  if (item.category === 'Accessories') return 'Accessories';
  return 'Clothing';
}

export function buildSmartTripPlan({
  destination = 'Goa',
  startDate = '2026-12-18',
  endDate = '2026-12-21',
  travelStyle = 'Standard',
  activities = ['Beaches', 'Cafes'],
  weather,
  closet = [],
  profile = {},
}) {
  const days = getDaysBetween(startDate, endDate);
  const pref = profile?.wardrobePreference || 'men';
  const cleanPool = closet.filter(
    (item) => item.status === 'Clean' && itemMatchesPreference(item, pref, false)
  );
  const pool = cleanPool.length >= 3 ? cleanPool : closet.filter((i) => i.status === 'Clean');

  const tops = pool.filter((i) => i.category === 'Tops' || i.category === 'Ethnic');
  const bottoms = pool.filter((i) => i.category === 'Bottoms');
  const layers = pool.filter((i) => i.category === 'Outerwear' || i.subCategory === 'Nehru Jacket');
  const footwear = pool.filter((i) => i.category === 'Footwear');
  const accessories = pool.filter((i) => i.category === 'Accessories');

  const usedIds = new Set();
  const dayOutfits = [];

  for (let d = 0; d < days; d++) {
    const act = activities[d % activities.length] || 'Sightseeing';
    const isEthnic = act === 'Temples / Ethnic';
    const isNight = act === 'Nightlife' || act === 'Business';

    const top = isEthnic
      ? tops.find((i) => i.category === 'Ethnic') || tops[d % Math.max(1, tops.length)]
      : tops.find((i) => i.category === 'Tops' && !usedIds.has(i.id)) || tops[d % Math.max(1, tops.length)];
    const bottom = bottoms[d % Math.max(1, bottoms.length)];
    const layer = isNight && layers.length ? layers[d % layers.length] : null;
    const shoe =
      act === 'Beaches'
        ? footwear.find((i) => i.subCategory === 'Sandals') || footwear[0]
        : act === 'Business' || act === 'Nightlife'
        ? footwear.find((i) => ['Loafers', 'Formal Shoes', 'Heels'].includes(i.subCategory)) || footwear[0]
        : footwear.find((i) => i.subCategory === 'Sneakers') || footwear[d % Math.max(1, footwear.length)];
    const acc = accessories[d % Math.max(1, accessories.length)];

    const selected = [layer, top, bottom, shoe, acc].filter(Boolean);
    selected.forEach((it) => usedIds.add(it.id));

    dayOutfits.push({
      day: d + 1,
      title: `Day ${d + 1} · ${act}`,
      activity: act,
      itemIds: selected.map((s) => s.id),
      itemNames: selected.map((s) => s.name),
    });
  }

  // Build deduplicated checklist items from selected Clean closet pieces
  const checklist = [];
  const seenLabels = new Set();
  const pushItem = (entry) => {
    const k = entry.label.toLowerCase();
    if (seenLabels.has(k)) return;
    seenLabels.add(k);
    checklist.push({
      id: `ti-${Date.now()}-${checklist.length}-${Math.floor(Math.random() * 99)}`,
      label: entry.label,
      group: CHECKLIST_GROUPS.includes(entry.group) ? entry.group : 'Clothing',
      subCategory: entry.subCategory || '',
      closetId: entry.closetId || null,
      packed: Boolean(entry.packed),
      lastMinute: Boolean(entry.lastMinute),
      returnChecked: false,
    });
  };

  const styleMult = TRAVEL_STYLES.find((t) => t.id === travelStyle)?.multiplier || 1;
  const maxItemsFromCloset = Math.max(3, Math.round([...usedIds].length * styleMult));

  [...usedIds].slice(0, maxItemsFromCloset).forEach((id) => {
    const it = closet.find((c) => c.id === id);
    if (!it) return;
    pushItem({
      label: it.name,
      group: groupForClosetItem(it),
      subCategory: it.subCategory,
      closetId: it.id,
    });
  });

  // Always add baseline Essentials & Electronics/Docs
  pushItem({ label: 'Travel Toiletries Pouch & Toothbrush', group: 'Essentials / Toiletries', lastMinute: true });
  pushItem({ label: 'Skincare / Lip Balm & Deodorant', group: 'Essentials / Toiletries' });
  pushItem({ label: 'Phone Charger & Universal Adapter', group: 'Electronics & Docs', lastMinute: true });
  pushItem({ label: 'ID Proof / Flight Tickets & Wallet', group: 'Electronics & Docs', lastMinute: true });
  pushItem({ label: 'Power Bank (10,000mAh)', group: 'Electronics & Docs' });

  // Identify Missing Essentials NOT currently in closet
  const closetHay = closet.map((c) => `${c.name} ${c.subCategory} ${c.category}`).join(' ').toLowerCase();
  const missingEssentials = [];
  const seenMissing = new Set();

  activities.forEach((act) => {
    const list = MISSING_BY_ACTIVITY[act] || [];
    list.forEach((cand) => {
      if (seenMissing.has(cand.label)) return;
      const owned = cand.keywords.some((kw) => closetHay.includes(kw));
      if (!owned) {
        seenMissing.add(cand.label);
        missingEssentials.push({
          id: `miss-${missingEssentials.length}-${cand.label.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          label: cand.label,
          group: cand.group,
          activity: act,
          shopQuery: cand.shopQuery,
        });
      }
    });
  });

  // Ensure common missing beach/travel essentials appear smoothly
  if (activities.includes('Beaches') && !seenMissing.has('SPF 50 Sunscreen')) {
    missingEssentials.push({
      id: 'miss-sunscreen',
      label: 'SPF 50 Sunscreen',
      group: 'Essentials / Toiletries',
      activity: 'Beaches',
      shopQuery: null,
    });
  }

  return {
    id: `trip-${Date.now()}`,
    destination,
    startDate,
    endDate,
    dates: formatTripDates(startDate, endDate),
    days,
    travelStyle,
    activities,
    weatherNote: weather
      ? `${weather.temp}°C · ${weather.summary} (${weather.source})`
      : '25°C · Mild seasonal forecast',
    occasion: activities.join(' · ') || 'Smart Casual',
    dayOutfits,
    missingEssentials,
    items: checklist,
  };
}
