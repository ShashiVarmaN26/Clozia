/**
 * CLOZIA AI Service Adapter
 * --------------------------------------------------------------------------
 * 1. Smart Local Natural-Language Q&A Engine (works instantly, no key needed):
 *    Parses free-form inventory counts, category/color/status filters, item
 *    lookups, outfit & color pairings, trip checklists, and cost-per-wear stats
 *    directly against the live CLOZIA app state.
 * 2. Optional Live Gemini API Mode (`localStorage` key `clozia_gemini_key`):
 *    When a user saves a Gemini API key in the drawer's Settings gear menu,
 *    free-form messages + a compact live JSON snapshot of their wardrobe are
 *    sent straight to Gemini `generateContent` for open-ended conversation.
 */

import { areColorsHarmonious, getAllSubSegmentsFlat, itemMatchesPreference } from '../data/categories.js';
import { INITIAL_TREND_SIGNALS, getColorHex } from '../data/trends2026.js';
import { ACTIVITY_TAGS, buildSmartTripPlan } from './tripPlanner.js';

export const GEMINI_KEY_STORAGE = 'clozia_gemini_key';

export const DEFAULT_AI_MEMORY = {
  colors: {
    Ivory: 4,
    Charcoal: 3,
    Espresso: 3,
    Stone: 2,
  },
  categories: {
    Tops: 3,
    Bottoms: 3,
    Footwear: 2,
  },
  occasions: {
    Work: 3,
    Everyday: 2,
  },
  silhouettes: {
    Shirt: 3,
    Trousers: 3,
    Loafers: 2,
  },
  pairings: {
    'Ivory + Charcoal': 4,
    'Stone + Olive': 2,
  },
  aesthetics: {
    Classic: 4,
    'Quiet Luxury': 3,
  },
  events: 6,
  lastUpdated: new Date().toISOString().slice(0, 10),
};

export const MEMORY_WEIGHTS = {
  wear: 3,
  like: 2,
  save: 2,
  tryOn: 2,
  refresh: -1,
  dislike: -3,
};

function addWeight(bucket, key, delta) {
  if (!key) return bucket;
  const next = { ...bucket };
  next[key] = Number(((next[key] || 0) + delta).toFixed(1));
  return next;
}

/**
 * Updates numeric taste weights in aiMemory from any real user event:
 *   wear (+3), like/save/tryOn (+2), refresh (-1), dislike (-3)
 */
export function updateAiMemory(prevMemory, { type, items = [], occasion, aesthetic }) {
  const base = prevMemory || DEFAULT_AI_MEMORY;
  const delta = MEMORY_WEIGHTS[type] ?? 0;
  if (!delta) return base;

  let colors = { ...base.colors };
  let categories = { ...base.categories };
  let silhouettes = { ...base.silhouettes };
  let occasions = { ...base.occasions };
  let pairings = { ...base.pairings };
  let aesthetics = { ...base.aesthetics };

  items.forEach((item) => {
    if (!item) return;
    if (item.color) colors = addWeight(colors, item.color, delta);
    if (item.category) categories = addWeight(categories, item.category, delta);
    if (item.subCategory) silhouettes = addWeight(silhouettes, item.subCategory, delta);
  });

  if (occasion) {
    occasions = addWeight(occasions, occasion, delta);
  }
  if (aesthetic) {
    aesthetics = addWeight(aesthetics, aesthetic, delta);
  }

  // Track pairwise color combinations (alphabetically normalized)
  const uniqueColors = [...new Set(items.map((i) => i?.color).filter(Boolean))];
  if (uniqueColors.length >= 2) {
    const pairKey = [uniqueColors[0], uniqueColors[1]].sort().join(' + ');
    pairings = addWeight(pairings, pairKey, delta);
  }

  return {
    colors,
    categories,
    occasions,
    silhouettes,
    pairings,
    aesthetics,
    events: (base.events || 0) + 1,
    lastUpdated: new Date().toISOString().slice(0, 10),
  };
}

/**
 * Derives human-readable taste insights for the "What CLOZIA Learned" card in YouTab.
 */
export function getMemoryInsights(aiMemory = DEFAULT_AI_MEMORY) {
  const sortEntries = (obj = {}, positive = true) =>
    Object.entries(obj)
      .filter(([, w]) => (positive ? w > 0 : w < 0))
      .sort((a, b) => (positive ? b[1] - a[1] : a[1] - b[1]))
      .slice(0, 5)
      .map(([name, weight]) => ({ name, weight, hex: getColorHex(name) }));

  return {
    totalSignals: aiMemory?.events || 0,
    topColors: sortEntries(aiMemory?.colors, true),
    topPairings: sortEntries(aiMemory?.pairings, true),
    topSilhouettes: sortEntries(aiMemory?.silhouettes, true),
    topOccasions: sortEntries(aiMemory?.occasions, true),
    avoidedPairings: sortEntries(aiMemory?.pairings, false),
  };
}

/**
 * Boosts matching 2026-27 trend signal momentum when a user likes/saves a post.
 */
export function bumpTrendMomentum(trendSignals, textBlob = '', amount = 1) {
  const base = trendSignals || INITIAL_TREND_SIGNALS;
  const hay = String(textBlob).toLowerCase();
  return {
    ...base,
    colors: base.colors.map((c) => {
      const hit =
        hay.includes(c.name.toLowerCase()) ||
        (c.keywords || []).some((kw) => hay.includes(kw));
      return hit ? { ...c, momentum: Math.min(99, c.momentum + amount) } : c;
    }),
  };
}

/**
 * Scores a candidate outfit combination using color harmony, live aiMemory
 * weights, and 2026-27 trend momentum.
 */
function scoreCombo(items, aiMemory, trendBonus = 0, baseScore = 82) {
  let score = baseScore + trendBonus;
  const memColors = aiMemory?.colors || {};
  const memPairings = aiMemory?.pairings || {};
  const memSil = aiMemory?.silhouettes || {};

  items.forEach((it) => {
    if (!it) return;
    score += Math.min(6, Math.max(-8, (memColors[it.color] || 0) * 0.9));
    score += Math.min(4, Math.max(-5, (memSil[it.subCategory] || 0) * 0.6));
  });

  const uniq = [...new Set(items.map((i) => i?.color).filter(Boolean))];
  if (uniq.length >= 2) {
    const key = [uniq[0], uniq[1]].sort().join(' + ');
    score += Math.min(8, Math.max(-14, (memPairings[key] || 0) * 1.4));
  }

  return Math.max(48, Math.min(98, Math.round(score)));
}

/**
 * Color & Dress Combination Generator:
 * Given ANY single anchor piece (or just an occasion), returns 3 scored combos:
 *   1. Safe Classic (Neutral Anchor + Tone-on-Tone)
 *   2. Trend-Forward (Incorporating a 2026–27 trending color)
 *   3. Bold Contrast (Complementary accent pairing)
 * Plus a "Shop the Missing Piece" bridge when a trending color isn't owned!
 */
