import { Globe } from 'lucide-react';
import { MAIN_SEGMENTS, getSubSegmentsFor } from '../data/categories';

/**
 * Reusable Two-Tier Gender-Adaptive Category & Sub-Segment Filter Bar.
 * Shows Main Segment pills; smoothly reveals Sub-Segment pills beneath when a category is active.
 */
export default function CategoryFilterBar({
  activeCategory,
  onSelectCategory,
  activeSubCategory,
  onSelectSubCategory,
  wardrobePreference,
  showAll,
  onToggleShowAll,
  counts = {},
}) {
  const subSegments = getSubSegmentsFor(activeCategory, wardrobePreference, showAll);
  const canToggleAll = wardrobePreference !== 'all';

  const handleCategoryClick = (cat) => {
    onSelectCategory(cat);
    onSelectSubCategory('All');
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 flex-1">
          {MAIN_SEGMENTS.map((seg) => {
            const active = activeCategory === seg;
            const count = counts[seg];
            return (
              <button
                key={seg}
                type="button"
                onClick={() => handleCategoryClick(seg)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer border ${
                  active
                    ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D] shadow-xs'
                    : 'bg-white text-[#57504A] border-[#EAE6DF] hover:border-[#D4CCC1] hover:text-[#231F1D]'
                }`}
              >
                <span>{seg}</span>
                {typeof count === 'number' && (
                  <span
                    className={`text-[10px] ${
                      active ? 'text-[#DCD6CC]' : 'text-[#9E968D]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {canToggleAll && (
          <button
            type="button"
            onClick={onToggleShowAll}
            title="Browse silhouettes outside your default wardrobe preference"
            className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              showAll
                ? 'bg-[#F3EFE8] text-[#231F1D] border-[#C7BEB1]'
                : 'bg-transparent text-[#8B8379] border-[#EAE6DF] hover:text-[#231F1D] hover:bg-white'
            }`}
          >
            <Globe className="w-3 h-3" />
            <span>{showAll ? 'All Styles' : 'Show All'}</span>
          </button>
        )}
      </div>

      {/* Sub-segment row smoothly revealed when a main segment is active */}
      {activeCategory !== 'All' && subSegments.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5 animate-fade-up">
          <button
            type="button"
            onClick={() => onSelectSubCategory('All')}
            className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              activeSubCategory === 'All'
                ? 'bg-[#EFEAE1] text-[#231F1D] border-[#CFC6B9]'
                : 'bg-white/70 text-[#78716A] border-[#EAE6DF] hover:text-[#231F1D]'
            }`}
          >
            All {activeCategory}
          </button>
          {subSegments.map((sub) => {
            const active = activeSubCategory === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelectSubCategory(sub.id)}
                className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                    : 'bg-white text-[#6A635C] border-[#EAE6DF] hover:border-[#CFC6B9] hover:text-[#231F1D]'
                }`}
              >
                {sub.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
