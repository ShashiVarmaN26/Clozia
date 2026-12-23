import { X, Tag } from 'lucide-react';

export default function CreatorClosetModal({ pinInfo, onClose, onTryOn }) {
  if (!pinInfo) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#231F1D]/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className="w-full max-w-sm bg-[#FBF9F5] rounded-[28px] border border-[#EAE6DF] shadow-2xl overflow-hidden animate-slide-up"
        role="dialog"
        aria-label="Creator Closet Piece"
      >
        <div className="px-5 py-4 bg-white border-b border-[#EAE6DF] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#A98652]" />
            <h3 className="font-editorial text-lg font-medium text-[#231F1D]">
              Creator’s Closet Piece
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F1EA] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex gap-3.5">
            <img
              src={pinInfo.image}
              alt={pinInfo.pin.label}
              className="w-24 h-32 rounded-2xl object-cover bg-[#F5F1EA] border border-[#EAE6DF]"
            />
            <div>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#A98652]">
                Owned by {pinInfo.pin.owner || pinInfo.post.author}
              </span>
              <h4 className="font-editorial text-xl font-medium text-[#231F1D] mt-0.5">
                {pinInfo.pin.label}
              </h4>
              <p className="text-xs text-[#78716A] mt-1">
                {pinInfo.pin.subCategory || 'Curated Piece'}
                {pinInfo.pin.price ? ` · ${pinInfo.pin.price}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onTryOn({
                id: `pin-try-${Date.now()}`,
                name: pinInfo.pin.label,
                image: pinInfo.image,
                category: 'Bottoms',
              });
              onClose();
            }}
            className="w-full py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer"
          >
            Try This On in Studio
          </button>
        </div>
      </div>
    </div>
  );
}