export function generateColorCombos({
  anchorItem,
  occasion = 'Everyday',
  closet,
  products,
  trendSignals = INITIAL_TREND_SIGNALS,
  aiMemory = DEFAULT_AI_MEMORY,
  profile,
}) {
  const pref = profile?.wardrobePreference || 'men';
  const cleanCloset = closet.filter((i) => i.status === 'Clean');
  const pool = cleanCloset.length >= 3 ? cleanCloset : closet;

  const anchor =
    anchorItem ||
    pool.find((i) => (i.occasions || []).includes(occasion)) ||
    pool[0];

  const complementCats = (cat) =>
    cat === 'Tops'
      ? ['Bottoms', 'Footwear', 'Outerwear']
      : cat === 'Bottoms'
      ? ['Tops', 'Footwear', 'Outerwear']
      : cat === 'Footwear'
      ? ['Tops', 'Bottoms', 'Outerwear']
      : cat === 'Ethnic'
      ? ['Footwear', 'Accessories']
      : ['Tops', 'Bottoms', 'Footwear'];

  const otherCats = complementCats(anchor?.category || 'Tops');
  const pickFromCat = (cat, predicate) => {
    const matches = pool.filter((i) => i.id !== anchor?.id && i.category === cat);
    const filtered = matches.filter(predicate);
    return filtered[0] || matches[0] || null;
  };

  // Helper to locate a matching Shop item for a trending color gap
  const findShopBridge = (colorObj, preferredCat) => {
    const byColor = products.find((p) => {
      const hay = `${p.name} ${p.color} ${p.description || ''}`.toLowerCase();
      return (
        itemMatchesPreference(p, pref, true) &&
        (colorObj.keywords || []).some((kw) => hay.includes(kw))
      );
    });
    const fallback = products.find(
      (p) => p.category === preferredCat && itemMatchesPreference(p, pref, true)
    );
    return byColor || fallback || null;
  };

  // 1. Safe Classic (Neutral Anchor + Tone-on-Tone)
  const classicNeutralColors = ['Ivory', 'Stone', 'Oatmeal', 'Charcoal', 'Espresso', 'Black', 'Navy'];
  const classicItems = [
    anchor,
    ...otherCats
      .slice(0, 2)
      .map((cat) => pickFromCat(cat, (i) => classicNeutralColors.includes(i.color))),
  ].filter(Boolean);

  // 2. Trend-Forward (2026-27 Top Trending Color)
  const topTrends = [...(trendSignals?.colors || INITIAL_TREND_SIGNALS.colors)].sort(
    (a, b) => b.momentum - a.momentum
  );
  const chosenTrend =
    topTrends.find(
      (tc) => !(tc.keywords || []).some((kw) => (anchor?.color || '').toLowerCase().includes(kw))
    ) || topTrends[0];

  const ownedTrendMatch = pool.find(
    (i) =>
      i.id !== anchor?.id &&
      i.category !== anchor?.category &&
      (chosenTrend.keywords || []).some((kw) => i.color.toLowerCase().includes(kw))
  );

  const trendItems = [
    anchor,
    ownedTrendMatch || pickFromCat(otherCats[0], (i) => areColorsHarmonious(anchor?.color, i.color)),
    pickFromCat(otherCats[1], (i) => classicNeutralColors.includes(i.color)),
  ].filter(Boolean);

  const trendShopBridge = !ownedTrendMatch
    ? findShopBridge(chosenTrend, otherCats[0] || 'Outerwear')
    : null;

  // 3. Bold Contrast (Complementary accent pairing)
  const accentColors = ['Terracotta', 'Olive', 'Sage', 'Cognac', 'Camel', 'Sky Blue', 'Indigo'];
  const accentItem = pool.find(
    (i) =>
      i.id !== anchor?.id &&
      i.category !== anchor?.category &&
      accentColors.includes(i.color) &&
      i.color.toLowerCase() !== (anchor?.color || '').toLowerCase()
  );
  const boldTrend = topTrends.find((t) => t.name === 'Burgundy Noir') || topTrends[1] || topTrends[0];
  const boldItems = [
    anchor,
    accentItem || pickFromCat(otherCats[0], (i) => i.color !== anchor?.color),
    pickFromCat(otherCats[1], (i) => i.id !== accentItem?.id),
  ].filter(Boolean);

  const boldShopBridge = !accentItem ? findShopBridge(boldTrend, otherCats[0] || 'Tops') : null;

  const memTopColor = getMemoryInsights(aiMemory).topColors[0]?.name;

  return {
    anchor,
    combos: [
      {
        id: 'safe-classic',
        tier: 'Safe Classic',
        tag: 'Neutral Anchor + Tone-on-Tone',
        score: scoreCombo(classicItems, aiMemory, 2, 85),
        palette: classicItems.map((i) => ({ name: i.color, hex: getColorHex(i.color) })),
        items: classicItems,
        reason: `Balances your ${anchor?.color || 'neutral'} ${anchor?.subCategory || 'piece'} with effortless tonal neutrals${memTopColor ? ` — strong match with your recent ${memTopColor} wears` : ''}.`,
        missingPiece: null,
      },
      {
        id: 'trend-forward',
        tier: 'Trend-Forward',
        tag: `2026–27 Signal: ${chosenTrend.name}`,
        score: scoreCombo(trendItems, aiMemory, 5, 83),
        palette: [
          ...trendItems.slice(0, 2).map((i) => ({ name: i.color, hex: getColorHex(i.color) })),
          { name: chosenTrend.name, hex: chosenTrend.hex },
        ],
        items: trendItems,
        reason: ownedTrendMatch
          ? `Pairs your ${anchor?.name} with ${ownedTrendMatch.name} to channel ${chosenTrend.name} (${chosenTrend.momentum}% momentum).`
          : `Balances ${anchor?.color || 'neutral'} ${anchor?.subCategory || 'base'} with trending ${chosenTrend.name} (${chosenTrend.momentum}% momentum) — a crisp upgrade for ${occasion}.`,
        missingPiece: trendShopBridge
          ? {
              label: `Shop ${chosenTrend.name} Piece`,
              color: chosenTrend.name,
              hex: chosenTrend.hex,
              product: trendShopBridge,
            }
          : null,
      },
      {
        id: 'bold-contrast',
        tier: 'Bold Contrast',
        tag: 'Complementary Accent Pairing',
        score: scoreCombo(boldItems, aiMemory, 3, 79),
        palette: boldItems.map((i) => ({ name: i.color, hex: getColorHex(i.color) })),
        items: boldItems,
        reason: `Introduces warm-to-cool contrast around ${anchor?.color || 'your base'} so the silhouette reads editorial without visual clutter.`,
        missingPiece: boldShopBridge
          ? {
              label: `Shop ${boldTrend.name} Accent`,
              color: boldTrend.name,
              hex: boldTrend.hex,
              product: boldShopBridge,
            }
          : null,
      },
    ],
  };
}

