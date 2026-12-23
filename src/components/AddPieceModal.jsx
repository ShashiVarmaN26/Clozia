import { useEffect, useState } from 'react';
import { X, Upload, Globe, Loader2, Check } from 'lucide-react';
import {
  COLOR_PALETTE,
  ITEM_STATUSES,
  MAIN_SEGMENTS,
  OCCASIONS,
  getSubSegmentsFor,
} from '../data/categories';
import { STUDIO_PRESETS } from '../data/seedData';
import { formatBytes, uploadPhoto } from '../services/storageService';
import StoredImage from './StoredImage';

export default function AddPieceModal({ isOpen, onClose, profile, onAddPiece }) {
  const pref = profile?.wardrobePreference || 'men';
  const [showAll, setShowAll] = useState(false);
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [form, setForm] = useState({
    name: '',
    brand: '',
    category: 'Tops',
    subCategory: 'Shirt',
    color: 'Ivory',
    size: profile?.sizes?.top || 'M',
    price: 4500,
    status: 'Clean',
    occasions: ['Everyday'],
    image: STUDIO_PRESETS[0].image,
  });

  const subOptions = getSubSegmentsFor(form.category, pref, showAll);

  useEffect(() => {
    if (!subOptions.some((s) => s.id === form.subCategory)) {
      setForm((prev) => ({ ...prev, subCategory: subOptions[0]?.id || '' }));
    }
  }, [form.category, pref, showAll, subOptions, form.subCategory]);

  if (!isOpen) return null;

  const handleToggleOccasion = (occ) => {
    setForm((prev) => ({
      ...prev,
      occasions: prev.occasions.includes(occ)
        ? prev.occasions.filter((o) => o !== occ)
        : [...prev.occasions, occ],
    }));
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    setUploadStatus(autoRemoveBg ? 'Creating transparent cutout...' : 'Compressing WebP...');
    try {
      const result = await uploadPhoto(file, {
        bucket: 'private',
        removeBg: autoRemoveBg,
        onProgress: (msg) => setUploadStatus(msg),
      });
      setForm((prev) => ({ ...prev, image: result.uri }));
      setUploadStatus(
        `${result.bgRemoved ? 'Cutout WebP' : 'Saved WebP'} · ${formatBytes(result.originalSize)} → ${formatBytes(result.fullSize)}`
      );
    } catch {
      setUploadError('Could not process image. Please try another file.');
      setUploadStatus('');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const subMeta = subOptions.find((s) => s.id === form.subCategory);
    onAddPiece({
      ...form,
      name: form.name.trim(),
      brand: form.brand.trim() || 'CLOZIA Atelier',
      price: Number(form.price) || 0,
      gender: subMeta?.gender || (pref === 'all' ? ['men', 'women'] : [pref]),
      occasions: form.occasions.length ? form.occasions : ['Everyday'],
    });
    setForm((prev) => ({
      ...prev,
      name: '',
      brand: '',
      image: STUDIO_PRESETS[0].image,
    }));
    setUploadStatus('');
    setUploadError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#231F1D]/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-[#FBF9F5] rounded-t-[28px] sm:rounded-[28px] border border-[#EAE6DF] shadow-2xl overflow-hidden flex flex-col animate-slide-up"
        role="dialog"
        aria-label="Add piece to closet"
      >
        <div className="px-5 py-4 bg-white border-b border-[#EAE6DF] flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-medium text-[#231F1D]">Add a Piece</h2>
            <p className="text-[11px] text-[#8A8278]">
              Pick a Main Segment, then a {pref === 'all' ? 'catalog' : `${pref}-matched`} Sub-Segment.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F1EA] flex items-center justify-center cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {/* Step 1: Main Segment */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8278]">
                1. Main Segment
              </span>
              {pref !== 'all' && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#6A635C] hover:text-[#231F1D] cursor-pointer"
                >
                  <Globe className="w-3 h-3" />
                  <span>{showAll ? 'Showing All' : 'Show All'}</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MAIN_SEGMENTS.slice(1).map((seg) => (
                <button
                  key={seg}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, category: seg }))}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    form.category === seg
                      ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                      : 'bg-white text-[#5C544C] border-[#EAE6DF]'
                  }`}
                >
                  {seg}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Gender-matched Sub-Segment */}
          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8278]">
              2. Sub-Segment ({form.category})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {subOptions.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, subCategory: sub.id }))}
                  className={`px-3 py-1 rounded-full text-[11.5px] font-medium border transition-colors cursor-pointer ${
                    form.subCategory === sub.id
                      ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                      : 'bg-white text-[#6A635C] border-[#EAE6DF] hover:border-[#CFC7BB]'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          </div>

          {/* Name & Brand */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-[#78716A]">
              Piece Name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={`e.g., Ivory ${form.subCategory || 'Shirt'}`}
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-white border border-[#EAE6DF] text-sm text-[#231F1D]"
              />
            </label>
            <label className="text-xs text-[#78716A]">
              Brand
              <input
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="e.g., Nicobar"
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-white border border-[#EAE6DF] text-sm text-[#231F1D]"
              />
            </label>
          </div>

          {/* Color, Size, Price, Status */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="text-xs text-[#78716A]">
              Color
              <select
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="mt-1 w-full px-2.5 py-2 rounded-xl bg-white border border-[#EAE6DF] text-xs text-[#231F1D]"
              >
                {COLOR_PALETTE.map((c) => (
                  <option key={c.name}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-[#78716A]">
              Size
              <input
                value={form.size}
                onChange={(e) => setForm({ ...form, size: e.target.value })}
                className="mt-1 w-full px-2.5 py-2 rounded-xl bg-white border border-[#EAE6DF] text-xs text-[#231F1D]"
              />
            </label>
            <label className="text-xs text-[#78716A]">
              Price (₹)
              <input
                type="number"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="mt-1 w-full px-2.5 py-2 rounded-xl bg-white border border-[#EAE6DF] text-xs text-[#231F1D]"
              />
            </label>
            <label className="text-xs text-[#78716A]">
              Status
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="mt-1 w-full px-2.5 py-2 rounded-xl bg-white border border-[#EAE6DF] text-xs text-[#231F1D]"
              >
                {ITEM_STATUSES.map((st) => (
                  <option key={st.id}>{st.id}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Occasions */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8278]">
              Occasions
            </span>
            <div className="flex flex-wrap gap-1.5">
              {OCCASIONS.map((occ) => (
                <button
                  key={occ}
                  type="button"
                  onClick={() => handleToggleOccasion(occ)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                    form.occasions.includes(occ)
                      ? 'bg-[#EFEAE1] text-[#231F1D] border-[#CFC6B9]'
                      : 'bg-white text-[#78716A] border-[#EAE6DF]'
                  }`}
                >
                  {occ}
                </button>
              ))}
            </div>
          </div>

          {/* Photo upload or studio preset */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8278]">
                Photo (Private · WebP)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoRemoveBg((v) => !v)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium border cursor-pointer transition-colors ${
                    autoRemoveBg
                      ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                      : 'bg-white text-[#6A635C] border-[#EAE6DF]'
                  }`}
                >
                  {autoRemoveBg ? 'Auto Cutout: On' : 'Auto Cutout: Off'}
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#EAE6DF] text-[11px] font-medium text-[#231F1D] cursor-pointer hover:border-[#CFC7BB]">
                  {uploading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Upload className="w-3 h-3" />
                  )}
                  <span>{uploading ? 'Processing...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    className="hidden"
                    onChange={handleUpload}
                  />
                </label>
              </div>
            </div>

            {(uploadStatus || uploadError) && (
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] border ${
                  uploadError
                    ? 'bg-[#FDF5F4] text-[#96423A] border-[#EBD2CE]'
                    : uploading
                    ? 'bg-[#F5F1EA] text-[#5C544C] border-[#EAE6DF]'
                    : 'bg-[#EEF3EC] text-[#455940] border-[#D5E0D1]'
                }`}
              >
                {uploading ? (
                  <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                ) : !uploadError ? (
                  <Check className="w-3 h-3 shrink-0" />
                ) : null}
                <span>{uploadError || uploadStatus}</span>
              </div>
            )}

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {form.image && form.image.startsWith('idb://') && (
                <div className="relative shrink-0 w-14 h-18 rounded-xl overflow-hidden border-2 border-[#231F1D]">
                  <StoredImage
                    src={form.image}
                    variant="thumb"
                    bucket="private"
                    alt="Uploaded piece preview"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-0.5 inset-x-0.5 text-center rounded bg-[#231F1D]/85 text-[#FBF9F5] text-[8px] font-medium">
                    WebP
                  </span>
                </div>
              )}
              {STUDIO_PRESETS.slice(0, 10).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, image: preset.image }));
                    setUploadStatus('');
                  }}
                  className={`shrink-0 w-14 h-18 rounded-xl overflow-hidden border-2 cursor-pointer ${
                    form.image === preset.image ? 'border-[#231F1D]' : 'border-transparent'
                  }`}
                >
                  <img src={preset.image} alt={preset.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={uploading}
            className="w-full py-3 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium tracking-wide hover:bg-[#3A332F] disabled:opacity-60 cursor-pointer"
          >
            {uploading ? 'Compressing photo...' : 'Save to My Closet'}
          </button>
        </form>
      </div>
    </div>
  );
}
