import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Sparkles,
  ShoppingBag,
  Camera,
  Check,
} from 'lucide-react';
import {
  MAIN_SEGMENTS,
  areColorsHarmonious,
  itemMatchesPreference,
} from '../data/categories';
import { BRAND_STOREFRONTS } from '../data/seedData';
import CategoryFilterBar from './CategoryFilterBar';
import StoredImage from './StoredImage';

export default function ShopTab({
  products,
  closet,
  profile,
  bagCount,
  highlightedProductId,
  onAddToBag,
  onTryOnProduct,
  onOpenBag,
}) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeSubCategory, setActiveSubCategory] = useState('All');
  const [activeBrand, setActiveBrand] = useState('all');
  const [showAll, setShowAll] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState({});

  const pref = profile?.wardrobePreference || 'men';

  // Automatic Shop Scan: counts how many items in the user's closet harmonize with this product
  const scanCompatibility = (product) => {
    const matches = closet.filter((owned) => {
      if (owned.category === product.category) return false;
      const colorOk = areColorsHarmonious(owned.color, product.color);
      const occOk =
        !owned.occasions?.length ||
        !product.occasions?.length ||
        owned.occasions.some((o) => product.occasions.includes(o));
      return colorOk && occOk;
    });
    return matches.length;
  };

  const preferenceFiltered = useMemo(
    () => products.filter((p) => itemMatchesPreference(p, pref, showAll)),
    [products, pref, showAll]
  );

  const counts = useMemo(() => {
    const map = { All: preferenceFiltered.length };
    MAIN_SEGMENTS.slice(1).forEach((seg) => {
      map[seg] = preferenceFiltered.filter((p) => p.category === seg).length;
    });
    return map;
  }, [preferenceFiltered]);

  const filteredProducts = useMemo(() => {
    return preferenceFiltered.filter((p) => {
      if (activeBrand !== 'all' && p.brand !== activeBrand) return false;
      if (activeCategory !== 'All' && p.category !== activeCategory) return false;
      if (activeSubCategory !== 'All' && p.subCategory !== activeSubCategory) return false;
      return true;
    });
  }, [preferenceFiltered, activeBrand, activeCategory, activeSubCategory]);

  const getSize = (product) =>
    selectedSizes[product.id] ||
    (product.sizes?.includes(profile.sizes?.top)
      ? profile.sizes.top
      : product.sizes?.includes(profile.sizes?.bottom)
      ? profile.sizes.bottom
      : product.sizes?.includes(profile.sizes?.outerwear)
      ? profile.sizes.outerwear
      : product.sizes?.[0] || 'M');

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#8A8278]">
            Verified Brand Storefronts · {pref === 'all' ? 'All Styles' : `${pref}'s Edit`}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#231F1D] mt-1">
            Shop
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenBag}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] transition-colors cursor-pointer"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Shopping Bag ({bagCount})</span>
        </button>
      </section>

      {/* Verified Brand Storefronts Strip */}
      <section className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {BRAND_STOREFRONTS.map((brand) => {
          const active = activeBrand === brand.id;
          return (
            <button
              key={brand.id}
              type="button"
              onClick={() => setActiveBrand(brand.id)}
              className={`shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                active
                  ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                  : 'bg-white text-[#231F1D] border-[#EAE6DF] hover:border-[#CFC7BB]'
              }`}
            >
              <div>
                <div className="flex items-center gap-1 text-xs font-medium">
                  <span>{brand.name}</span>
                  {brand.verified && brand.id !== 'all' && (
                    <BadgeCheck
                      className={`w-3.5 h-3.5 ${active ? 'text-[#E8C58E]' : 'text-[#A98652]'}`}
                    />
                  )}
                </div>
                <p
                  className={`text-[10px] ${
                    active ? 'text-[#D4CEC5]' : 'text-[#8E867D]'
                  }`}
                >
                  {brand.origin}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Two-Tier Gender-Adaptive Category & Sub-Segment Filter Bar */}
      <CategoryFilterBar
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        activeSubCategory={activeSubCategory}
        onSelectSubCategory={setActiveSubCategory}
        wardrobePreference={pref}
        showAll={showAll}
        onToggleShowAll={() => setShowAll((v) => !v)}
        counts={counts}
      />

      {/* Marketplace Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#EAE6DF] py-14 px-6 text-center">
          <p className="font-editorial text-xl text-[#231F1D]">No pieces in this view</p>
          <p className="text-xs text-[#78716A] mt-1">
            Switch brand filters or tap “Show All” to explore every storefront silhouette.
          </p>
          {pref !== 'all' && !showAll && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-4 px-4 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer"
            >
              Show All Styles
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
          {filteredProducts.map((product) => {
            const matches = scanCompatibility(product);
            const activeSize = getSize(product);
            const highlighted = highlightedProductId === product.id;

            return (
              <article
                key={product.id}
                className={`bg-white rounded-[24px] border overflow-hidden flex flex-col transition-all shadow-[0_4px_18px_rgba(35,31,29,0.03)] ${
                  highlighted
                    ? 'border-[#231F1D] ring-2 ring-[#231F1D]/15'
                    : 'border-[#EAE6DF] hover:border-[#CFC7BB]'
                }`}
              >
                <div className="relative aspect-[4/5] bg-[#F5F1EA] overflow-hidden group">
                  <StoredImage
                    src={product.image}
                    variant="full"
                    bucket="public"
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  {/* Shop Scan Compatibility Badge */}
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#231F1D]/90 text-[#FBF9F5] text-[10.5px] font-medium backdrop-blur-xs">
                    <Sparkles className="w-3 h-3 text-[#E8C58E]" />
                    <span>Matches {matches} in closet</span>
                  </span>
                  <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-white/92 border border-[#EAE6DF] text-[10px] font-medium text-[#231F1D]">
                    {product.subCategory || product.category}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 text-[11px] font-medium text-[#78716A]">
                      <span>{product.brand}</span>
                      {product.verified && (
                        <BadgeCheck className="w-3.5 h-3.5 text-[#A98652]" />
                      )}
                    </div>
                    <span className="text-sm font-semibold text-[#231F1D]">
                      ₹{product.price.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <h3 className="font-editorial text-lg font-medium text-[#231F1D] leading-snug mt-1">
                    {product.name}
                  </h3>
                  <p className="text-xs text-[#78716A] mt-1 line-clamp-2 leading-relaxed">
                    {product.description}
                  </p>

                  {/* Size selector */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-3.5">
                    {(product.sizes || ['M']).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() =>
                          setSelectedSizes((prev) => ({ ...prev, [product.id]: sz }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium border transition-colors cursor-pointer ${
                          activeSize === sz
                            ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                            : 'bg-[#FAF7F2] text-[#655D55] border-[#EAE6DF] hover:border-[#CFC7BB]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-[#F2EEE7]">
                    <button
                      type="button"
                      onClick={() => onTryOnProduct(product)}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full border border-[#EAE6DF] text-xs font-medium text-[#231F1D] hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Try on Me</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddToBag(product, activeSize)}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Add to Bag</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
