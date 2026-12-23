import { useMemo, useState } from 'react';
import {
  X,
  Check,
  Sparkles,
  HandHeart,
  Eye,
  Send,
} from 'lucide-react';
import { MAIN_SEGMENTS } from '../data/categories';
import StoredImage from './StoredImage';

export default function SharedClosetPreviewModal({
  isOpen,
  onClose,
  profile,
  closet,
  shareSettings,
  onSendOutfitSuggestion,
  onRequestBorrow,
}) {
  const [category, setCategory] = useState('All');
  const [selectedIds, setSelectedIds] = useState([]);
  const [friendName, setFriendName] = useState('Maya');
  const [outfitNote, setOutfitNote] = useState('');
  const [borrowModalItem, setBorrowModalItem] = useState(null);
  const [borrowerName, setBorrowerName] = useState('Maya');
  const [borrowNote, setBorrowNote] = useState('For a weekend dinner!');
  const [requestedIds, setRequestedIds] = useState([]);

  const visibleItems = useMemo(() => {
    return closet.filter((item) => {
      if (item.visibility === 'Private') return false;
      if (shareSettings.scope === 'clean' && item.status !== 'Clean') return false;
      if (category !== 'All' && item.category !== category) return false;
      return true;
    });
  }, [closet, shareSettings.scope, category]);

  if (!isOpen) return null;

  const toggleSelect = (id) => {
    if (!shareSettings.allowSuggestions) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 4 ? prev : [...prev, id]
    );
  };

  const handleSendSuggestion = () => {
    if (selectedIds.length < 2) return;
    onSendOutfitSuggestion({
      title: `${friendName.trim() || 'Friend'}’s Edit`,
      subtitle: outfitNote.trim() || 'Suggested from your shared closet.',
      occasion: 'Everyday',
      itemIds: selectedIds,
      creator: 'Suggested by a friend',
    });
    setSelectedIds([]);
    setOutfitNote('');
  };

  const submitBorrowRequest = (e) => {
    e.preventDefault();
    if (!borrowModalItem) return;
    onRequestBorrow({
      item: borrowModalItem,
      borrowerName,
      note: borrowNote,
    });
    setRequestedIds((prev) => [...prev, borrowModalItem.id]);
    setBorrowModalItem(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#231F1D]/45 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6">
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-[#FBF9F5] rounded-[28px] border border-[#EAE6DF] shadow-2xl overflow-hidden flex flex-col animate-slide-up"
        role="dialog"
        aria-label="Shared Closet Public Preview"
      >
        {/* Simulated Friend View Banner */}
        <div className="px-5 py-3 bg-[#231F1D] text-[#FBF9F5] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="w-4 h-4 text-[#E8C58E] shrink-0" />
            <span className="truncate">
              <strong>Public View Preview</strong> — What friends see at{' '}
              <span className="opacity-80">
                clozia.app/c/{profile.name.toLowerCase().split(/\s+/).slice(0, 2).join('-')}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center cursor-pointer shrink-0 hover:bg-white/25"
            aria-label="Exit Preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Guest Header & Filters */}
        <div className="px-5 py-4 bg-white border-b border-[#EAE6DF] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[#231F1D]">
                {profile.name}’s Wardrobe
              </h2>
              <p className="text-xs text-[#78716A]">
                {visibleItems.length} shared pieces
                {shareSettings.scope === 'clean' ? ' · Clean & ready to wear' : ''}
                {shareSettings.hidePersonalDetails ? ' · Sizes & prices hidden' : ''}
              </p>
            </div>
            {shareSettings.allowSuggestions && (
              <span className="inline-flex items-center gap-1.5 self-start px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-[11px] font-medium text-[#231F1D]">
                <Sparkles className="w-3.5 h-3.5 text-[#A98652]" />
                <span>Select 2–4 items to style {profile.name.split(' ')[0]}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {MAIN_SEGMENTS.map((seg) => (
              <button
                key={seg}
                type="button"
                onClick={() => setCategory(seg)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                  category === seg
                    ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                    : 'bg-white text-[#57504A] border-[#EAE6DF]'
                }`}
              >
                {seg}
              </button>
            ))}
          </div>
        </div>

        {/* Shared Garments Grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
          {visibleItems.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            const isBorrowable =
              shareSettings.allowBorrowRequests &&
              item.openToBorrow &&
              item.status !== 'Lent Out';
            const alreadyRequested = requestedIds.includes(item.id);

            return (
              <article
                key={item.id}
                onClick={() => toggleSelect(item.id)}
                className={`bg-white rounded-[20px] border overflow-hidden flex flex-col transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#231F1D] ring-2 ring-[#231F1D]/20'
                    : 'border-[#EAE6DF] hover:border-[#CFC7BB]'
                }`}
              >
                <div className="relative aspect-[3/4] bg-[#F5F1EA] overflow-hidden">
                  <StoredImage
                    src={item.image}
                    variant="thumb"
                    bucket="private"
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                  {isSelected && (
                    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#231F1D] text-[#FBF9F5] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-white/90 text-[9.5px] font-medium text-[#231F1D] border border-[#EAE6DF]">
                    {item.subCategory || item.category}
                  </span>
                </div>

                <div className="p-3 flex-1 flex flex-col">
                  <h3 className="text-xs font-medium text-[#231F1D] line-clamp-1">
                    {item.name}
                  </h3>
                  <p className="text-[10.5px] text-[#78716A] mt-0.5 truncate">
                    {item.brand}
                    {!shareSettings.hidePersonalDetails &&
                      ` · ${item.size} · ₹${item.price.toLocaleString('en-IN')}`}
                  </p>

                  {isBorrowable && (
                    <button
                      type="button"
                      disabled={alreadyRequested}
                      onClick={(e) => {
                        e.stopPropagation();
                        setBorrowModalItem(item);
                      }}
                      className={`mt-2.5 w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-full text-[10.5px] font-medium border transition-colors cursor-pointer ${
                        alreadyRequested
                          ? 'bg-[#EEF3EC] text-[#455940] border-[#D5E0D1]'
                          : 'bg-[#FAF7F2] text-[#231F1D] border-[#EAE6DF] hover:bg-[#231F1D] hover:text-[#FBF9F5]'
                      }`}
                    >
                      <HandHeart className="w-3 h-3" />
                      <span>{alreadyRequested ? 'Requested' : 'Request to Borrow'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Outfit Suggestion ("Style Me") Footer Bar */}
        {shareSettings.allowSuggestions && selectedIds.length >= 2 && (
          <div className="p-4 bg-white border-t border-[#EAE6DF] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 animate-slide-up">
            <input
              value={friendName}
              onChange={(e) => setFriendName(e.target.value)}
              placeholder="Your name"
              className="sm:w-28 px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-xs"
            />
            <input
              value={outfitNote}
              onChange={(e) => setOutfitNote(e.target.value)}
              placeholder="Add a styling note for this outfit..."
              className="flex-1 px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-xs"
            />
            <button
              type="button"
              onClick={handleSendSuggestion}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Outfit ({selectedIds.length})</span>
            </button>
          </div>
        )}

        {/* Quick Borrow Request Inline Sub-Modal */}
        {borrowModalItem && (
          <div className="fixed inset-0 z-[60] bg-[#231F1D]/40 flex items-center justify-center p-4">
            <form
              onSubmit={submitBorrowRequest}
              className="w-full max-w-sm bg-white rounded-3xl border border-[#EAE6DF] p-5 space-y-3 shadow-2xl animate-fade-up"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-editorial text-lg font-medium text-[#231F1D]">
                    Request to Borrow
                  </h4>
                  <p className="text-xs text-[#78716A]">{borrowModalItem.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setBorrowModalItem(null)}
                  className="p-1 text-[#8A8278] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                required
                value={borrowerName}
                onChange={(e) => setBorrowerName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-xs"
              />
              <input
                value={borrowNote}
                onChange={(e) => setBorrowNote(e.target.value)}
                placeholder="When do you need it?"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-xs"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer"
              >
                Send Borrow Request
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