export const QUICK_PROMPTS = [
  { id: 'style', label: 'Style me for today', prompt: 'Style me for today' },
  { id: 'gap', label: "What's missing in my closet?", prompt: "What's missing in my closet?" },
  { id: 'pack', label: 'Pack for a 3-day trip', prompt: 'Pack for a 3-day trip' },
  { id: 'unworn', label: 'Check unworn pieces', prompt: 'Check unworn pieces' },
  { id: 'check', label: 'Style Check', prompt: 'Style Check' },
];

export function getGeminiKey() {
  try {
    return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setGeminiKey(key) {
  try {
    const clean = (key || '').trim();
    if (clean) localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
    return clean;
  } catch {
    return '';
  }
}

export function clearGeminiKey() {
  try {
    localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    // ignore
  }
}

/**
 * Compact live snapshot sent to Gemini API when a user configures their key.
 */
function buildLiveStateSnapshot(state) {
  return {
    profile: {
      name: state.profile.name,
      city: state.profile.city,
      wardrobePreference: state.profile.wardrobePreference,
      tasteLevel: state.profile.tasteLevel,
      sizes: state.profile.sizes,
    },
    stats: {
      totalPieces: state.closet.length,
      cleanCount: state.closet.filter((i) => i.status === 'Clean').length,
      inLaundry: state.closet.filter((i) => i.status === 'In Laundry').length,
      atTailor: state.closet.filter((i) => i.status === 'At Tailor').length,
      dryCleaning: state.closet.filter((i) => i.status === 'Dry Cleaning').length,
      lentOut: state.closet.filter((i) => i.status === 'Lent Out').length,
      unwornCount: state.closet.filter((i) => i.wears === 0).length,
      totalValueINR: state.closet.reduce((s, i) => s + (Number(i.price) || 0), 0),
    },
    closet: state.closet.map((i) => ({
      name: i.name,
      brand: i.brand,
      category: i.category,
      subCategory: i.subCategory,
      color: i.color,
      status: i.status,
      wears: i.wears,
      priceINR: i.price,
      occasions: i.occasions,
    })),
    looks: state.looks.map((l) => ({ title: l.title, occasion: l.occasion, wornCount: l.wornCount })),
    trips: state.trips.map((t) => ({
      destination: t.destination,
      days: t.days,
      packed: t.items.filter((x) => x.packed).length,
      unpacked: t.items.filter((x) => !x.packed).map((x) => x.label),
    })),
  };
}

export async function callGeminiAdapter({ prompt, state, apiKey }) {
  const key = (apiKey || getGeminiKey() || import.meta.env?.VITE_GEMINI_API_KEY || '').trim();
  if (!key) return null;
  try {
    const snapshot = buildLiveStateSnapshot(state);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `You are CLOZIA AI, a warm, concise editorial luxury personal stylist based in Bengaluru. Answer the user's question directly using exact counts and garment names from their live wardrobe JSON below. Keep replies crisp (2-5 sentences), use **bold** for counts and item names.\n\nLIVE_WARDROBE_JSON:\n${JSON.stringify(snapshot)}\n\nUSER_QUESTION: ${prompt}`,
                },
              ],
            },
          ],
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Action Helpers (Outfits, Gaps, Trips, Style Check)
// ---------------------------------------------------------------------------
export function generateSubSegmentOutfit({ closet, profile, occasion = 'Everyday', excludeIds = [] }) {
  const pref = profile?.wardrobePreference || 'men';
  const cleanItems = closet.filter(
    (item) => item.status === 'Clean' && itemMatchesPreference(item, pref, false)
  );
  const pool = cleanItems.length >= 2 ? cleanItems : closet.filter((i) => i.status === 'Clean');
  const activePool = pool.length ? pool : closet;

  const pickBy = (predicate, preferOccasion = true) => {
    const matches = activePool.filter(predicate);
    if (!matches.length) return null;
    const occFiltered = preferOccasion
      ? matches.filter((m) => (m.occasions || []).includes(occasion))
      : matches;
    const candidates = occFiltered.length ? occFiltered : matches;
    const fresh = candidates.filter((c) => !excludeIds.includes(c.id));
    const finalPool = fresh.length ? fresh : candidates;
    return finalPool[Math.floor(Math.random() * finalPool.length)];
  };

  const hasSaree = activePool.some((i) => i.subCategory === 'Saree');
  if ((pref === 'women' || pref === 'all') && hasSaree && (occasion === 'Formal' || occasion === 'Evening')) {
    const saree = pickBy((i) => i.subCategory === 'Saree', false);
    const blouse = pickBy((i) => i.subCategory === 'Blouse', false);
    const heels = pickBy((i) => ['Heels', 'Juttis'].includes(i.subCategory) || i.category === 'Footwear', false);
    const earrings = pickBy((i) => ['Earrings', 'Jewelry'].includes(i.subCategory), false);
    const items = [saree, blouse, heels, earrings].filter(Boolean);
    return {
      title: 'Heirloom Drape Edit',
      subtitle: 'Balanced saree proportions finished with sculpted footwear and delicate accents.',
      formula: 'Saree + Blouse + Heels + Earrings',
      occasion,
      items,
    };
  }

  const isEthnic = occasion === 'Formal' && activePool.some((i) => ['Kurta', 'Kurta Set'].includes(i.subCategory));
  if (isEthnic && Math.random() > 0.35) {
    const kurta = pickBy((i) => ['Kurta', 'Kurta Set', 'Kurti'].includes(i.subCategory), false);
    const nehru = pickBy((i) => ['Nehru Jacket', 'Dupatta'].includes(i.subCategory), false);
    const footwear = pickBy((i) => ['Juttis', 'Sandals', 'Loafers', 'Heels'].includes(i.subCategory) || i.category === 'Footwear', false);
    const acc = pickBy((i) => ['Watch', 'Jewelry', 'Earrings', 'Bangles'].includes(i.subCategory), false);
    const items = [kurta, nehru, footwear, acc].filter(Boolean);
    return {
      title: 'Deccan Atelier',
      subtitle: 'Handloom textures elevated with clean collar structure and artisan footwear.',
      formula: items.map((i) => i.subCategory || i.category).join(' + '),
      occasion,
      items,
    };
  }

  const top =
    pickBy((i) => i.category === 'Tops') ||
    pickBy((i) => i.category === 'Ethnic', false);
  const bottom =
    pickBy((i) => i.category === 'Bottoms' && (!top || areColorsHarmonious(top.color, i.color))) ||
    pickBy((i) => i.category === 'Bottoms');
  const layer =
    occasion === 'Work' || occasion === 'Formal' || occasion === 'Evening'
      ? pickBy((i) => i.category === 'Outerwear' && (!top || areColorsHarmonious(top.color, i.color)))
      : null;
  const footwear =
    pickBy((i) =>
      i.category === 'Footwear' &&
      (occasion === 'Sport'
        ? i.subCategory === 'Sneakers'
        : occasion === 'Formal'
        ? ['Loafers', 'Formal Shoes', 'Heels', 'Juttis'].includes(i.subCategory)
        : true)
    ) || pickBy((i) => i.category === 'Footwear');

  const accessorySubs =
    top?.subCategory === 'T-Shirt' && bottom?.subCategory === 'Chinos'
      ? ['Watch', 'Cap / Hat', 'Sunglasses']
      : ['Watch', 'Belt', 'Jewelry', 'Handbag / Clutch', 'Earrings'];
  const accessories = activePool
    .filter((i) => i.category === 'Accessories' && accessorySubs.includes(i.subCategory))
    .slice(0, 2);

  const items = [layer, top, bottom, footwear, ...accessories].filter(Boolean);
  const titleMap = {
    Everyday: top?.subCategory === 'T-Shirt' ? 'Easy Neutral Rhythm' : 'Soft Contrast',
    Work: 'Atelier Tailored',
    Formal: 'Quiet Structure',
    Evening: 'Espresso Dusk',
    Sport: 'Off-Duty Motion',
  };

  return {
    title: titleMap[occasion] || 'Curated Today',
    subtitle: `${occasion} balance built from your Clean ${pref === 'all' ? 'wardrobe' : `${pref}'s`} pieces.`,
    formula: items.map((i) => i.subCategory || i.category).join(' + '),
    occasion,
    items,
  };
}

