import { Share2, ShoppingBag, LogOut } from 'lucide-react';

export default function Header({ bagCount, onOpenBag, onOpenShare, wardrobePreference, onSignOut, accountLabel }) {
  const prefBadge =
    wardrobePreference === 'men'
      ? 'Men'
      : wardrobePreference === 'women'
      ? 'Women'
      : 'All';

  return (
    <header className="sticky top-0 z-30 glass-cream border-b border-[#EAE6DF]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-baseline select-none">
            <span className="font-editorial text-[22px] sm:text-[25px] tracking-[0.16em] font-semibold text-[#231F1D]">
              CLOZIA
            </span>
            <span
              className="inline-block w-1.5 h-1.5 rounded-full bg-[#C83E37] ml-1 mb-0.5"
              aria-hidden="true"
            />
          </div>
          <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide uppercase bg-[#F3EFE8] text-[#78716A] border border-[#EAE6DF]">
            {prefBadge} Edit
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onSignOut && <button type="button" onClick={onSignOut} title="Sign out" aria-label="Sign out" className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-full text-[11px] text-[#6F675E] hover:bg-[#F3EFE8] cursor-pointer"><LogOut className="w-3.5 h-3.5"/><span className="hidden sm:inline">{accountLabel || 'Sign out'}</span></button>}
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[#231F1D] bg-white border border-[#EAE6DF] hover:border-[#DCD6CC] hover:bg-[#F8F5EF] transition-colors cursor-pointer"
            aria-label="Share Closet"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share Closet</span>
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-white border border-[#EAE6DF] text-[#231F1D] hover:border-[#DCD6CC] hover:bg-[#F8F5EF] transition-colors cursor-pointer"
            aria-label="Open Shopping Bag"
          >
            <ShoppingBag className="w-4 h-4" />
            {bagCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#231F1D] text-[#FBF9F5] text-[10px] font-semibold flex items-center justify-center">
                {bagCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
