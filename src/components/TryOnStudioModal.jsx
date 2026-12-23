import { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Upload,
  ArrowUp,
  ArrowDown,
  Trash2,
  Bookmark,
  Send,
  ZoomIn,
  ZoomOut,
  Loader2,
  Check,
  Scissors,
} from 'lucide-react';
import { itemMatchesPreference } from '../data/categories';
import CategoryFilterBar from './CategoryFilterBar';
import StoredImage from './StoredImage';
import { formatBytes, removeBackground, uploadPhoto } from '../services/storageService';

export default function TryOnStudioModal({
  isOpen,
  onClose,
  closet,
  products,
  profile,
  initialItem,
  onSaveLook,
  onPostToFeed,
}) {
  const [basePhoto, setBasePhoto] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [pickerSource, setPickerSource] = useState('closet');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeSubCategory, setActiveSubCategory] = useState('All');
  const [showAll, setShowAll] = useState(false);
  const [layers, setLayers] = useState([]);
  const [selectedLayerId, setSelectedLayerId] = useState(null);
  const [lookTitle, setLookTitle] = useState('Studio Try-On Edit');
  const canvasRef = useRef(null);
  const dragState = useRef(null);
  const resizeState = useRef(null);

  const pref = profile?.wardrobePreference || 'men';

  // Run automatic edge-flood-fill cutout pass asynchronously and patch layer
  const runCutoutForLayer = (layerId, source) => {
    removeBackground(source, { maxDim: 720, trim: true })
      .then((cutoutUrl) => {
        if (!cutoutUrl) return;
        setLayers((prev) =>
          prev.map((l) =>
            l.id === layerId
              ? { ...l, cutoutSrc: cutoutUrl, cutoutReady: true, processing: false }
              : l
          )
        );
      })
      .catch(() => {
        setLayers((prev) =>
          prev.map((l) => (l.id === layerId ? { ...l, processing: false } : l))
        );
      });
  };

  useEffect(() => {
    if (isOpen && initialItem) {
      const id = `layer-${Date.now()}`;
      setLayers([
        {
          id,
          sourceId: initialItem.id,
          name: initialItem.name,
          image: initialItem.image,
          cutoutSrc: null,
          bgRemoved: true,
          processing: true,
          x: 50,
          y: 44,
          scale: 1,
          z: 1,
        },
      ]);
      setSelectedLayerId(id);
      runCutoutForLayer(id, initialItem.image);
    } else if (!isOpen) {
      setSelectedLayerId(null);
    }
  }, [isOpen, initialItem]);

  const catalog = pickerSource === 'closet' ? closet : products;

  const filteredCatalog = useMemo(() => {
    return catalog.filter((item) => {
      if (!itemMatchesPreference(item, pref, showAll)) return false;
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (activeSubCategory !== 'All' && item.subCategory !== activeSubCategory) return false;
      return true;
    });
  }, [catalog, pref, showAll, activeCategory, activeSubCategory]);

  if (!isOpen) return null;

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || null;

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadStatus('Compressing WebP...');
    try {
      const result = await uploadPhoto(file, {
        bucket: 'private',
        removeBg: false,
        onProgress: (msg) => setUploadStatus(msg),
      });
      setBasePhoto(result.uri);
      setUploadStatus(`Private WebP · ${formatBytes(result.fullSize)}`);
    } catch {
      setUploadStatus('Could not load photo');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addLayer = (item) => {
    const id = `layer-${Date.now()}-${Math.floor(Math.random() * 100)}`;
    const maxZ = layers.reduce((m, l) => Math.max(m, l.z), 0);
    const yDefault =
      item.category === 'Footwear' ? 76 : item.category === 'Bottoms' ? 58 : 35;
    setLayers((prev) => [
      ...prev,
      {
        id,
        sourceId: item.id,
        name: item.name,
        image: item.image,
        cutoutSrc: null,
        bgRemoved: true,
        processing: true,
        x: 50,
        y: yDefault,
        scale:
          item.category === 'Footwear'
            ? 0.72
            : item.category === 'Accessories'
            ? 0.58
            : 0.96,
        z: maxZ + 1,
      },
    ]);
    setSelectedLayerId(id);
    runCutoutForLayer(id, item.image);
  };

  const startDrag = (e, layer) => {
    e.stopPropagation();
    setSelectedLayerId(layer.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragState.current = {
      id: layer.id,
      startX: clientX,
      startY: clientY,
      origX: layer.x,
      origY: layer.y,
      w: rect.width,
      h: rect.height,
    };
  };

  const startResize = (e, layer) => {
    e.stopPropagation();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    resizeState.current = {
      id: layer.id,
      startX: clientX,
      startY: clientY,
      origScale: layer.scale,
    };
  };

  const onMove = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    if (resizeState.current) {
      const { id, startX, origScale } = resizeState.current;
      const delta = (clientX - startX) / 140;
      setLayers((prev) =>
        prev.map((l) =>
          l.id === id
            ? { ...l, scale: Math.min(2.1, Math.max(0.35, Number((origScale + delta).toFixed(2)))) }
            : l
        )
      );
      return;
    }

    if (!dragState.current) return;
    const { id, startX, startY, origX, origY, w, h } = dragState.current;
    const dx = ((clientX - startX) / w) * 100;
    const dy = ((clientY - startY) / h) * 100;
    setLayers((prev) =>
      prev.map((l) =>
        l.id === id
          ? {
              ...l,
              x: Math.min(92, Math.max(8, origX + dx)),
              y: Math.min(90, Math.max(10, origY + dy)),
            }
          : l
      )
    );
  };

  const stopInteraction = () => {
    dragState.current = null;
    resizeState.current = null;
  };

  const scaleLayer = (delta) => {
    if (!selectedLayerId) return;
    setLayers((prev) =>
      prev.map((l) =>
        l.id === selectedLayerId
          ? { ...l, scale: Math.min(2.1, Math.max(0.35, Number((l.scale + delta).toFixed(2)))) }
          : l
      )
    );
  };

  const toggleRemoveBg = () => {
    if (!selectedLayer) return;
    const nextBgRemoved = !selectedLayer.bgRemoved;
    setLayers((prev) =>
      prev.map((l) =>
        l.id === selectedLayer.id ? { ...l, bgRemoved: nextBgRemoved } : l
      )
    );
    if (nextBgRemoved && !selectedLayer.cutoutSrc && !selectedLayer.processing) {
      setLayers((prev) =>
        prev.map((l) => (l.id === selectedLayer.id ? { ...l, processing: true } : l))
      );
      runCutoutForLayer(selectedLayer.id, selectedLayer.image);
    }
  };

  const moveZ = (dir) => {
    if (!selectedLayerId) return;
    setLayers((prev) =>
      prev.map((l) => (l.id === selectedLayerId ? { ...l, z: Math.max(1, l.z + dir) } : l))
    );
  };

  const removeSelected = () => {
    if (!selectedLayerId) return;
    setLayers((prev) => prev.filter((l) => l.id !== selectedLayerId));
    setSelectedLayerId(null);
  };

  const handleSave = () => {
    setSelectedLayerId(null); // hide handles before saving
    onSaveLook({
      title: lookTitle.trim() || 'Studio Try-On Edit',
      subtitle: `${layers.length} floating cutout pieces styled in CLOZIA Try-On Studio.`,
      occasion: 'Everyday',
      itemIds: layers.map((l) => l.sourceId).filter((id) => closet.some((c) => c.id === id)),
      customImage: basePhoto || layers[0]?.cutoutSrc || layers[0]?.image || null,
      creator: profile.name,
    });
    onClose();
  };

  const handlePost = () => {
    setSelectedLayerId(null); // hide handles before posting
    onPostToFeed({
      type: 'OOTD',
      title: lookTitle.trim() || 'Studio Try-On Edit',
      caption: `Styled ${layers.length} cutout pieces together inside CLOZIA Try-On Studio.`,
      image: layers[0]?.cutoutSrc || layers[0]?.image || basePhoto,
      stripImages: layers.slice(0, 3).map((l) => l.cutoutSrc || l.image),
      pins: [],
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#231F1D]/45 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6">
      <div
        className="w-full max-w-5xl max-h-[94vh] bg-[#FBF9F5] rounded-[28px] border border-[#EAE6DF] shadow-2xl overflow-hidden flex flex-col animate-slide-up"
        role="dialog"
        aria-label="Interactive Photo Try-On Studio"
      >
        {/* Top bar */}
        <div className="px-5 py-3.5 bg-white border-b border-[#EAE6DF] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
              Try-On Studio
            </h2>
            <p className="text-[11px] text-[#8A8278]">
              Automatic transparent cutouts · drag, resize, layer front/back, or tap canvas to preview cleanly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F1EA] flex items-center justify-center text-[#231F1D] cursor-pointer"
            aria-label="Close Try-On Studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Split Studio */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Canvas */}
          <div className="lg:col-span-6 p-4 flex flex-col gap-3 bg-[#FAF7F2] border-b lg:border-b-0 lg:border-r border-[#EAE6DF]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#EAE6DF] text-xs font-medium text-[#231F1D] cursor-pointer hover:border-[#CFC7BB]">
                  {uploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {uploading
                      ? 'Compressing...'
                      : basePhoto
                      ? 'Change Photo'
                      : 'Upload Your Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                </label>
                {uploadStatus && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium bg-[#EEF3EC] text-[#455940] border border-[#D5E0D1]">
                    {uploading ? (
                      <Loader2 className="w-2.5 h-2.5 animate-spin" />
                    ) : (
                      <Check className="w-2.5 h-2.5" />
                    )}
                    {uploadStatus}
                  </span>
                )}
              </div>
              {basePhoto && (
                <button
                  type="button"
                  onClick={() => {
                    setBasePhoto(null);
                    setUploadStatus('');
                  }}
                  className="text-[11px] text-[#78716A] hover:text-[#231F1D] cursor-pointer"
                >
                  Use Silhouette
                </button>
              )}
            </div>

            <div
              ref={canvasRef}
              onMouseMove={onMove}
              onMouseUp={stopInteraction}
              onMouseLeave={stopInteraction}
              onTouchMove={onMove}
              onTouchEnd={stopInteraction}
              onClick={() => setSelectedLayerId(null)}
              className="relative w-full aspect-[3/4] max-h-[470px] mx-auto rounded-3xl bg-[#F2EDE4] border border-[#E2DBCE] overflow-hidden select-none"
            >
              {basePhoto ? (
                <StoredImage
                  src={basePhoto}
                  bucket="private"
                  variant="full"
                  alt="Your try-on photo"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#BEB5A8]">
                  <svg
                    viewBox="0 0 180 340"
                    className="h-[82%] opacity-60"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <circle cx="90" cy="42" r="22" />
                    <path d="M52 94 C52 76, 128 76, 128 94 L138 188 L122 188 L114 128 L114 210 L108 316 L88 316 L88 220 L84 220 L84 316 L64 316 L58 210 L58 128 L50 188 L36 188 Z" />
                  </svg>
                  <p className="text-[11px] tracking-wide uppercase">Studio Silhouette Canvas</p>
                </div>
              )}

              {/* Floating Borderless Transparent Garment Cutouts (Zero card box / bg / border / shadow!) */}
              {[...layers]
                .sort((a, b) => a.z - b.z)
                .map((layer) => {
                  const selected = selectedLayerId === layer.id;
                  const useCutout = layer.bgRemoved && Boolean(layer.cutoutSrc);
                  const imgSrc = useCutout ? layer.cutoutSrc : layer.image;

                  return (
                    <div
                      key={layer.id}
                      onMouseDown={(e) => startDrag(e, layer)}
                      onTouchStart={(e) => startDrag(e, layer)}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        left: `${layer.x}%`,
                        top: `${layer.y}%`,
                        zIndex: layer.z,
                        transform: `translate(-50%, -50%) scale(${layer.scale})`,
                      }}
                      className={`absolute w-40 cursor-grab active:cursor-grabbing ${
                        selected
                          ? 'outline outline-1 outline-dashed outline-[#231F1D]/70 outline-offset-4'
                          : ''
                      }`}
                    >
                      <StoredImage
                        src={imgSrc}
                        variant="full"
                        bucket="private"
                        alt={layer.name}
                        draggable={false}
                        style={{
                          mixBlendMode: useCutout ? 'normal' : 'multiply',
                          background: 'transparent',
                        }}
                        className="w-full h-auto max-h-56 object-contain pointer-events-none select-none block"
                      />

                      {/* Corner resize handle — visible ONLY when actively selected */}
                      {selected && (
                        <>
                          <span
                            onMouseDown={(e) => startResize(e, layer)}
                            onTouchStart={(e) => startResize(e, layer)}
                            title="Drag to resize"
                            className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-[#231F1D] border-2 border-white cursor-nwse-resize"
                          />
                          {layer.processing && (
                            <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full bg-[#231F1D]/85 text-[#FBF9F5] text-[9px] inline-flex items-center gap-1">
                              <Loader2 className="w-2.5 h-2.5 animate-spin" />
                              Cutting out...
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* Layer Controls (with Remove BG toggle for selected item!) */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-[#EAE6DF] px-3 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!selectedLayerId}
                  onClick={() => scaleLayer(-0.1)}
                  className="p-1.5 rounded-lg hover:bg-[#FAF7F2] disabled:opacity-35 cursor-pointer"
                  title="Shrink layer"
                  aria-label="Shrink layer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!selectedLayerId}
                  onClick={() => scaleLayer(0.1)}
                  className="p-1.5 rounded-lg hover:bg-[#FAF7F2] disabled:opacity-35 cursor-pointer"
                  title="Enlarge layer"
                  aria-label="Enlarge layer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!selectedLayerId}
                  onClick={() => moveZ(1)}
                  className="p-1.5 rounded-lg hover:bg-[#FAF7F2] disabled:opacity-35 cursor-pointer"
                  title="Bring forward"
                  aria-label="Bring forward"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!selectedLayerId}
                  onClick={() => moveZ(-1)}
                  className="p-1.5 rounded-lg hover:bg-[#FAF7F2] disabled:opacity-35 cursor-pointer"
                  title="Send backward"
                  aria-label="Send backward"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!selectedLayerId}
                  onClick={toggleRemoveBg}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium border transition-colors cursor-pointer disabled:opacity-35 ${
                    selectedLayer?.bgRemoved
                      ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                      : 'bg-[#FAF7F2] text-[#231F1D] border-[#EAE6DF]'
                  }`}
                  title="Toggle transparent cutout background removal"
                >
                  <Scissors className="w-3 h-3" />
                  <span>{selectedLayer?.bgRemoved ? 'Remove BG: On' : 'Remove BG'}</span>
                </button>
                <button
                  type="button"
                  disabled={!selectedLayerId}
                  onClick={removeSelected}
                  className="p-1.5 rounded-lg hover:bg-[#FDF5F4] text-[#C83E37] disabled:opacity-35 cursor-pointer"
                  title="Remove layer"
                  aria-label="Remove layer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <span className="text-[11px] text-[#8A8278]">
                {layers.length} item{layers.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* Right Side-by-Side Garment Picker */}
          <div className="lg:col-span-6 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-full bg-[#EFEAE1] border border-[#E3DDD2]">
                <button
                  type="button"
                  onClick={() => setPickerSource('closet')}
                  className={`px-3.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                    pickerSource === 'closet' ? 'bg-white text-[#231F1D] shadow-xs' : 'text-[#6F675E]'
                  }`}
                >
                  My Closet
                </button>
                <button
                  type="button"
                  onClick={() => setPickerSource('shop')}
                  className={`px-3.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                    pickerSource === 'shop' ? 'bg-white text-[#231F1D] shadow-xs' : 'text-[#6F675E]'
                  }`}
                >
                  Marketplace
                </button>
              </div>
            </div>

            <CategoryFilterBar
              activeCategory={activeCategory}
              onSelectCategory={setActiveCategory}
              activeSubCategory={activeSubCategory}
              onSelectSubCategory={setActiveSubCategory}
              wardrobePreference={pref}
              showAll={showAll}
              onToggleShowAll={() => setShowAll((v) => !v)}
            />

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
              {filteredCatalog.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => addLayer(item)}
                  className="bg-white rounded-2xl border border-[#EAE6DF] p-1.5 text-left hover:border-[#231F1D] transition-colors cursor-pointer"
                >
                  <StoredImage
                    src={item.image}
                    variant="thumb"
                    bucket={pickerSource === 'shop' ? 'public' : 'private'}
                    alt={item.name}
                    className="w-full aspect-[3/4] rounded-xl object-cover bg-[#F5F1EA]"
                  />
                  <p className="text-[10px] font-medium text-[#231F1D] truncate mt-1">
                    {item.name}
                  </p>
                  <p className="text-[9px] text-[#8A8278] truncate">
                    {item.subCategory || item.category}
                  </p>
                </button>
              ))}
            </div>

            {/* Save / Post Controls */}
            <div className="mt-auto pt-3 border-t border-[#EAE6DF] space-y-2.5">
              <input
                type="text"
                value={lookTitle}
                onChange={(e) => setLookTitle(e.target.value)}
                placeholder="Name your try-on look..."
                className="w-full px-4 py-2 rounded-full bg-white border border-[#EAE6DF] text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Save Look</span>
                </button>
                <button
                  type="button"
                  onClick={handlePost}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-white border border-[#EAE6DF] text-[#231F1D] text-xs font-medium hover:bg-[#FAF7F2] cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post to Feed</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