export function analyzeCapsuleGaps({ closet, products, profile }) {
  const pref = profile?.wardrobePreference || 'men';
  const relevantCloset = closet.filter((i) => itemMatchesPreference(i, pref, false));
  const ownedSubs = new Set(relevantCloset.map((i) => i.subCategory));

  const targetByPref = {
    men: [
      { sub: 'Watch', reason: 'Anchors both T-Shirt + Chinos and tailored Shirts effortlessly.' },
      { sub: 'Cap / Hat', reason: 'Completes relaxed weekend pairings with Sneakers and Tees.' },
      { sub: 'Belt', reason: 'Unifies Espresso Loafers with Charcoal Trousers.' },
      { sub: 'Kurta Set', reason: 'Covers weddings and festive evenings without last-minute rushing.' },
      { sub: 'Coat', reason: 'Elevates evening layers for Bengaluru’s cool nights.' },
    ],
    women: [
      { sub: 'Saree', reason: 'An heirloom ivory silk drape anchors every formal celebration.' },
      { sub: 'Blouse', reason: 'Architectural raw-silk blouse unlocks multiple saree drapes.' },
      { sub: 'Heels', reason: 'Sculpted low block heels elevate sarees, skirts, and trousers.' },
      { sub: 'Earrings', reason: 'Warm brass & pearl drops pull minimal silhouettes together.' },
      { sub: 'Handbag / Clutch', reason: 'Structured evening carry-all for dinner and festive events.' },
      { sub: 'Skirt', reason: 'Fluid midi skirt multiplies outfit combinations with Crop Tops and Shirts.' },
    ],
    all: [
      { sub: 'Watch', reason: 'A minimal dress watch bridges casual and formal silhouettes.' },
      { sub: 'Belt', reason: 'Defines clean waistlines across trousers, chinos, and skirts.' },
      { sub: 'Saree', reason: 'Iconic Indian heirloom piece to pair with Blouse + Heels + Earrings.' },
      { sub: 'Coat', reason: 'Polished outerwear staple for layering year-round.' },
    ],
  };

  const targets = targetByPref[pref] || targetByPref.men;
  const missingTargets = targets.filter((t) => !ownedSubs.has(t.sub));
  const effectiveGaps = missingTargets.length ? missingTargets : targets.slice(0, 3);

  const recommendations = [];
  for (const gap of effectiveGaps) {
    const prod = products.find(
      (p) => p.subCategory === gap.sub && itemMatchesPreference(p, pref, true)
    );
    if (prod && !recommendations.some((r) => r.product.id === prod.id)) {
      recommendations.push({
        product: prod,
        subCategory: gap.sub,
        reason: gap.reason,
      });
    }
  }

  return {
    ownedSubCount: ownedSubs.size,
    totalSubCount: getAllSubSegmentsFlat(pref).length,
    missingSubCategories: effectiveGaps.map((g) => g.sub),
    recommendations: recommendations.slice(0, 4),
  };
}

