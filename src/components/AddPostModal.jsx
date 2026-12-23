import { useMemo, useState } from 'react';
import { X, Upload, Tag, Globe, Loader2, Check } from 'lucide-react';
import { itemMatchesPreference } from '../data/categories';
import { STUDIO_PRESETS } from '../data/seedData';
import { formatBytes, uploadPhoto } from '../services/storageService';
import StoredImage from './StoredImage';

const TYPES = ['OOTD', 'Designs', 'Style Ideas', 'Guidance'];

export default function AddPostModal({
  isOpen,
  onClose,
  closet,
  products,
  profile,
  onPublish,
}) {
  const pref = profile?.wardrobePreference || 'men';
  const [showAll, setShowAll] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [type, setType] = useState('OOTD');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [image, setImage] = useState(STUDIO_PRESETS[0].image);
  const [selectedPinIds, setSelectedPinIds] = useState([]);

  const taggablePool = useMemo(() => {
    const combined = [
      ...closet.map((c) => ({ ...c, _src: 'closet' })),
      ...products.slice(0, 12).map((p) => ({ ...p, _src: 'shop' })),
    ];
    return combined.filter((item) => itemMatchesPreference(item, pref, showAll));
  }, [closet, products, pref, showAll]);

  if (!isOpen) return null;

  const togglePin = (id) => {
    setSelectedPinIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? prev : [...prev, id]
    );
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadStatus('Compressing WebP...');
    try {
      const result = await uploadPhoto(file, {
        bucket: 'public',
        onProgress: (msg) => setUploadStatus(msg),
      });
      setImage(result.uri);
      setUploadStatus(
        `Saved WebP · ${formatBytes(result.originalSize)} → ${formatBytes(result.fullSize)}`
      );
    } catch {
      setUploadStatus('Upload failed. Please try another image.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const taggedItems = selectedPinIds
      .map((id) => taggablePool.find((t) => t.id === id))
      .filter(Boolean);

    const pins = taggedItems.map((item, idx) => ({
      id: `pin-${Date.now()}-${idx}`,
      x: [24, 52, 78][idx] || 50,
      y: [46, 62, 54][idx] || 50,
      label: item.name,
      targetType: item._src === 'shop' ? 'shop' : 'closet',
      targetId: item.id,
      owner: profile.name,
      price: item.price ? `₹${Number(item.price).toLocaleString('en-IN')}` : undefined,
      subCategory: item.subCategory,
      gender: item.gender,
    }));

    onPublish({
      type,
      title: title.trim(),
      caption: caption.trim() || 'Shared from my CLOZIA wardrobe.',
      image,
      stripImages:
        taggedItems.length >= 2
          ? taggedItems.map((t) => t.image)
          : [image],
      pins,
    });
    setTitle('');
    setCaption('');
    setSelectedPinIds([]);
    setImage(STUDIO_PRESETS[0].image);
    setUploadStatus('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#231F1D]/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-[#FBF9F5] rounded-t-[28px] sm:rounded-[28px] border border-[#EAE6DF] shadow-2xl overflow-hidden flex flex-col animate-slide-up"
        role="dialog"
        aria-label="Create Community Post"
      >
        <div className="px-5 py-4 bg-white border-b border-[#EAE6DF] flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-medium text-[#231F1D]">New Post</h2>
            <p className="text-[11px] text-[#8A8278]">Share an OOTD, design, style idea, or guide.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F1EA] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                  type === t
                    ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                    : 'bg-white text-[#655D55] border-[#EAE6DF]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Editorial headline..."
            className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#EAE6DF] text-sm text-[#231F1D]"
          />

          <textarea
            rows={3}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Share your styling notes, fabric story, or silhouette rationale..."
            className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#EAE6DF] text-sm text-[#231F1D] resize-none"
          />

          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8278]">
              Cover Image (Public Bucket · WebP)
            </span>
            <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#EAE6DF] text-[11px] font-medium cursor-pointer hover:border-[#CFC7BB]">
              {uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
              <span>{uploading ? 'Compressing...' : 'Upload'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                className="hidden"
                onChange={handleUpload}
              />
            </label>
          </div>
          {uploadStatus && (
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] border ${
                uploading
                  ? 'bg-[#F5F1EA] text-[#5C544C] border-[#EAE6DF]'
                  : 'bg-[#EEF3EC] text-[#455940] border-[#D5E0D1]'
              }`}
            >
              {uploading ? (
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
              ) : (
                <Check className="w-3 h-3 shrink-0" />
              )}
              <span>{uploadStatus}</span>
            </div>
          )}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {image && image.startsWith('idb://') && (
              <div className="relative shrink-0 w-14 h-18 rounded-xl overflow-hidden border-2 border-[#231F1D]">
                <StoredImage
                  src={image}
                  variant="thumb"
                  bucket="public"
                  alt="Uploaded post cover"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-0.5 inset-x-0.5 text-center rounded bg-[#231F1D]/85 text-[#FBF9F5] text-[8px] font-medium">
                  WebP
                </span>
              </div>
            )}
            {STUDIO_PRESETS.slice(0, 8).map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setImage(p.image);
                  setUploadStatus('');
                }}
                className={`shrink-0 w-14 h-18 rounded-xl overflow-hidden border-2 cursor-pointer ${
                  image === p.image ? 'border-[#231F1D]' : 'border-transparent'
                }`}
              >
                <img src={p.image} alt={p.label} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>

          {/* Taggable Garment Pins (gender-adaptive) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#8A8278]">
                <Tag className="w-3 h-3" />
                Tag Garment Pins (up to 3)
              </span>
              {pref !== 'all' && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#6A635C] cursor-pointer"
                >
                  <Globe className="w-3 h-3" />
                  <span>{showAll ? 'All Styles' : 'Show All'}</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {taggablePool.slice(0, 14).map((item) => {
                const picked = selectedPinIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => togglePin(item.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                      picked
                        ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                        : 'bg-white text-[#5C544C] border-[#EAE6DF]'
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] cursor-pointer"
          >
            Publish to Community
          </button>
        </form>
      </div>
    </div>
  );
}
