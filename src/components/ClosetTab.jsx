import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Camera,
  Sparkles,
  Share2,
  Trash2,
  Tag,
  Check,
} from 'lucide-react';
import {
  ITEM_STATUSES,
  MAIN_SEGMENTS,
  itemMatchesPreference,
} from '../data/categories';
import { QUICK_10_LIBRARY } from '../data/seedData';
import CategoryFilterBar from './CategoryFilterBar';
import StoredImage from './StoredImage';

export default function ClosetTab({
  closet,
  profile,
  onOpenAddPiece,
  onOpenTryOn,
  onOpenShare,
  onAddQuickPiece,
  onUpdateStatus,
  onUpdateVisibility,
  onToggleOpenToBorrow,
  onDeleteItem,
  onToggleResale,
}) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeSubCategory, setActiveSubCategory] = useState('All');
  const [showAll, setShowAll] = useState(false);
  const [showQuick10, setShowQuick10] = useState(false);
  const [expandedItemId, setExpandedItemId] = useState(null);

  const pref = profile?.wardrobePreference || 'men';

  const preferenceFiltered = useMemo(
    () => closet.filter((item) => itemMatchesPreference(item, pref, showAll)),
    [closet, pref, showAll]
  );

  const counts = useMemo(() => {
    const map = { All: preferenceFiltered.length };
    MAIN_SEGMENTS.slice(1).forEach((seg) => {
      map[seg] = preferenceFiltered.filter((i) => i.category === seg).length;
    });
    return map;
  }, [preferenceFiltered]);

  const filteredItems = useMemo(() => {
    return preferenceFiltered.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (activeSubCategory !== 'All' && item.subCategory !== activeSubCategory) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.color.toLowerCase().includes(q) ||
          (item.subCategory || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [preferenceFiltered, activeCategory, activeSubCategory, search]);

  const quick10Filtered = useMemo(
    () => QUICK_10_LIBRARY.filter((q) => itemMatchesPreference(q, pref, showAll)),
    [pref, showAll]
  );

  const statusTone = (status) =>
    ITEM_STATUSES.find((s) => s.id === status)?.tone ||
    'bg-[#F3EFE8] text-[#231F1D] border-[#EAE6DF]';

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header & Prominent Try On Photo CTA */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#8A8278]">
            Digital Wardrobe · {pref === 'all' ? 'Unisex / All' : `${pref}'s Edit`}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#231F1D] mt-1">
            My Closet
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenTryOn()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium tracking-wide shadow-sm hover:bg-[#3A332F] transition-all cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Try On Photo</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddPiece}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#EAE6DF] text-[#231F1D] text-xs font-medium hover:border-[#CFC7BB] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add piece</span>
          </button>
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white border border-[#EAE6DF] text-[#231F1D] text-xs font-medium hover:border-[#CFC7BB] transition-colors cursor-pointer"
            title="Share Closet"
            aria-label="Share Closet"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share Closet</span>
          </button>
        </div>
      </section>

      {/* Search & Quick-10 Bar */}
      <section className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9A9288] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pieces, sub-segments, brands, colors..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-[#EAE6DF] text-sm text-[#231F1D] placeholder:text-[#A49C93] focus:outline-none focus:border-[#231F1D] transition-colors"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowQuick10((v) => !v)}
          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
            showQuick10
              ? 'bg-[#EFEAE1] text-[#231F1D] border-[#C7BEB1]'
              : 'bg-white text-[#5C544C] border-[#EAE6DF] hover:border-[#CFC7BB]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#A98652]" />
          <span>Quick-10 Library</span>
        </button>
      </section>

      {/* Quick-10 Onboarding Drawer */}
      {showQuick10 && (
        <section className="bg-white rounded-3xl border border-[#EAE6DF] p-5 space-y-4 animate-fade-up">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
                Quick-10 Essentials Library
              </h2>
              <p className="text-xs text-[#78716A] mt-0.5">
                Tap any foundational staple matched to your {pref === 'all' ? 'Unisex / All' : pref} preference to add it in one click.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowQuick10(false)}
              className="text-xs text-[#78716A] hover:text-[#231F1D] cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {quick10Filtered.map((q) => {
              const alreadyOwned = closet.some(
                (c) => c.name.toLowerCase() === q.name.toLowerCase()
              );
              return (
                <div
                  key={q.name}
                  className="shrink-0 w-36 bg-[#FAF7F2] rounded-2xl border border-[#EAE6DF] p-2 flex flex-col"
                >
                  <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#F5F1EA]">
                    <img src={q.image} alt={q.name} className="w-full h-full object-cover" />
                  </div>
                  <p className="text-[11px] font-medium text-[#231F1D] truncate mt-2">{q.name}</p>
                  <p className="text-[10px] text-[#8A8278] truncate">{q.subCategory}</p>
                  <button
                    type="button"
                    disabled={alreadyOwned}
                    onClick={() => onAddQuickPiece(q)}
                    className={`mt-2 w-full py-1.5 rounded-full text-[10.5px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      alreadyOwned
                        ? 'bg-[#EEF3EC] text-[#455940] cursor-default'
                        : 'bg-[#231F1D] text-[#FBF9F5] hover:bg-[#3A332F]'
                    }`}
                  >
                    {alreadyOwned ? (
                      <>
                        <Check className="w-3 h-3" /> In Closet
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" /> Add
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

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

      {/* Closet Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#EAE6DF] py-14 px-6 text-center">
          <p className="font-editorial text-xl text-[#231F1D]">No pieces match this filter</p>
          <p className="text-xs text-[#78716A] mt-1.5 max-w-xs mx-auto">
            Add a piece to this sub-segment, open the Quick-10 library, or tap “Show All” to view silhouettes outside your default edit.
          </p>
          <div className="flex items-center justify-center gap-2 mt-4">
            <button
              type="button"
              onClick={onOpenAddPiece}
              className="px-4 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer"
            >
              + Add piece
            </button>
            {pref !== 'all' && !showAll && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="px-4 py-2 rounded-full border border-[#EAE6DF] text-[#231F1D] text-xs font-medium cursor-pointer"
              >
                Show All Styles
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 pb-4">
          {filteredItems.map((item) => {
            const isExpanded = expandedItemId === item.id;
            const cpw = item.wears > 0 ? Math.round(item.price / item.wears) : item.price;
            return (
              <article
                key={item.id}
                className="bg-white rounded-[22px] border border-[#EAE6DF] overflow-hidden flex flex-col hover:border-[#CFC7BB] transition-all shadow-[0_3px_14px_rgba(35,31,29,0.025)]"
              >
                <div className="relative aspect-[3/4] bg-[#F5F1EA] overflow-hidden group">
                  <StoredImage
                    src={item.image}
                    variant="thumb"
                    bucket="private"
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <span
                    className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium border backdrop-blur-xs ${statusTone(
                      item.status
                    )}`}
                  >
                    {item.status}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const next =
                        item.visibility === 'Private'
                          ? 'Friends'
                          : item.visibility === 'Friends'
                          ? 'Public'
                          : 'Private';
                      onUpdateVisibility?.(item.id, next);
                    }}
                    title="Tap to cycle visibility (Private / Friends / Public)"
                    className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[9.5px] font-medium border backdrop-blur-xs cursor-pointer ${
                      item.visibility === 'Public'
                        ? 'bg-[#231F1D]/88 text-[#FBF9F5] border-[#231F1D]'
                        : item.visibility === 'Friends'
                        ? 'bg-[#EFEAE1]/95 text-[#231F1D] border-[#CFC6B9]'
                        : 'bg-white/90 text-[#78716A] border-[#EAE6DF]'
                    }`}
                  >
                    {item.visibility || 'Public'}
                  </button>
                  {item.openToBorrow && item.status !== 'Lent Out' && (
                    <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full text-[9px] font-medium bg-[#EEF3EC]/95 text-[#455940] border border-[#D5E0D1]">
                      Borrowable
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenTryOn(item)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/95 text-[#231F1D] border border-[#EAE6DF] text-[10px] font-medium transition-opacity cursor-pointer"
                  >
                    Try On
                  </button>
                </div>

                <div className="p-3.5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] uppercase tracking-wider font-medium text-[#9A9288]">
                      {item.subCategory || item.category}
                    </span>
                    <span className="text-[10px] text-[#8A8278]">{item.wears} wears</span>
                  </div>
                  <h3 className="text-[13px] font-medium text-[#231F1D] leading-snug mt-0.5 line-clamp-1">
                    {item.name}
                  </h3>
                  <p className="text-[11px] text-[#78716A] mt-0.5 truncate">
                    {item.status === 'Lent Out' && item.borrower
                      ? `Lent to ${item.borrower}`
                      : `${item.brand} · ₹${cpw.toLocaleString('en-IN')}/wear`}
                  </p>

                  {/* Expandable Status, Visibility & Borrow Controls */}
                  <button
                    type="button"
                    onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                    className="mt-2.5 pt-2.5 border-t border-[#F2EEE7] text-[11px] font-medium text-[#231F1D] flex items-center justify-between cursor-pointer hover:text-[#A98652] transition-colors"
                  >
                    <span>{isExpanded ? 'Hide options' : 'Status & sharing'}</span>
                    <span className="text-[10px] text-[#9A9288]">{isExpanded ? '−' : '+'}</span>
                  </button>

                  {isExpanded && (
                    <div className="mt-2.5 space-y-2.5 animate-fade-up">
                      <div className="flex flex-wrap gap-1">
                        {ITEM_STATUSES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => onUpdateStatus(item.id, st.id)}
                            className={`px-2 py-0.5 rounded-full text-[9.5px] font-medium border transition-colors cursor-pointer ${
                              item.status === st.id
                                ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                                : 'bg-[#FAF7F2] text-[#6A635C] border-[#EAE6DF] hover:border-[#CFC7BB]'
                            }`}
                          >
                            {st.id}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1">
                        <span className="text-[9.5px] uppercase tracking-wider font-semibold text-[#9A9288]">
                          Visibility
                        </span>
                        <div className="grid grid-cols-3 gap-1">
                          {['Private', 'Friends', 'Public'].map((vis) => (
                            <button
                              key={vis}
                              type="button"
                              onClick={() => onUpdateVisibility?.(item.id, vis)}
                              className={`py-1 rounded-full text-[9.5px] font-medium border cursor-pointer ${
                                (item.visibility || 'Public') === vis
                                  ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                                  : 'bg-[#FAF7F2] text-[#6A635C] border-[#EAE6DF]'
                              }`}
                            >
                              {vis}
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="flex items-center justify-between text-[10.5px] text-[#4A433D] cursor-pointer">
                        <span>Open to Borrow</span>
                        <button
                          type="button"
                          onClick={() => onToggleOpenToBorrow?.(item.id)}
                          className={`relative w-8 h-4.5 rounded-full transition-colors cursor-pointer ${
                            item.openToBorrow ? 'bg-[#455940]' : 'bg-[#DCD6CC]'
                          }`}
                          role="switch"
                          aria-checked={Boolean(item.openToBorrow)}
                        >
                          <span
                            className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-all ${
                              item.openToBorrow ? 'left-4' : 'left-0.5'
                            }`}
                          />
                        </button>
                      </label>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => onToggleResale(item.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-medium text-[#6A635C] hover:text-[#231F1D] cursor-pointer"
                        >
                          <Tag className="w-3 h-3" />
                          <span>{item.resaleListed ? 'Listed' : 'List Swap'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-medium text-[#A1544D] hover:text-[#C83E37] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