export function generatePackingTrip({ destination = 'Udaipur', days = 3, closet, profile }) {
  const pref = profile?.wardrobePreference || 'men';
  const pool = closet.filter((i) => itemMatchesPreference(i, pref, false));
  const findFirst = (subs, fallbackCat) =>
    pool.find((i) => subs.includes(i.subCategory)) ||
    pool.find((i) => i.category === fallbackCat) ||
    closet.find((i) => subs.includes(i.subCategory));

  const isWomen = pref === 'women';
  const checklist = isWomen
    ? [
        { label: 'Ivory Chanderi Kurti or Linen Shirt (Day 1)', category: 'Tops', subCategory: 'Shirt' },
        { label: 'Terracotta Crop Top (Day 2 café & stroll)', category: 'Tops', subCategory: 'Crop Top' },
        { label: 'Pleated Midi Skirt or Stone Chinos', category: 'Bottoms', subCategory: 'Skirt' },
        { label: 'Heritage Silk Saree + Blouse (Evening dinner)', category: 'Ethnic', subCategory: 'Saree' },
        { label: 'Champagne Block Heels', category: 'Footwear', subCategory: 'Heels' },
        { label: 'Ivory Court Sneakers (Travel day)', category: 'Footwear', subCategory: 'Sneakers' },
        { label: 'Pearl Drop Earrings', category: 'Accessories', subCategory: 'Earrings' },
        { label: 'Structured Evening Clutch', category: 'Accessories', subCategory: 'Handbag / Clutch' },
        { label: 'Sunglasses & Minimal Watch', category: 'Accessories', subCategory: 'Watch' },
      ]
    : [
        { label: findFirst(['Shirt'], 'Tops')?.name || 'Ivory Linen Shirt', category: 'Tops', subCategory: 'Shirt', closetId: findFirst(['Shirt'], 'Tops')?.id },
        { label: findFirst(['T-Shirt'], 'Tops')?.name || 'Heavyweight Crew T-Shirt', category: 'Tops', subCategory: 'T-Shirt', closetId: findFirst(['T-Shirt'], 'Tops')?.id },
        { label: findFirst(['Polo'], 'Tops')?.name || 'Merino Knit Polo', category: 'Tops', subCategory: 'Polo', closetId: findFirst(['Polo'], 'Tops')?.id },
        { label: findFirst(['Chinos', 'Jeans'], 'Bottoms')?.name || 'Stone Cotton Chinos', category: 'Bottoms', subCategory: 'Chinos', closetId: findFirst(['Chinos', 'Jeans'], 'Bottoms')?.id },
        { label: findFirst(['Trousers'], 'Bottoms')?.name || 'Charcoal Pleated Trousers', category: 'Bottoms', subCategory: 'Trousers', closetId: findFirst(['Trousers'], 'Bottoms')?.id },
        { label: findFirst(['Shacket', 'Blazer', 'Jacket'], 'Outerwear')?.name || 'Olive Twill Shacket', category: 'Outerwear', subCategory: 'Shacket', closetId: findFirst(['Shacket', 'Blazer', 'Jacket'], 'Outerwear')?.id },
        { label: findFirst(['Sneakers'], 'Footwear')?.name || 'Court Sneakers', category: 'Footwear', subCategory: 'Sneakers', closetId: findFirst(['Sneakers'], 'Footwear')?.id },
        { label: findFirst(['Loafers', 'Sandals', 'Juttis'], 'Footwear')?.name || 'Espresso Penny Loafers', category: 'Footwear', subCategory: 'Loafers', closetId: findFirst(['Loafers', 'Sandals', 'Juttis'], 'Footwear')?.id },
        { label: 'Minimalist Leather Watch', category: 'Accessories', subCategory: 'Watch' },
        { label: 'Cotton Twill Cap & Sunglasses', category: 'Accessories', subCategory: 'Cap / Hat' },
        { label: 'Espresso Leather Belt', category: 'Accessories', subCategory: 'Belt' },
      ];

  return {
    id: `trip-${Date.now()}`,
    destination,
    dates: `${days}-Day Curated Escape`,
    days,
    weatherNote: '25°C · Light layers recommended',
    occasion: 'Smart Casual & Evening',
    items: checklist.map((c, idx) => ({
      ...c,
      id: `ti-${Date.now()}-${idx}`,
      packed: false,
    })),
  };
}

export function runStyleCheck({ closet, profile, fileName }) {
  const pref = profile?.wardrobePreference || 'men';
  const cleanSwapCandidates = closet.filter(
    (i) => i.status === 'Clean' && itemMatchesPreference(i, pref, false)
  );
  const swapItem =
    cleanSwapCandidates.find((i) => ['Loafers', 'Nehru Jacket', 'Blazer', 'Shacket', 'Watch'].includes(i.subCategory)) ||
    cleanSwapCandidates[0];

  const colorScore = 88 + ((fileName?.length || 4) % 9);
  const occasionScore = 85 + ((fileName?.length || 7) % 10);

  return {
    colorScore: Math.min(97, colorScore),
    occasionScore: Math.min(96, occasionScore),
    summary:
      'Harmonious tonal contrast detected with balanced warm-to-cool weight. The silhouette reads crisp, intentional, and well-suited for daytime Bengaluru meetings transitioning into evening.',
    swapSuggestion: swapItem
      ? {
          item: swapItem,
          reason: `Try swapping in your ${swapItem.name} (${swapItem.subCategory}) to sharpen the neckline/grounding and elevate texture contrast.`,
        }
      : null,
  };
}

// ---------------------------------------------------------------------------
// Smart Local Natural-Language Q&A Engine
// ---------------------------------------------------------------------------
const CATEGORY_SYNONYMS = [
  { label: 'T-Shirts', match: (i) => i.subCategory === 'T-Shirt', terms: ['t-shirt', 'tshirt', 'tee', 'tees', 't-shirts', 'tshirts'] },
  { label: 'Shirts', match: (i) => i.subCategory === 'Shirt', terms: ['shirt', 'shirts', 'button-down', 'oxford'] },
  { label: 'Polos', match: (i) => i.subCategory === 'Polo', terms: ['polo', 'polos'] },
  { label: 'Tops', match: (i) => i.category === 'Tops', terms: ['top', 'tops', 'upperwear', 'blouse', 'crop top'] },
  { label: 'Trousers', match: (i) => i.subCategory === 'Trousers', terms: ['trouser', 'trousers', 'pants', 'slacks'] },
  { label: 'Chinos', match: (i) => i.subCategory === 'Chinos', terms: ['chino', 'chinos'] },
  { label: 'Jeans', match: (i) => i.subCategory === 'Jeans', terms: ['jean', 'jeans', 'denim'] },
  { label: 'Bottoms', match: (i) => i.category === 'Bottoms', terms: ['bottom', 'bottoms', 'skirt', 'skirts', 'shorts', 'joggers'] },
  { label: 'Kurtas', match: (i) => ['Kurta', 'Kurta Set', 'Kurti'].includes(i.subCategory), terms: ['kurta', 'kurtas', 'kurti', 'kurtis'] },
  { label: 'Nehru Jackets', match: (i) => i.subCategory === 'Nehru Jacket', terms: ['nehru', 'bandhgala', 'bundi'] },
  { label: 'Ethnic wear', match: (i) => i.category === 'Ethnic', terms: ['ethnic', 'traditional', 'indian', 'saree', 'sarees', 'lehenga', 'sherwani'] },
  { label: 'Blazers', match: (i) => i.subCategory === 'Blazer', terms: ['blazer', 'blazers', 'suit jacket'] },
  { label: 'Jackets & Shackets', match: (i) => ['Jacket', 'Shacket'].includes(i.subCategory), terms: ['jacket', 'jackets', 'shacket', 'overshirt', 'overshirts'] },
  { label: 'Outerwear', match: (i) => i.category === 'Outerwear', terms: ['outerwear', 'coat', 'coats', 'layers'] },
  { label: 'Loafers', match: (i) => i.subCategory === 'Loafers', terms: ['loafer', 'loafers'] },
  { label: 'Sneakers', match: (i) => i.subCategory === 'Sneakers', terms: ['sneaker', 'sneakers', 'trainers'] },
  { label: 'Sandals & Kolhapuris', match: (i) => i.subCategory === 'Sandals', terms: ['sandal', 'sandals', 'kolhapuri', 'kolhapuris'] },
  { label: 'Footwear / Shoes', match: (i) => i.category === 'Footwear', terms: ['shoe', 'shoes', 'footwear', 'kicks', 'heels', 'juttis', 'boots'] },
  { label: 'Accessories', match: (i) => i.category === 'Accessories', terms: ['accessory', 'accessories', 'watch', 'watches', 'belt', 'cap', 'hat', 'sunglasses', 'earrings'] },
];

