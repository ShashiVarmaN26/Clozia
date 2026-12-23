import { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Edit3,
  Check,
  Bookmark,
  Luggage,
  BarChart3,
  Store,
  Plus,
  Trash2,
  Share2,
  Tag,
  Sparkles,
  Upload,
  HardDrive,
  Loader2,
  RefreshCw,
  Brain,
  RotateCcw,
  Zap,
  ShieldCheck,
  ShoppingBag,
  Download,
} from 'lucide-react';
import {
  MAIN_SEGMENTS,
  WARDROBE_PREFERENCES,
  getSubSegmentsFor,
} from '../data/categories';
import { STUDIO_PRESETS } from '../data/seedData';
import { getMemoryInsights } from '../services/cloziaAI';
import { CHECKLIST_GROUPS } from '../services/tripPlanner';
import {
  formatBytes,
  getStorageStats,
  subscribeStorageChanges,
  uploadPhoto,
} from '../services/storageService';
import StoredImage from './StoredImage';

export default function YouTab({
  profile,
  closet,
  posts,
  trips,
  aiMemory,
  onResetAiMemory,
  onExportBackup,
  onUpdateProfile,
  onToggleTripItem,
  onToggleTripLastMinute,
  onToggleTripReturnCheck,
  onAddMissingEssential,
  onAddTripItem,
  onOpenTripWizard,
  onShopSimilar,
  onDeleteTrip,
  onToggleResale,
  onAddProductToShop,
  onOpenShare,
  initialSection = 'overview',
}) {
  const [section, setSection] = useState(initialSection);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({
    name: profile.name,
    city: profile.city,
    tasteLevel: profile.tasteLevel,
    top: profile.sizes.top,
    bottom: profile.sizes.bottom,
    outerwear: profile.sizes.outerwear,
    bio: profile.bio,
  });

  // Packing state
  const [newItemTexts, setNewItemTexts] = useState({});
  const [newItemGroups, setNewItemGroups] = useState({});
  const [packingFilter, setPackingFilter] = useState('all'); // 'all' | 'packed' | 'missing'
  const [returnModeTrips, setReturnModeTrips] = useState({});

  // Brand / Creator Mode upload form
  const [prodUploading, setProdUploading] = useState(false);
  const [prodUploadStatus, setProdUploadStatus] = useState('');
  const [prodForm, setProdForm] = useState({
    name: '',
    brand: profile.name,
    category: 'Tops',
    subCategory: getSubSegmentsFor('Tops', profile.wardrobePreference, false)[0]?.id || 'Shirt',
    color: 'Ivory',
    price: 4990,
    sizes: 'S, M, L, XL',
    description: '',
    gender: profile.wardrobePreference === 'women' ? 'women' : profile.wardrobePreference === 'men' ? 'men' : 'both',
    image: STUDIO_PRESETS[0].image,
  });

  // Live IndexedDB Media Storage usage readout
  const [storageStats, setStorageStats] = useState({
    totalPhotos: 0,
    totalBytes: 0,
    privateCount: 0,
    publicCount: 0,
    formattedTotal: '0 B',
    formattedPrivate: '0 B',
    formattedPublic: '0 B',
  });

  const refreshStorageStats = () => {
    getStorageStats().then(setStorageStats);
  };

  useEffect(() => {
    refreshStorageStats();
    return subscribeStorageChanges(refreshStorageStats);
  }, []);

  const savedPosts = useMemo(() => posts.filter((p) => p.saved), [posts]);

  const analytics = useMemo(() => {
    const totalValue = closet.reduce((acc, i) => acc + (Number(i.price) || 0), 0);
    const totalWears = closet.reduce((acc, i) => acc + (Number(i.wears) || 0), 0);
    const avgCpw = totalWears > 0 ? Math.round(totalValue / totalWears) : 0;
    const unworn = closet.filter((i) => i.wears === 0);
    const bestValue = [...closet]
      .filter((i) => i.wears > 0)
      .sort((a, b) => a.price / a.wears - b.price / b.wears)
      .slice(0, 4);
    return { totalValue, totalWears, avgCpw, unworn, bestValue };
  }, [closet]);

  const saveProfileEdits = () => {
    onUpdateProfile({
      name: draft.name.trim() || profile.name,
      city: draft.city.trim() || profile.city,
      tasteLevel: draft.tasteLevel,
      bio: draft.bio,
      sizes: {
        top: draft.top,
        bottom: draft.bottom,
        outerwear: draft.outerwear,
      },
    });
    setEditing(false);
  };

  const handlePublishProduct = (e) => {
    e.preventDefault();
    if (!prodForm.name.trim()) return;
    const genderArr =
      prodForm.gender === 'both' ? ['men', 'women'] : [prodForm.gender];
    onAddProductToShop({
      name: prodForm.name.trim(),
      brand: prodForm.brand.trim() || profile.name,
      category: prodForm.category,
      subCategory: prodForm.subCategory,
      color: prodForm.color,
      price: Number(prodForm.price) || 4990,
      sizes: prodForm.sizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      occasions: ['Everyday', 'Work'],
      gender: genderArr,
      image: prodForm.image,
      description:
        prodForm.description.trim() ||
        'Limited capsule drop curated directly through CLOZIA Creator Mode.',
    });
    setProdForm((prev) => ({ ...prev, name: '', description: '' }));
    setProdUploadStatus('');
  };

  const handleProductImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProdUploading(true);
    setProdUploadStatus('Compressing WebP...');
    try {
      const result = await uploadPhoto(file, {
        bucket: 'public',
        onProgress: (msg) => setProdUploadStatus(msg),
      });
      setProdForm((prev) => ({ ...prev, image: result.uri }));
      setProdUploadStatus(
        `Public WebP · ${formatBytes(result.originalSize)} → ${formatBytes(result.fullSize)}`
      );
    } catch {
      setProdUploadStatus('Upload failed');
    } finally {
      setProdUploading(false);
      e.target.value = '';
    }
  };

  const sectionTabs = [
    { id: 'overview', label: 'Profile', icon: Edit3 },
    { id: 'packing', label: `Packing (${trips.length})`, icon: Luggage },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'saved', label: `Saved (${savedPosts.length})`, icon: Bookmark },
  ];

  const creatorSubs = getSubSegmentsFor(
    prodForm.category,
    prodForm.gender === 'both' ? 'all' : prodForm.gender,
    true
  );

  return (
    <div className="space-y-5 animate-fade-up pb-4">
      {/* Editorial Profile Hero Card */}
      <section className="bg-white rounded-[26px] border border-[#EAE6DF] p-5 sm:p-6 shadow-[0_6px_24px_rgba(35,31,29,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-full bg-[#231F1D] text-[#FBF9F5] font-editorial text-2xl flex items-center justify-center shrink-0">
              {profile.name
                .split(' ')
                .map((s) => s[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div>
              <h1 className="font-editorial text-2xl sm:text-3xl font-medium text-[#231F1D]">
                {profile.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#78716A] mt-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {profile.city}
                </span>
                <span>·</span>
                <span>
                  Sizes: <strong className="text-[#231F1D]">{profile.sizes.top}</strong> /{' '}
                  <strong className="text-[#231F1D]">{profile.sizes.bottom}</strong> /{' '}
                  <strong className="text-[#231F1D]">{profile.sizes.outerwear}</strong>
                </span>
                <span>·</span>
                <span>
                  Taste: <strong className="text-[#231F1D]">{profile.tasteLevel}</strong>
                </span>
              </div>
              <p className="text-xs text-[#6A635C] mt-2 max-w-md leading-relaxed">
                {profile.bio}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#EAE6DF] text-xs font-medium text-[#231F1D] hover:bg-[#FAF7F2] cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Closet</span>
            </button>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{editing ? 'Cancel' : 'Edit'}</span>
            </button>
          </div>
        </div>

        {/* Wardrobe Preference Selector (Gender-Adaptive System!) */}
        <div className="mt-5 pt-5 border-t border-[#F2EEE7]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A8278]">
                Wardrobe Preference
              </p>
              <p className="text-xs text-[#78716A] mt-0.5">
                Adapts categories & sub-segments across Closet, Shop, + Add piece, + Post & Try-On Studio.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {WARDROBE_PREFERENCES.map((pref) => {
              const active = profile.wardrobePreference === pref.id;
              return (
                <button
                  key={pref.id}
                  type="button"
                  onClick={() => onUpdateProfile({ wardrobePreference: pref.id })}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D] shadow-xs'
                      : 'bg-[#FAF7F2] text-[#231F1D] border-[#EAE6DF] hover:border-[#CFC7BB]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-medium">{pref.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[#E8C58E]" />}
                  </div>
                  <p
                    className={`hidden sm:block text-[10.5px] mt-1 leading-snug ${
                      active ? 'text-[#D4CEC5]' : 'text-[#8A8278]'
                    }`}
                  >
                    {pref.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Profile Editor */}
        {editing && (
          <div className="mt-5 pt-5 border-t border-[#F2EEE7] grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fade-up">
            <label className="text-xs text-[#78716A]">
              Full Name
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
              />
            </label>
            <label className="text-xs text-[#78716A]">
              City
              <input
                value={draft.city}
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs text-[#78716A]">
                Top Size
                <input
                  value={draft.top}
                  onChange={(e) => setDraft({ ...draft, top: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
                />
              </label>
              <label className="text-xs text-[#78716A]">
                Waist
                <input
                  value={draft.bottom}
                  onChange={(e) => setDraft({ ...draft, bottom: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
                />
              </label>
              <label className="text-xs text-[#78716A]">
                Blazer
                <input
                  value={draft.outerwear}
                  onChange={(e) => setDraft({ ...draft, outerwear: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
                />
              </label>
            </div>
            <label className="text-xs text-[#78716A]">
              Taste Level
              <select
                value={draft.tasteLevel}
                onChange={(e) => setDraft({ ...draft, tasteLevel: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
              >
                <option>Classic</option>
                <option>Minimalist</option>
                <option>Contemporary</option>
                <option>Heritage</option>
                <option>Experimental</option>
              </select>
            </label>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={saveProfileEdits}
                className="px-5 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Section Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {sectionTabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
              section === id
                ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                : 'bg-white text-[#655D55] border-[#EAE6DF] hover:border-[#CFC7BB]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* SECTION: OVERVIEW / WHAT CLOZIA LEARNED + STORAGE + CREATOR MODE */}
      {section === 'overview' && (() => {
        const insights = getMemoryInsights(aiMemory);
        return (
        <div className="space-y-4">
          {/* What CLOZIA Learned Card */}
          <section className="bg-white rounded-[26px] border border-[#EAE6DF] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-[#231F1D] text-[#E8C58E] flex items-center justify-center shrink-0">
                  <Brain className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
                    What CLOZIA Learned
                  </h2>
                  <p className="text-xs text-[#78716A]">
                    Self-learning from <strong className="text-[#231F1D]">{insights.totalSignals} style signals</strong> (Wear +3 · Like/Save/Try-On +2 · Refresh −1 · Dislike −3)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onResetAiMemory}
                className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-[11px] font-medium text-[#6A635C] hover:text-[#231F1D] hover:border-[#CFC7BB] cursor-pointer"
                title="Reset AI taste memory"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset AI Memory</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Top Preferred Colors */}
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE6DF] space-y-2">
                <p className="text-[10.5px] uppercase tracking-wider font-semibold text-[#8A8278]">
                  Top Preferred Colors
                </p>
                {insights.topColors.length === 0 ? (
                  <p className="text-xs text-[#8A8278]">Wear or like looks to build your palette weights.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {insights.topColors.map((c) => (
                      <span
                        key={c.name}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#EAE6DF] text-[11px] font-medium text-[#231F1D]"
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/10"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                        <span className="text-[10px] text-[#455940] font-semibold">+{c.weight}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Favorite Pairings */}
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE6DF] space-y-2">
                <p className="text-[10.5px] uppercase tracking-wider font-semibold text-[#8A8278]">
                  Favorite Pairings
                </p>
                {insights.topPairings.length === 0 ? (
                  <p className="text-xs text-[#8A8278]">Tap “Wear this” or favorite outfits to teach pairings.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {insights.topPairings.map((p) => (
                      <span
                        key={p.name}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#EAE6DF] text-[11px] font-medium text-[#231F1D]"
                      >
                        <span>{p.name}</span>
                        <span className="text-[10px] text-[#A98652] font-semibold">+{p.weight}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {insights.avoidedPairings.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#78716A]">
                <span className="uppercase text-[10px] font-semibold tracking-wider text-[#96423A] mr-1">
                  Avoiding:
                </span>
                {insights.avoidedPairings.map((p) => (
                  <span
                    key={p.name}
                    className="px-2.5 py-0.5 rounded-full bg-[#FDF5F4] text-[#96423A] border border-[#EBD2CE] text-[10.5px]"
                  >
                    {p.name} ({p.weight})
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Live IndexedDB Photo Storage Usage Readout */}
          <section className="bg-white rounded-[26px] border border-[#EAE6DF] p-5 sm:p-6 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-[#F5F1EA] flex items-center justify-center text-[#231F1D]">
                  <HardDrive className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
                    Media Storage
                  </h2>
                  <p className="text-xs text-[#78716A]">
                    <strong className="text-[#231F1D]">
                      {storageStats.totalPhotos} photo{storageStats.totalPhotos === 1 ? '' : 's'} stored ·{' '}
                      {storageStats.formattedTotal} used
                    </strong>{' '}
                    in IndexedDB (WebP 1080px + 320px thumb)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={refreshStorageStats}
                className="w-8 h-8 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] flex items-center justify-center text-[#6A635C] hover:text-[#231F1D] cursor-pointer"
                title="Refresh storage stats"
                aria-label="Refresh storage stats"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#EAE6DF]">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-[#8A8278]">
                  Private Bucket
                </p>
                <p className="text-sm font-semibold text-[#231F1D] mt-0.5">
                  {storageStats.privateCount} photos · {storageStats.formattedPrivate}
                </p>
                <p className="text-[10.5px] text-[#78716A] mt-0.5">
                  Closet items & try-on selfies
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#EAE6DF]">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-[#8A8278]">
                  Public Bucket
                </p>
                <p className="text-sm font-semibold text-[#231F1D] mt-0.5">
                  {storageStats.publicCount} photos · {storageStats.formattedPublic}
                </p>
                <p className="text-[10.5px] text-[#78716A] mt-0.5">
                  Feed posts & brand catalog
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[#F2EEE7]">
              <p className="text-[10.5px] text-[#9A9288]">
                Zero base64 bytes stored in localStorage. Back up your closet, looks, trips & AI memory anytime.
              </p>
              <button
                type="button"
                onClick={onExportBackup}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export / Backup Data</span>
              </button>
            </div>
          </section>

          <section className="bg-white rounded-[26px] border border-[#EAE6DF] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-[#F5F1EA] flex items-center justify-center text-[#231F1D]">
                  <Store className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
                    Brand / Creator Mode
                  </h2>
                  <p className="text-xs text-[#78716A]">
                    List your own pieces or capsules directly onto the CLOZIA Shop marketplace.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateProfile({ creatorMode: !profile.creatorMode })}
                className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer ${
                  profile.creatorMode ? 'bg-[#231F1D]' : 'bg-[#DCD6CC]'
                }`}
                role="switch"
                aria-checked={profile.creatorMode}
                aria-label="Toggle Brand Creator Mode"
              >
                <span
                  className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all shadow-xs ${
                    profile.creatorMode ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {profile.creatorMode && (
              <form
                onSubmit={handlePublishProduct}
                className="pt-4 border-t border-[#F2EEE7] grid grid-cols-1 sm:grid-cols-2 gap-3.5 animate-fade-up"
              >
                <label className="text-xs text-[#78716A]">
                  Product Title
                  <input
                    required
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    placeholder="e.g., Handloom Indigo Overshirt"
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
                  />
                </label>
                <label className="text-xs text-[#78716A]">
                  Brand / Label
                  <input
                    value={prodForm.brand}
                    onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })}
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
                  />
                </label>
                <label className="text-xs text-[#78716A]">
                  Main Segment
                  <select
                    value={prodForm.category}
                    onChange={(e) => {
                      const cat = e.target.value;
                      const firstSub = getSubSegmentsFor(cat, 'all', true)[0]?.id || '';
                      setProdForm({ ...prodForm, category: cat, subCategory: firstSub });
                    }}
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
                  >
                    {MAIN_SEGMENTS.slice(1).map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-[#78716A]">
                  Sub-Segment
                  <select
                    value={prodForm.subCategory}
                    onChange={(e) => setProdForm({ ...prodForm, subCategory: e.target.value })}
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
                  >
                    {creatorSubs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-[#78716A]">
                  Price (₹)
                  <input
                    type="number"
                    min="100"
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
                  />
                </label>
                <label className="text-xs text-[#78716A]">
                  Audience Tag
                  <select
                    value={prodForm.gender}
                    onChange={(e) => setProdForm({ ...prodForm, gender: e.target.value })}
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-sm text-[#231F1D]"
                  >
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                    <option value="both">Unisex / Both</option>
                  </select>
                </label>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-[#EAE6DF] text-xs font-medium text-[#231F1D] cursor-pointer hover:bg-[#FAF7F2]">
                      {prodUploading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>{prodUploading ? 'Compressing...' : 'Upload Product Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={prodUploading}
                        className="hidden"
                        onChange={handleProductImageUpload}
                      />
                    </label>
                    {prodUploadStatus && (
                      <span className="text-[11px] text-[#455940]">{prodUploadStatus}</span>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={prodUploading}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] disabled:opacity-60 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#E8C58E]" />
                    <span>Publish to Shop</span>
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
        );
      })()}

      {/* SECTION: AI TRIP PLANNER & OFFLINE PACKING CHECKLIST */}
      {section === 'packing' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-[24px] border border-[#EAE6DF] p-4">
            <div>
              <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
                Trip Planner & Checklists
              </h2>
              <p className="text-xs text-[#78716A]">
                Works completely offline · auto-synced to localStorage.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenTripWizard}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Trip Planner</span>
            </button>
          </div>

          {trips.map((trip) => {
            const isReturn = Boolean(returnModeTrips[trip.id]);
            const packedCount = trip.items.filter((i) =>
              isReturn ? i.returnChecked : i.packed
            ).length;
            const totalCount = trip.items.length;
            const pct = totalCount ? Math.round((packedCount / totalCount) * 100) : 0;

            const visibleItems = trip.items.filter((it) => {
              const checked = isReturn ? it.returnChecked : it.packed;
              if (packingFilter === 'packed') return checked;
              if (packingFilter === 'missing') return !checked;
              return true;
            });

            const grouped = CHECKLIST_GROUPS.map((g) => ({
              group: g,
              items: visibleItems.filter((it) => (it.group || 'Clothing') === g),
            })).filter((b) => b.items.length > 0);

            return (
              <article
                key={trip.id}
                className="bg-white rounded-[26px] border border-[#EAE6DF] p-5 space-y-5"
              >
                {/* Trip Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#A98652]">
                      {trip.dates} · {trip.travelStyle || 'Standard'}
                    </span>
                    <h3 className="font-editorial text-2xl font-medium text-[#231F1D] mt-0.5">
                      {trip.destination}
                    </h3>
                    <p className="text-xs text-[#78716A] mt-0.5">{trip.weatherNote}</p>
                    {trip.activities?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {trip.activities.map((act) => (
                          <span
                            key={act}
                            className="px-2 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-[10px] text-[#5C544C]"
                          >
                            {act}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setReturnModeTrips((prev) => ({
                          ...prev,
                          [trip.id]: !prev[trip.id],
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
                        isReturn
                          ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                          : 'bg-[#FAF7F2] text-[#231F1D] border-[#EAE6DF]'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{isReturn ? 'Return Check: On' : 'Return Check'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTrip(trip.id)}
                      className="p-2 text-[#9A9288] hover:text-[#C83E37] cursor-pointer"
                      aria-label="Delete trip"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Live Progress Bar & Filter Pills */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#231F1D]">
                      {isReturn
                        ? `Hotel Return Check: ${packedCount} of ${totalCount} verified`
                        : `${packedCount} of ${totalCount} packed`}
                    </span>
                    <span className="text-[#8A8278]">{pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#F0EBE2] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isReturn ? 'bg-[#455940]' : 'bg-[#231F1D]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    {[
                      { id: 'all', label: `All (${totalCount})` },
                      { id: 'packed', label: isReturn ? `Verified (${packedCount})` : `Packed (${packedCount})` },
                      { id: 'missing', label: `Still Missing (${totalCount - packedCount})` },
                    ].map((fp) => (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => setPackingFilter(fp.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                          packingFilter === fp.id
                            ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                            : 'bg-[#FAF7F2] text-[#655D55] border-[#EAE6DF]'
                        }`}
                      >
                        {fp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Day-by-Day Clean Closet Outfits */}
                {trip.dayOutfits?.length > 0 && !isReturn && (
                  <div className="space-y-2">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8278]">
                      Day-by-Day Outfits (From Clean Closet)
                    </p>
                    <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                      {trip.dayOutfits.map((day) => (
                        <div
                          key={day.day}
                          className="shrink-0 w-48 p-3 rounded-2xl bg-[#FAF7F2] border border-[#EAE6DF] space-y-1.5"
                        >
                          <p className="text-[11px] font-semibold text-[#231F1D]">{day.title}</p>
                          <div className="flex gap-1">
                            {(day.itemIds || []).slice(0, 3).map((cid) => {
                              const piece = closet.find((c) => c.id === cid);
                              return piece ? (
                                <StoredImage
                                  key={cid}
                                  src={piece.image}
                                  variant="thumb"
                                  bucket="private"
                                  alt={piece.name}
                                  className="w-12 h-16 rounded-lg object-cover bg-[#F5F1EA] border border-[#EAE6DF]"
                                />
                              ) : null;
                            })}
                          </div>
                          <p className="text-[10px] text-[#78716A] line-clamp-2">
                            {(day.itemNames || []).join(' + ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Grouped Checklist */}
                <div className="space-y-4">
                  {grouped.map(({ group, items }) => (
                    <div key={group} className="space-y-2">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8A8278]">
                        {group}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {items.map((item) => {
                          const checked = isReturn ? item.returnChecked : item.packed;
                          return (
                            <div
                              key={item.id}
                              className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border transition-all ${
                                checked
                                  ? 'bg-[#EEF3EC]/65 border-[#D5E0D1]'
                                  : 'bg-[#FAF7F2] border-[#EAE6DF]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  isReturn
                                    ? onToggleTripReturnCheck(trip.id, item.id)
                                    : onToggleTripItem(trip.id, item.id)
                                }
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <span
                                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                                    checked
                                      ? isReturn
                                        ? 'bg-[#455940] border-[#455940] text-white'
                                        : 'bg-[#231F1D] border-[#231F1D] text-[#FBF9F5]'
                                      : 'bg-white border-[#CFC7BB]'
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3" />}
                                </span>
                                <span
                                  className={`text-xs font-medium truncate ${
                                    checked ? 'line-through text-[#78716A]' : 'text-[#231F1D]'
                                  }`}
                                >
                                  {item.label}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onToggleTripLastMinute(trip.id, item.id)}
                                title="Toggle Last-Minute flag"
                                className={`shrink-0 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9.5px] font-medium border cursor-pointer ${
                                  item.lastMinute
                                    ? 'bg-[#FBF1E4] text-[#8B5D2A] border-[#E8D1B3]'
                                    : 'bg-white text-[#A0978D] border-[#EAE6DF] hover:text-[#231F1D]'
                                }`}
                              >
                                <Zap className="w-2.5 h-2.5" />
                                <span>{item.lastMinute ? 'Last-min' : 'Flag'}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Missing Essentials (Not in Closet) */}
                {trip.missingEssentials?.length > 0 && !isReturn && (
                  <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DFD3] space-y-2.5">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#A98652]">
                      Missing Essentials (Not in Closet)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {trip.missingEssentials.map((miss) => (
                        <div
                          key={miss.id}
                          className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#EAE6DF] text-xs"
                        >
                          <span className="font-medium text-[#231F1D]">{miss.label}</span>
                          <button
                            type="button"
                            onClick={() => onAddMissingEssential(trip.id, miss)}
                            className="px-2 py-0.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-[10px] font-medium cursor-pointer"
                          >
                            + Checklist
                          </button>
                          {miss.shopQuery && (
                            <button
                              type="button"
                              onClick={() => onShopSimilar(miss.shopQuery)}
                              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#F5F1EA] text-[#231F1D] text-[10px] font-medium cursor-pointer"
                            >
                              <ShoppingBag className="w-2.5 h-2.5" />
                              Shop
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add Custom Item Manually */}
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <select
                    value={newItemGroups[trip.id] || 'Clothing'}
                    onChange={(e) =>
                      setNewItemGroups((prev) => ({ ...prev, [trip.id]: e.target.value }))
                    }
                    className="sm:w-44 px-3 py-2 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-xs text-[#231F1D]"
                  >
                    {CHECKLIST_GROUPS.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newItemTexts[trip.id] || ''}
                    onChange={(e) =>
                      setNewItemTexts((prev) => ({ ...prev, [trip.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newItemTexts[trip.id]?.trim()) {
                        onAddTripItem(
                          trip.id,
                          newItemTexts[trip.id],
                          newItemGroups[trip.id] || 'Clothing',
                          false
                        );
                        setNewItemTexts((prev) => ({ ...prev, [trip.id]: '' }));
                      }
                    }}
                    placeholder="Add custom packing item..."
                    className="flex-1 px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newItemTexts[trip.id]?.trim()) return;
                      onAddTripItem(
                        trip.id,
                        newItemTexts[trip.id],
                        newItemGroups[trip.id] || 'Clothing',
                        false
                      );
                      setNewItemTexts((prev) => ({ ...prev, [trip.id]: '' }));
                    }}
                    className="px-4 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* SECTION: COST-PER-WEAR & UNWORN ANALYTICS */}
      {section === 'analytics' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-3xl border border-[#EAE6DF] p-4 text-center">
              <p className="font-editorial text-2xl font-medium text-[#231F1D]">
                ₹{(analytics.totalValue / 1000).toFixed(1)}k
              </p>
              <p className="text-[10.5px] uppercase tracking-wider text-[#8A8278] mt-1">
                Wardrobe Value
              </p>
            </div>
            <div className="bg-white rounded-3xl border border-[#EAE6DF] p-4 text-center">
              <p className="font-editorial text-2xl font-medium text-[#231F1D]">
                ₹{analytics.avgCpw.toLocaleString('en-IN')}
              </p>
              <p className="text-[10.5px] uppercase tracking-wider text-[#8A8278] mt-1">
                Avg Cost / Wear
              </p>
            </div>
            <div className="bg-white rounded-3xl border border-[#EAE6DF] p-4 text-center">
              <p className="font-editorial text-2xl font-medium text-[#C83E37]">
                {analytics.unworn.length}
              </p>
              <p className="text-[10.5px] uppercase tracking-wider text-[#8A8278] mt-1">
                Unworn Pieces
              </p>
            </div>
          </div>

          <div className="bg-white rounded-[26px] border border-[#EAE6DF] p-5 space-y-3">
            <h3 className="font-editorial text-xl font-medium text-[#231F1D]">
              Best Cost-Per-Wear Champions
            </h3>
            <div className="space-y-2.5">
              {analytics.bestValue.map((item) => {
                const cpw = Math.round(item.price / item.wears);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE6DF]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <StoredImage
                        src={item.image}
                        variant="thumb"
                        bucket="private"
                        alt={item.name}
                        className="w-11 h-14 rounded-xl object-cover bg-[#F5F1EA]"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#231F1D] truncate">{item.name}</p>
                        <p className="text-[11px] text-[#8A8278]">
                          {item.wears} wears · {item.subCategory}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#455940] shrink-0">
                      ₹{cpw}/wear
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-[26px] border border-[#EAE6DF] p-5 space-y-3">
            <h3 className="font-editorial text-xl font-medium text-[#231F1D]">
              Unworn Pieces (0 Wears)
            </h3>
            {analytics.unworn.length === 0 ? (
              <p className="text-xs text-[#78716A]">Every piece in your closet has been worn.</p>
            ) : (
              <div className="space-y-2.5">
                {analytics.unworn.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE6DF]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <StoredImage
                        src={item.image}
                        variant="thumb"
                        bucket="private"
                        alt={item.name}
                        className="w-11 h-14 rounded-xl object-cover bg-[#F5F1EA]"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#231F1D] truncate">{item.name}</p>
                        <p className="text-[11px] text-[#8A8278]">
                          ₹{item.price.toLocaleString('en-IN')} · {item.status}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleResale(item.id)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer shrink-0 ${
                        item.resaleListed
                          ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                          : 'bg-white text-[#231F1D] border-[#EAE6DF]'
                      }`}
                    >
                      <Tag className="w-3 h-3" />
                      <span>{item.resaleListed ? 'Listed' : 'List Swap'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION: SAVED POSTS */}
      {section === 'saved' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {savedPosts.length === 0 ? (
            <div className="sm:col-span-2 bg-white rounded-3xl border border-[#EAE6DF] p-10 text-center">
              <p className="font-editorial text-lg text-[#231F1D]">No saved posts yet</p>
              <p className="text-xs text-[#78716A] mt-1">Bookmark editorial looks in the Feed tab.</p>
            </div>
          ) : (
            savedPosts.map((post) => (
              <div
                key={post.id}
                className="bg-white rounded-[22px] border border-[#EAE6DF] p-3.5 flex gap-3"
              >
                <StoredImage
                  src={post.image}
                  variant="thumb"
                  bucket="public"
                  alt={post.title}
                  className="w-20 h-24 rounded-xl object-cover bg-[#F5F1EA] shrink-0"
                />
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-[#A98652] font-semibold">
                    {post.type}
                  </span>
                  <h4 className="font-editorial text-base font-medium text-[#231F1D] line-clamp-1">
                    {post.title}
                  </h4>
                  <p className="text-[11px] text-[#78716A] mt-0.5 line-clamp-2">{post.caption}</p>
                  <p className="text-[10.5px] text-[#9A9288] mt-1.5">by {post.author}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
