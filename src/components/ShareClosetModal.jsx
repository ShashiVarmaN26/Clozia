import { useState } from 'react';
import {
  X,
  Copy,
  Check,
  Globe,
  Eye,
  Users,
  Sparkles,
  HandHeart,
} from 'lucide-react';
import StoredImage from './StoredImage';

export default function ShareClosetModal({
  isOpen,
  onClose,
  profile,
  closet,
  shareSettings,
  borrowRequests = [],
  onUpdateShareSettings,
  onOpenPreview,
  onApproveBorrow,
  onDeclineBorrow,
}) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const slug = profile.name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join('-');
  const shareUrl = `https://clozia.app/c/${slug || 'closet'}`;

  const sharedPool = closet.filter((item) => {
    if (item.visibility === 'Private') return false;
    if (shareSettings.scope === 'clean' && item.status !== 'Clean') return false;
    return true;
  });

  const pendingRequests = borrowRequests.filter((r) => r.status === 'pending');

  const copyLink = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#231F1D]/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-[#FBF9F5] rounded-t-[28px] sm:rounded-[28px] border border-[#EAE6DF] shadow-2xl overflow-hidden flex flex-col animate-slide-up"
        role="dialog"
        aria-label="Share Closet"
      >
        <div className="px-5 py-4 bg-white border-b border-[#EAE6DF] flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
              Share Closet
            </h2>
            <p className="text-[11px] text-[#8A8278]">
              {sharedPool.length} of {closet.length} pieces visible to guests
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F1EA] flex items-center justify-center cursor-pointer"
            aria-label="Close Share Closet"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Generated Shareable Link */}
          <div className="space-y-1.5">
            <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8278]">
              Your Shareable Link
            </label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 px-4 py-2.5 rounded-full bg-white border border-[#EAE6DF] text-xs text-[#231F1D]"
              />
              <button
                type="button"
                onClick={copyLink}
                className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          </div>

          {/* Preview Mini Grid */}
          <div className="bg-white rounded-2xl border border-[#EAE6DF] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-editorial text-base font-medium text-[#231F1D]">
                {profile.name}’s Shared Capsule
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F5F1EA] text-[10px] font-medium text-[#231F1D]">
                <Globe className="w-3 h-3" />
                {shareSettings.scope === 'clean' ? 'Clean Only' : 'All Shared'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {sharedPool.slice(0, 4).map((item) => (
                <StoredImage
                  key={item.id}
                  src={item.image}
                  variant="thumb"
                  bucket="private"
                  alt={item.name}
                  className="aspect-[3/4] rounded-xl object-cover bg-[#F5F1EA] border border-[#EAE6DF]"
                />
              ))}
            </div>
          </div>

          {/* What Guests Can See */}
          <div className="space-y-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8278]">
              What Guests Can See
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateShareSettings({ scope: 'all' })}
                className={`px-3 py-2.5 rounded-2xl border text-xs font-medium transition-all cursor-pointer ${
                  shareSettings.scope === 'all'
                    ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                    : 'bg-white text-[#57504A] border-[#EAE6DF]'
                }`}
              >
                All Shared Items
              </button>
              <button
                type="button"
                onClick={() => onUpdateShareSettings({ scope: 'clean' })}
                className={`px-3 py-2.5 rounded-2xl border text-xs font-medium transition-all cursor-pointer ${
                  shareSettings.scope === 'clean'
                    ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                    : 'bg-white text-[#57504A] border-[#EAE6DF]'
                }`}
              >
                Only Clean Items
              </button>
            </div>
          </div>

          {/* Permission Toggle Switches */}
          <div className="bg-white rounded-2xl border border-[#EAE6DF] divide-y divide-[#F2EEE7]">
            {[
              {
                key: 'hidePersonalDetails',
                label: 'Hide Personal Sizes / Price',
                desc: 'Keep ₹ values & measurements private from guests',
                icon: Users,
              },
              {
                key: 'allowSuggestions',
                label: 'Allow Outfit Suggestions ("Style Me")',
                desc: 'Friends can select 2–4 pieces and send looks back',
                icon: Sparkles,
              },
              {
                key: 'allowBorrowRequests',
                label: 'Allow Borrow Requests',
                desc: 'Enable requests on items marked Open to Borrow',
                icon: HandHeart,
              },
            ].map(({ key, label, desc, icon: Icon }) => {
              const on = Boolean(shareSettings[key]);
              return (
                <div key={key} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-[#A98652] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#231F1D]">{label}</p>
                      <p className="text-[10.5px] text-[#8A8278]">{desc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateShareSettings({ [key]: !on })}
                    className={`relative shrink-0 w-11 h-6 rounded-full transition-colors cursor-pointer ${
                      on ? 'bg-[#231F1D]' : 'bg-[#DCD6CC]'
                    }`}
                    role="switch"
                    aria-checked={on}
                    aria-label={label}
                  >
                    <span
                      className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                        on ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Pending Borrow Requests Queue */}
          {pendingRequests.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#EAE6DF] p-3.5 space-y-2.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#A98652]">
                Pending Borrow Requests ({pendingRequests.length})
              </p>
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <StoredImage
                      src={req.itemImage}
                      variant="thumb"
                      bucket="private"
                      alt={req.itemName}
                      className="w-10 h-12 rounded-lg object-cover bg-[#F5F1EA]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#231F1D] truncate">
                        {req.borrowerName} wants {req.itemName}
                      </p>
                      {req.note && (
                        <p className="text-[10px] text-[#78716A] truncate">“{req.note}”</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onApproveBorrow(req.id)}
                      className="px-2.5 py-1 rounded-full bg-[#231F1D] text-[#FBF9F5] text-[10px] font-medium cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeclineBorrow(req.id)}
                      className="px-2 py-1 rounded-full bg-white border border-[#EAE6DF] text-[#78716A] text-[10px] font-medium cursor-pointer"
                    >
                      Skip
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Primary Action: Preview Public View */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPreview();
            }}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium tracking-wide hover:bg-[#3A332F] cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Preview Public View</span>
          </button>
        </div>
      </div>
    </div>
  );
}