const COLOR_SYNONYMS = [
  { name: 'Black', terms: ['black', 'obsidian', 'jet'] },
  { name: 'Ivory', terms: ['ivory', 'white', 'ecru', 'cream', 'off-white'] },
  { name: 'Navy', terms: ['navy', 'midnight'] },
  { name: 'Indigo', terms: ['indigo', 'dark blue'] },
  { name: 'Sky Blue', terms: ['sky blue', 'blue', 'light blue'] },
  { name: 'Charcoal', terms: ['charcoal', 'grey', 'gray'] },
  { name: 'Stone', terms: ['stone', 'beige', 'sand', 'khaki', 'tan'] },
  { name: 'Oatmeal', terms: ['oatmeal', 'taupe'] },
  { name: 'Olive', terms: ['olive', 'green'] },
  { name: 'Sage', terms: ['sage'] },
  { name: 'Espresso', terms: ['espresso', 'brown', 'chocolate', 'cognac'] },
  { name: 'Camel', terms: ['camel'] },
  { name: 'Terracotta', terms: ['terracotta', 'rust', 'red', 'burnt'] },
];

const STATUS_SYNONYMS = [
  { status: 'In Laundry', terms: ['laundry', 'wash', 'washing', 'dirty'] },
  { status: 'At Tailor', terms: ['tailor', 'alteration', 'alterations', 'stitching'] },
  { status: 'Dry Cleaning', terms: ['dry clean', 'dry cleaning', 'drycleaner', 'dry-clean'] },
  { status: 'Lent Out', terms: ['lent', 'borrowed', 'friend', 'loaned', 'who has'] },
  { status: 'Clean', terms: ['clean', 'ready', 'fresh', 'available'] },
];

function formatItemNames(items, limit = 5) {
  if (!items.length) return 'none';
  const shown = items.slice(0, limit).map((i) => `**${i.name}** (${i.status})`);
  const extra = items.length > limit ? ` and ${items.length - limit} more` : '';
  return `${shown.join(', ')}${extra}`;
}

function matchesTerm(text, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(text);
}

function answerLocalQuestion(lower, state) {
  const { closet, trips, profile } = state;

  // 1. Exact Status queries ("what's in laundry?", "what's at the tailor?", "borrowed clothes")
  const matchedStatus = STATUS_SYNONYMS.find((s) => s.terms.some((t) => matchesTerm(lower, t)));
  const isAskingCountOnly =
    /how many\s+(clothes|pieces|items|garments|outfits)\b/.test(lower) ||
    lower.includes('total clothes') ||
    lower.includes('total pieces') ||
    lower.includes('clothes i have') ||
    lower.includes('pieces i have') ||
    lower.includes('items i have') ||
    lower.includes('in my closet rn') ||
    lower.includes('in my wardrobe');

  if (matchedStatus && !lower.includes('goes with') && !lower.includes('color combo')) {
    const list = closet.filter((i) => i.status === matchedStatus.status);
    const catRef = CATEGORY_SYNONYMS.find((c) => c.terms.some((t) => matchesTerm(lower, t)));
    const refined = catRef ? list.filter(catRef.match) : list;
    const scopeLabel = catRef ? `${matchedStatus.status} ${catRef.label.toLowerCase()}` : `${matchedStatus.status}`;

    // Rich borrower details when asking "who has my borrowed clothes?"
    if (matchedStatus.status === 'Lent Out') {
      const pending = (state.borrowRequests || []).filter((r) => r.status === 'pending');
      const details = refined.length
        ? refined
            .map((i) => `**${i.name}** (with **${i.borrower || 'a friend'}**)`)
            .join(', ')
        : 'none currently lent out';
      const pendingText =
        pending.length > 0
          ? `\nPending borrow request${pending.length > 1 ? 's' : ''}: **${pending.length}** (${pending.map((r) => `${r.borrowerName} → ${r.itemName}`).join(', ')}).`
          : '';
      return {
        role: 'assistant',
        type: 'items',
        text: `You have **${refined.length}** piece${refined.length === 1 ? '' : 's'} **Lent Out**: ${details}.${pendingText}`,
        payload: { items: refined },
      };
    }

    return {
      role: 'assistant',
      type: 'items',
      text:
        refined.length > 0
          ? `You have **${refined.length}** piece${refined.length === 1 ? '' : 's'} marked **${scopeLabel}**: ${formatItemNames(refined, 6)}.`
          : `You have **0** pieces currently marked **${scopeLabel}**.`,
      payload: { items: refined },
    };
  }

  // 2. Most worn / least worn / never worn
  if (lower.includes('most worn') || lower.includes('favorite piece') || lower.includes('worn the most') || lower.includes('best value')) {
    const sorted = [...closet].sort((a, b) => b.wears - a.wears);
    const top = sorted[0];
    if (top) {
      const cpw = top.wears > 0 ? Math.round(top.price / top.wears) : top.price;
      return {
        role: 'assistant',
        type: 'items',
        text: `Your most worn piece is **${top.name}** (${top.brand}) with **${top.wears} wears** — just **₹${cpw}/wear**! Runners-up: **${sorted[1]?.name}** (${sorted[1]?.wears} wears) and **${sorted[2]?.name}** (${sorted[2]?.wears} wears).`,
        payload: { items: sorted.slice(0, 3) },
      };
    }
  }

  if (lower.includes('haven\'t worn') || lower.includes('havent worn') || lower.includes('not worn') || lower.includes('never worn') || lower.includes('unworn') || lower.includes('0 wear')) {
    const unworn = closet.filter((i) => i.wears === 0);
    return {
      role: 'assistant',
      type: 'unworn',
      text:
        unworn.length > 0
          ? `Found **${unworn.length} unworn piece${unworn.length > 1 ? 's' : ''}** (0 wears): ${formatItemNames(unworn, 5)}. Tap any below to list for Swap / Resale.`
          : 'Every single piece in your closet has been worn at least once!',
      payload: { items: unworn },
    };
  }

  // 3. Wardrobe Value & Cost-Per-Wear summary
  if (lower.includes('value') || lower.includes('worth') || lower.includes('spent') || lower.includes('cost per wear') || lower.includes('cpw') || lower.includes('expensive')) {
    const totalVal = closet.reduce((s, i) => s + (Number(i.price) || 0), 0);
    const totalWears = closet.reduce((s, i) => s + (Number(i.wears) || 0), 0);
    const avgCpw = totalWears > 0 ? Math.round(totalVal / totalWears) : 0;
    const priciest = [...closet].sort((a, b) => b.price - a.price)[0];
    return {
      role: 'assistant',
      type: 'items',
      text: `Your closet totals **₹${totalVal.toLocaleString('en-IN')}** across **${closet.length} pieces** (**${totalWears} total wears**, average **₹${avgCpw.toLocaleString('en-IN')}/wear**). Your highest-value piece is **${priciest?.name}** at **₹${priciest?.price.toLocaleString('en-IN')}**.`,
      payload: { items: priciest ? [priciest] : [] },
    };
  }

  // 4. Packing Trip inspection ("what's in my Goa trip?", "what's still not packed?")
  if (lower.includes('goa') || lower.includes('not packed') || lower.includes('unpacked') || (lower.includes('trip') && !lower.includes('pack for') && !lower.includes('plan my packing'))) {
    const trip =
      trips.find((t) => lower.includes(t.destination.toLowerCase())) || trips[0];
    if (!trip) {
      return {
        role: 'assistant',
        type: 'text',
        text: 'You have no packing trips saved yet. Say **"Plan my packing for Goa beaches for 4 days"** and I’ll build a checklist!',
      };
    }
    const packed = trip.items.filter((i) => i.packed);
    const unpacked = trip.items.filter((i) => !i.packed);
    return {
      role: 'assistant',
      type: 'trip',
      text: `Your **${trip.destination}** trip (${trip.dates}) has **${packed.length} of ${trip.items.length}** packed. Still to pack (**${unpacked.length}**): ${unpacked.length ? unpacked.map((i) => `**${i.label}**`).join(', ') : 'everything is packed!'}.`,
      payload: { trip },
    };
  }

  // 5. Color pairing / Outfit advice (strict word-boundary matching!)
  const matchedColor = COLOR_SYNONYMS.find((c) => c.terms.some((t) => matchesTerm(lower, t)));
  const matchedCat = CATEGORY_SYNONYMS.find((c) => c.terms.some((t) => matchesTerm(lower, t)));

  if (lower.includes('goes with') || lower.includes('pair with') || lower.includes('match with') || lower.includes('color combo') || lower.includes('style with')) {
    const anchor = closet.find(
      (i) =>
        (!matchedColor || i.color.toLowerCase() === matchedColor.name.toLowerCase()) &&
        (!matchedCat || matchedCat.match(i))
    );
    const baseColor = matchedColor?.name || anchor?.color || 'Stone';
    const baseCategory = anchor?.category || (matchedCat?.label === 'Chinos' || matchedCat?.label === 'Jeans' ? 'Bottoms' : 'Tops');
    const pairings = closet
      .filter(
        (i) =>
          i.status === 'Clean' &&
          i.category !== baseCategory &&
          areColorsHarmonious(baseColor, i.color)
      )
      .slice(0, 4);

    return {
      role: 'assistant',
      type: 'items',
      text: pairings.length
        ? `For **${anchor ? anchor.name : `${baseColor} ${matchedCat?.label || 'pieces'}`}**, pair with these Clean harmonious pieces from your closet: ${formatItemNames(pairings, 4)}.`
        : `Neutrals like **Ivory**, **Charcoal**, **Espresso**, and **Stone** pair effortlessly with **${baseColor}**.`,
      payload: { items: pairings },
    };
  }

  if (lower.includes('wedding') || lower.includes('dinner') || lower.includes('office') || lower.includes('date') || lower.includes('party') || lower.includes('brunch') || lower.includes('gym') || lower.includes('wear to')) {
    const occ =
      lower.includes('wedding') ? 'Formal'
      : lower.includes('office') || lower.includes('meeting') || lower.includes('work') ? 'Work'
      : lower.includes('dinner') || lower.includes('date') || lower.includes('party') ? 'Evening'
      : lower.includes('gym') || lower.includes('run') ? 'Sport'
      : 'Everyday';
    const edit = generateSubSegmentOutfit({ closet, profile, occasion: occ });
    return {
      role: 'assistant',
      type: 'items',
      text: `For that occasion (**${occ}**), I’d reach for **${edit.title}** from your Clean closet: ${edit.items.map((i) => `**${i.name}**`).join(' + ')}.`,
      payload: { items: edit.items },
    };
  }

  // 6. Specific category and/or color inventory count & lookup
  if (matchedCat || matchedColor) {
    const matches = closet.filter((i) => {
      const catOk = !matchedCat || matchedCat.match(i);
      const colOk = !matchedColor || i.color.toLowerCase() === matchedColor.name.toLowerCase();
      return catOk && colOk;
    });
    const cleanCount = matches.filter((i) => i.status === 'Clean').length;
    const desc = [matchedColor?.name, matchedCat?.label || 'items'].filter(Boolean).join(' ');
    const isYesNo = lower.startsWith('do i have') || lower.startsWith('have i got');

    return {
      role: 'assistant',
      type: 'items',
      text:
        matches.length > 0
          ? `${isYesNo ? 'Yes — ' : ''}You have **${matches.length} ${desc}** (**${cleanCount} Clean**): ${formatItemNames(matches, 6)}.`
          : `${isYesNo ? 'No — ' : ''}You have **0 ${desc}** in your closet right now. You can add one in **Closet → + Add piece** or browse **Shop**.`,
      payload: { items: matches },
    };
  }

  // 7. Total wardrobe count & complete status/category breakdown
  if (isAskingCountOnly || lower.includes('how many') || lower.includes('inventory') || lower.includes('breakdown') || lower.includes('summary')) {
    const clean = closet.filter((i) => i.status === 'Clean').length;
    const laundry = closet.filter((i) => i.status === 'In Laundry').length;
    const tailor = closet.filter((i) => i.status === 'At Tailor').length;
    const dryClean = closet.filter((i) => i.status === 'Dry Cleaning').length;
    const lent = closet.filter((i) => i.status === 'Lent Out').length;

    const byCat = ['Tops', 'Bottoms', 'Ethnic', 'Outerwear', 'Footwear', 'Accessories']
      .map((cat) => ({ cat, n: closet.filter((i) => i.category === cat).length }))
      .filter((x) => x.n > 0)
      .map((x) => `**${x.n}** ${x.cat}`)
      .join(' · ');

    return {
      role: 'assistant',
      type: 'items',
      text: `You have **${closet.length} pieces** right now — **${clean} Clean**, **${laundry} In Laundry**, **${tailor} At Tailor**, **${dryClean} Dry Cleaning**, and **${lent} Lent Out**.\nBy segment: ${byCat}.`,
      payload: { items: closet.slice(0, 4) },
    };
  }

  // 8. Keyword search across item names / brands / colors / sub-segments before falling back
  const stopWords = new Set(['what', 'have', 'does', 'with', 'show', 'list', 'find', 'tell', 'about', 'that', 'this', 'from', 'your', 'mine', 'clothes', 'wear', 'please', 'right', 'now']);
  const tokens = lower
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !stopWords.has(t));

  if (tokens.length > 0) {
    const hits = closet.filter((item) => {
      const hay = `${item.name} ${item.brand} ${item.color} ${item.category} ${item.subCategory} ${item.status} ${(item.occasions || []).join(' ')}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    });
    if (hits.length > 0) {
      return {
        role: 'assistant',
        type: 'items',
        text: `Found **${hits.length}** matching piece${hits.length === 1 ? '' : 's'} in your closet: ${formatItemNames(hits, 6)}.`,
        payload: { items: hits },
      };
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// Main Dispatcher
// ---------------------------------------------------------------------------
export async function processCloziaPrompt({ prompt, state, actions }) {
  const text = (prompt || '').trim();
  const lower = text.toLowerCase();
  const { closet, products, profile } = state;

  // Action Intent 0: Share Closet preset ("Share my clean everyday capsule")
  if (lower.includes('share my') || lower.includes('share closet') || (lower.includes('share') && lower.includes('capsule'))) {
    const cleanOnly = lower.includes('clean');
    actions.openShareWithPreset?.({
      scope: cleanOnly ? 'clean' : 'all',
    });
    const count = closet.filter(
      (i) => i.visibility !== 'Private' && (!cleanOnly || i.status === 'Clean')
    ).length;
    return {
      role: 'assistant',
      type: 'text',
      text: `Opened your **Share Closet** modal preset to **${cleanOnly ? 'Only Clean Items' : 'All Shared Items'}** (**${count} pieces** visible to guests). Tap **Preview Public View** or copy your link to share.`,
    };
  }

  // Action Intent 1: Style me for today
  if (lower.includes('style me') || lower.includes('outfit for today') || lower.includes('what should i wear today')) {
    const detectedOcc =
      ['Work', 'Formal', 'Evening', 'Sport', 'Everyday'].find((o) => lower.includes(o.toLowerCase())) ||
      state.activeOccasion ||
      'Everyday';
    const look = generateSubSegmentOutfit({ closet, profile, occasion: detectedOcc });
    const savedLook = actions.addLookFromAI(look);
    return {
      role: 'assistant',
      type: 'outfit',
      text: `I styled **${look.title}** from your Clean ${profile.wardrobePreference === 'all' ? 'wardrobe' : `${profile.wardrobePreference}'s`} pieces using **${look.formula}** — and updated your Today card & Saved Looks.`,
      payload: { look: savedLook, items: look.items },
    };
  }

  // Action Intent 2: Capsule Gap Finder
  if (lower.includes('missing') || lower.includes('gap') || lower.includes('capsule')) {
    const analysis = analyzeCapsuleGaps({ closet, products, profile });
    return {
      role: 'assistant',
      type: 'gaps',
      text: `You cover **${analysis.ownedSubCount} of ${analysis.totalSubCount}** sub-segments for your **${profile.wardrobePreference === 'all' ? 'Unisex / All' : profile.wardrobePreference}** wardrobe. Adding **${analysis.missingSubCategories.slice(0, 3).join(', ')}** unlocks the most new outfits.`,
      payload: analysis,
    };
  }

  // Action Intent 3: Activity-based Smart Trip Planner ("Plan my packing for Goa beaches for 4 days")
  if (
    (lower.includes('plan my packing') ||
      lower.includes('pack for') ||
      lower.includes('create trip') ||
      lower.includes('new trip') ||
      lower.includes('pack a')) &&
    !lower.includes('not packed')
  ) {
    const dayMatch = text.match(/(\d+)\s*-?\s*day/i);
    const days = dayMatch ? Math.min(14, Math.max(1, Number(dayMatch[1]))) : 4;
    const destination = lower.includes('goa')
      ? 'Goa'
      : lower.includes('jaipur')
      ? 'Jaipur'
      : lower.includes('udaipur')
      ? 'Udaipur'
      : lower.includes('mumbai')
      ? 'Mumbai'
      : lower.includes('manali')
      ? 'Manali'
      : lower.includes('kochi')
      ? 'Kochi'
      : lower.includes('coorg')
      ? 'Coorg'
      : 'Goa';

    const matchedActs = ACTIVITY_TAGS.filter((tag) => {
      const t = tag.toLowerCase();
      return (
        lower.includes(t) ||
        (t === 'beaches' && lower.includes('beach')) ||
        (t === 'cafes' && lower.includes('cafe')) ||
        (t === 'nightlife' && (lower.includes('club') || lower.includes('party'))) ||
        (t === 'temples / ethnic' && (lower.includes('temple') || lower.includes('ethnic'))) ||
        (t === 'gym / sports' && (lower.includes('gym') || lower.includes('sport')))
      );
    });
    const activities = matchedActs.length ? matchedActs : ['Beaches', 'Cafes'];
    const start = new Date();
    const end = new Date(start.getTime() + (days - 1) * 86400000);
    const startDate = start.toISOString().slice(0, 10);
    const endDate = end.toISOString().slice(0, 10);

    const newTrip = buildSmartTripPlan({
      destination,
      startDate,
      endDate,
      travelStyle: lower.includes('light') ? 'Light Carry-On' : lower.includes('heavy') ? 'Heavy' : 'Standard',
      activities,
      closet,
      profile,
    });
    actions.addTrip(newTrip);
    actions.openPackingChecklist?.();
    return {
      role: 'assistant',
      type: 'trip',
      text: `Planned your **${days}-day ${destination}** trip (**${activities.join(', ')}**) with **${newTrip.dayOutfits.length} day-by-day Clean outfits**, **${newTrip.items.length} grouped items**, and **${newTrip.missingEssentials.length} missing essentials** — opening your checklist now.`,
      payload: { trip: newTrip },
    };
  }

  // Action Intent 4: Style Check upload prompt
  if (lower === 'style check' || lower.includes('mirror selfie') || lower.includes('rate my outfit')) {
    return {
      role: 'assistant',
      type: 'style-check-prompt',
      text: 'Upload a quick mirror selfie below and I’ll score color harmony, occasion fit, and suggest one crisp swap from your closet.',
    };
  }

  // Live Gemini API pass-through when user has saved a key in AI Settings
  const liveReply = await callGeminiAdapter({ prompt: text, state });
  if (liveReply) {
    return {
      role: 'assistant',
      type: 'text',
      text: liveReply,
      engine: 'gemini',
    };
  }

  // Smart Local Natural-Language Q&A Engine (handles counts, statuses, colors, searches, pairings, trips, value!)
  const localAnswer = answerLocalQuestion(lower, state);
  if (localAnswer) {
    return { ...localAnswer, engine: 'local' };
  }

  // Polite conversational fallback with live context
  const cleanCount = closet.filter((i) => i.status === 'Clean').length;
  return {
    role: 'assistant',
    type: 'text',
    text: `Your closet has **${closet.length} pieces** (**${cleanCount} Clean**). Ask me anything like **"how many shirts do I have?"**, **"what's in laundry?"**, **"what goes with stone chinos?"**, **"what's in my Goa trip?"**, or add your Gemini API key in the **gear icon** above for open-ended chat.`,
  };
}
