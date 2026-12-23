import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  X,
  Send,
  ShoppingBag,
  Camera,
  Tag,
  Upload,
  Check,
  Luggage,
  Settings,
  KeyRound,
  Palette,
  ArrowRight,
} from 'lucide-react';
import { OCCASIONS } from '../data/categories';
import {
  QUICK_PROMPTS,
  clearGeminiKey,
  generateColorCombos,
  getGeminiKey,
  processCloziaPrompt,
  runStyleCheck,
  setGeminiKey,
} from '../services/cloziaAI';
import { uploadPhoto } from '../services/storageService';
import StoredImage from './StoredImage';

function renderBoldText(text) {
  const lines = String(text || '').split('\n');
  return lines.map((line, li) => (
    <span key={li} className={li > 0 ? 'block mt-1.5' : ''}>
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={i} className="font-semibold text-[#231F1D]">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </span>
  ));
}

export default function CloziaAIDrawer({
  isOpen,
  onOpen,
  onClose,
  initialPrompt,
  initialMode = 'chat',
  onClearInitialPrompt,
  state,
  actions,
  onOpenTryOn,
  onNavigatePacking,
  onShopMissingPiece,
}) {
  const [mode, setMode] = useState(initialMode); // 'chat' | 'combos'
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      type: 'text',
      text: `Welcome back, **${state.profile.name.split(' ')[0]}**. Ask me anything about your live closet (${state.closet.length} pieces) — like **"how many shirts do I have?"**, **"what's in laundry?"**, or switch to **Color & Dress Combo** above.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(() => getGeminiKey());
  const [hasLiveKey, setHasLiveKey] = useState(() => Boolean(getGeminiKey()));

  // Color & Dress Combo Generator state
  const [comboAnchorId, setComboAnchorId] = useState(state.closet[0]?.id || '');
  const [comboOccasion, setComboOccasion] = useState(state.activeOccasion || 'Everyday');

  const bottomRef = useRef(null);

  useEffect(() => {
    if (isOpen && initialMode) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const comboResult = useMemo(() => {
    const anchorItem = state.closet.find((i) => i.id === comboAnchorId) || state.closet[0];
    return generateColorCombos({
      anchorItem,
      occasion: comboOccasion,
      closet: state.closet,
      products: state.products,
      trendSignals: state.trendSignals,
      aiMemory: state.aiMemory,
      profile: state.profile,
    });
  }, [
    comboAnchorId,
    comboOccasion,
    state.closet,
    state.products,
    state.trendSignals,
    state.aiMemory,
    state.profile,
  ]);

  const sendPrompt = async (promptText) => {
    const clean = (promptText || '').trim();
    if (!clean) return;
    setMode('chat');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    setInput('');
    setThinking(true);

    try {
      const reply = await processCloziaPrompt({
        prompt: clean,
        state,
        actions: {
          addLookFromAI: (look) =>
            actions.addLook(
              {
                title: look.title,
                subtitle: look.subtitle,
                occasion: look.occasion,
                itemIds: look.items.map((i) => i.id),
                creator: 'CLOZIA AI',
              },
              true
            ),
          addTrip: actions.addTrip,
          openShareWithPreset: (preset) => {
            onClose();
            actions.openShareWithPreset?.(preset);
          },
          openPackingChecklist: () => {
            onClose();
            onNavigatePacking?.();
          },
        },
      });
      setMessages((prev) => [...prev, { id: `a-${Date.now()}`, ...reply }]);
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    if (isOpen && initialPrompt) {
      sendPrompt(initialPrompt);
      onClearInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialPrompt]);

  const handleSaveKey = (e) => {
    e.preventDefault();
    const saved = setGeminiKey(apiKeyDraft);
    setHasLiveKey(Boolean(saved));
    setSettingsOpen(false);
    actions.showToast?.(
      saved ? 'Gemini API key saved locally' : 'Switched to Smart Local Engine'
    );
  };

  const handleClearKey = () => {
    clearGeminiKey();
    setApiKeyDraft('');
    setHasLiveKey(false);
    actions.showToast?.('Removed Gemini key · using Smart Local Engine');
  };

  const handleStyleCheckUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMode('chat');
    setThinking(true);
    try {
      const uploaded = await uploadPhoto(file, { bucket: 'private' });
      const result = runStyleCheck({
        closet: state.closet,
        profile: state.profile,
        fileName: file.name,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `u-img-${Date.now()}`,
          role: 'user',
          text: 'Style Check selfie uploaded (WebP · Private)',
          image: uploaded.uri,
        },
        {
          id: `a-sc-${Date.now()}`,
          role: 'assistant',
          type: 'style-check-result',
          text: result.summary,
          payload: result,
        },
      ]);
    } finally {
      setThinking(false);
      e.target.value = '';
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          className="fixed bottom-20 right-4 sm:right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#231F1D] text-[#FBF9F5] border border-[#3E3733] shadow-[0_12px_32px_rgba(35,31,29,0.28)] hover:bg-[#342E2B] hover:scale-[1.03] active:scale-[0.98] transition-all cursor-pointer"
          aria-label="Open CLOZIA AI Assistant"
        >
          <Sparkles className="w-4 h-4 text-[#E8C58E]" />
          <span className="text-xs font-medium tracking-[0.08em]">CLOZIA AI</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#231F1D]/35 backdrop-blur-[2px]">
          <div
            className="w-full sm:max-w-lg h-[84vh] sm:h-[670px] bg-[#FBF9F5] rounded-t-[30px] sm:rounded-[30px] border border-[#EAE6DF] shadow-2xl flex flex-col overflow-hidden animate-slide-up"
            role="dialog"
            aria-label="CLOZIA AI Stylist"
          >
            {/* Header */}
            <div className="px-5 py-3.5 bg-white border-b border-[#EAE6DF] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-[#231F1D] text-[#E8C58E] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-editorial text-lg font-medium text-[#231F1D] leading-none">
                      CLOZIA AI
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-medium border ${
                        hasLiveKey
                          ? 'bg-[#EEF3EC] text-[#455940] border-[#D5E0D1]'
                          : 'bg-[#F5F1EA] text-[#78716A] border-[#EAE6DF]'
                      }`}
                    >
                      {hasLiveKey ? 'Live Gemini' : 'Smart Local'}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#8A8278] mt-1">
                    {state.aiMemory?.events || 0} taste signals learned · {state.closet.length} pieces
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((v) => !v)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                    settingsOpen
                      ? 'bg-[#231F1D] text-[#FBF9F5]'
                      : 'bg-[#F5F1EA] text-[#231F1D] hover:bg-[#EAE3D7]'
                  }`}
                  title="AI Settings (Optional Gemini API Key)"
                  aria-label="AI Settings"
                >
                  <Settings className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-[#F5F1EA] text-[#231F1D] flex items-center justify-center hover:bg-[#EAE3D7] cursor-pointer"
                  aria-label="Close AI Drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mode Switcher: Chat Q&A | Color & Dress Combo */}
            <div className="px-4 py-2 bg-[#FAF7F2] border-b border-[#EAE6DF] flex items-center gap-2">
              <div className="grid grid-cols-2 p-1 rounded-full bg-[#EFEAE1] border border-[#E3DDD2] w-full">
                <button
                  type="button"
                  onClick={() => setMode('chat')}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full text-[11.5px] font-medium transition-all cursor-pointer ${
                    mode === 'chat'
                      ? 'bg-white text-[#231F1D] shadow-xs'
                      : 'text-[#6F675E] hover:text-[#231F1D]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Chat Q&A</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('combos')}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full text-[11.5px] font-medium transition-all cursor-pointer ${
                    mode === 'combos'
                      ? 'bg-white text-[#231F1D] shadow-xs'
                      : 'text-[#6F675E] hover:text-[#231F1D]'
                  }`}
                >
                  <Palette className="w-3 h-3" />
                  <span>Color & Dress Combo</span>
                </button>
              </div>
            </div>

            {/* Optional Live Gemini API Key Panel */}
            {settingsOpen && (
              <form
                onSubmit={handleSaveKey}
                className="px-4 py-3 bg-[#F5F1EA] border-b border-[#EAE6DF] space-y-2 animate-fade-up"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#231F1D]">
                    <KeyRound className="w-3.5 h-3.5 text-[#A98652]" />
                    Optional Live Gemini API Key
                  </span>
                  {hasLiveKey && (
                    <button
                      type="button"
                      onClick={handleClearKey}
                      className="text-[10.5px] font-medium text-[#96423A] hover:underline cursor-pointer"
                    >
                      Clear key
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#6A635C] leading-snug">
                  Saved only in your browser’s localStorage (<code className="text-[10px]">clozia_gemini_key</code>). When set, free-form questions receive a live JSON snapshot of your wardrobe via Gemini.
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={apiKeyDraft}
                    onChange={(e) => setApiKeyDraft(e.target.value)}
                    placeholder="AIzaSy..."
                    className="flex-1 px-3.5 py-2 rounded-full bg-white border border-[#EAE6DF] text-xs text-[#231F1D] focus:outline-none focus:border-[#231F1D]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {/* MODE: COLOR & DRESS COMBO */}
            {mode === 'combos' ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="space-y-2">
                  <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8278]">
                    Pick an Anchor Piece
                  </label>
                  <select
                    value={comboAnchorId}
                    onChange={(e) => setComboAnchorId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#EAE6DF] text-xs text-[#231F1D] focus:outline-none focus:border-[#231F1D]"
                  >
                    {state.closet.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.color} · {item.subCategory})
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
                    {OCCASIONS.map((occ) => (
                      <button
                        key={occ}
                        type="button"
                        onClick={() => setComboOccasion(occ)}
                        className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                          comboOccasion === occ
                            ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                            : 'bg-white text-[#655D55] border-[#EAE6DF]'
                        }`}
                      >
                        {occ}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3 Scored Combinations */}
                <div className="space-y-3">
                  {comboResult.combos.map((combo) => (
                    <article
                      key={combo.id}
                      className="bg-white rounded-[22px] border border-[#EAE6DF] p-4 space-y-3 shadow-[0_3px_14px_rgba(35,31,29,0.025)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A98652]">
                            {combo.tag}
                          </span>
                          <h3 className="font-editorial text-lg font-medium text-[#231F1D]">
                            {combo.tier}
                          </h3>
                        </div>
                        <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#231F1D] text-[#FBF9F5] text-[11px] font-semibold">
                          {combo.score}% match
                        </span>
                      </div>

                      {/* Palette Swatches */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {combo.palette.map((sw, idx) => (
                          <span
                            key={`${combo.id}-sw-${idx}`}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-[10px] text-[#4A433D]"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: sw.hex }}
                            />
                            {sw.name}
                          </span>
                        ))}
                      </div>

                      {/* Items Strip */}
                      <div className="grid grid-cols-3 gap-2">
                        {combo.items.slice(0, 3).map((it) => (
                          <div
                            key={it.id}
                            className="rounded-xl overflow-hidden bg-[#FAF7F2] border border-[#EAE6DF]"
                          >
                            <StoredImage
                              src={it.image}
                              variant="thumb"
                              bucket="private"
                              alt={it.name}
                              className="w-full aspect-[3/4] object-cover"
                            />
                            <p className="text-[9.5px] font-medium text-[#231F1D] p-1 truncate">
                              {it.name}
                            </p>
                          </div>
                        ))}
                      </div>

                      <p className="text-xs text-[#615952] leading-relaxed">{combo.reason}</p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F2EEE7]">
                        <button
                          type="button"
                          onClick={() => {
                            actions.addLook(
                              {
                                title: `${combo.tier}: ${comboResult.anchor?.subCategory || 'Edit'}`,
                                subtitle: combo.reason,
                                occasion: comboOccasion,
                                itemIds: combo.items.map((i) => i.id),
                                creator: 'CLOZIA AI',
                              },
                              true
                            );
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-[10.5px] font-medium cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Set for Today</span>
                        </button>

                        {combo.missingPiece && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onShopMissingPiece?.(combo.missingPiece.product);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#CFC7BB] text-[10.5px] font-medium text-[#231F1D] hover:bg-[#EFEAE1] cursor-pointer"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: combo.missingPiece.hex }}
                            />
                            <span>Shop the Missing Piece</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : (
              /* MODE: CHAT Q&A */
              <>
                <div className="px-4 py-2 bg-[#FAF7F2] border-b border-[#EAE6DF] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp.id}
                      type="button"
                      onClick={() => sendPrompt(qp.prompt)}
                      className="shrink-0 px-3 py-1.5 rounded-full bg-white border border-[#EAE6DF] text-[11px] font-medium text-[#231F1D] hover:bg-[#231F1D] hover:text-[#FBF9F5] hover:border-[#231F1D] transition-colors cursor-pointer"
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[90%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-[#231F1D] text-[#FBF9F5] rounded-br-sm'
                            : 'bg-white text-[#4A433D] border border-[#EAE6DF] rounded-bl-sm shadow-[0_2px_10px_rgba(35,31,29,0.03)]'
                        }`}
                      >
                        {msg.image && (
                          <StoredImage
                            src={msg.image}
                            bucket="private"
                            variant="thumb"
                            alt="Uploaded selfie"
                            className="w-36 h-44 object-cover rounded-xl mb-2 border border-white/20"
                          />
                        )}
                        <p>{renderBoldText(msg.text)}</p>

                        {msg.type === 'items' && msg.payload?.items?.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-[#F2EEE7]">
                            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                              {msg.payload.items.slice(0, 5).map((it) => (
                                <div
                                  key={it.id}
                                  className="shrink-0 w-20 rounded-xl overflow-hidden bg-[#FAF7F2] border border-[#EAE6DF]"
                                >
                                  <StoredImage
                                    src={it.image}
                                    variant="thumb"
                                    bucket="private"
                                    alt={it.name}
                                    className="w-full aspect-[3/4] object-cover"
                                  />
                                  <p className="text-[9px] font-medium text-[#231F1D] p-1 truncate">
                                    {it.name}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.type === 'outfit' && msg.payload?.items?.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-[#F2EEE7]">
                            <div className="grid grid-cols-3 gap-1.5">
                              {msg.payload.items.slice(0, 3).map((it) => (
                                <div
                                  key={it.id}
                                  className="rounded-xl overflow-hidden bg-[#F5F1EA] border border-[#EAE6DF]"
                                >
                                  <StoredImage
                                    src={it.image}
                                    variant="thumb"
                                    bucket="private"
                                    alt={it.name}
                                    className="w-full aspect-[3/4] object-cover"
                                  />
                                  <p className="text-[9.5px] font-medium text-[#231F1D] p-1 truncate">
                                    {it.subCategory || it.category}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.type === 'gaps' && msg.payload?.recommendations?.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-[#F2EEE7] space-y-2.5">
                            {msg.payload.recommendations.map(({ product, subCategory, reason }) => (
                              <div
                                key={product.id}
                                className="flex gap-2.5 p-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF]"
                              >
                                <StoredImage
                                  src={product.image}
                                  variant="thumb"
                                  bucket="public"
                                  alt={product.name}
                                  className="w-12 h-16 rounded-lg object-cover bg-[#F5F1EA] shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <span className="text-[9.5px] uppercase tracking-wider font-semibold text-[#A98652]">
                                    Gap: {subCategory}
                                  </span>
                                  <p className="text-xs font-medium text-[#231F1D] truncate">
                                    {product.name}
                                  </p>
                                  <p className="text-[10px] text-[#78716A] line-clamp-2 mt-0.5">
                                    {reason}
                                  </p>
                                  <div className="flex items-center gap-1.5 mt-1.5">
                                    <button
                                      type="button"
                                      onClick={() => actions.addToBag(product, product.sizes?.[0])}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#231F1D] text-[#FBF9F5] text-[10px] font-medium cursor-pointer"
                                    >
                                      <ShoppingBag className="w-2.5 h-2.5" />
                                      <span>Add · ₹{product.price.toLocaleString('en-IN')}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onClose();
                                        onOpenTryOn(product);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#EAE6DF] text-[#231F1D] text-[10px] font-medium cursor-pointer"
                                    >
                                      <Camera className="w-2.5 h-2.5" />
                                      <span>Try On</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {msg.type === 'trip' && msg.payload?.trip && (
                          <div className="mt-3 pt-3 border-t border-[#F2EEE7]">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onNavigatePacking();
                              }}
                              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-xs font-medium text-[#231F1D] hover:bg-[#EFEAE1] cursor-pointer"
                            >
                              <Luggage className="w-3.5 h-3.5 text-[#A98652]" />
                              <span>Open {msg.payload.trip.destination} Checklist</span>
                            </button>
                          </div>
                        )}

                        {msg.type === 'unworn' && msg.payload?.items?.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-[#F2EEE7] space-y-2">
                            {msg.payload.items.map((item) => {
                              const live = state.closet.find((c) => c.id === item.id) || item;
                              return (
                                <div
                                  key={item.id}
                                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF]"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <StoredImage
                                      src={live.image}
                                      variant="thumb"
                                      bucket="private"
                                      alt={live.name}
                                      className="w-9 h-11 rounded-lg object-cover bg-[#F5F1EA]"
                                    />
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-medium text-[#231F1D] truncate">
                                        {live.name}
                                      </p>
                                      <p className="text-[10px] text-[#8A8278]">
                                        0 wears · ₹{live.price.toLocaleString('en-IN')}
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => actions.toggleResaleListing(live.id)}
                                    className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium border cursor-pointer ${
                                      live.resaleListed
                                        ? 'bg-[#EEF3EC] text-[#455940] border-[#D5E0D1]'
                                        : 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                                    }`}
                                  >
                                    {live.resaleListed ? (
                                      <Check className="w-2.5 h-2.5" />
                                    ) : (
                                      <Tag className="w-2.5 h-2.5" />
                                    )}
                                    <span>{live.resaleListed ? 'Listed' : 'List Swap'}</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {msg.type === 'style-check-prompt' && (
                          <div className="mt-3 pt-3 border-t border-[#F2EEE7]">
                            <label className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium cursor-pointer hover:bg-[#3A332F]">
                              <Upload className="w-3.5 h-3.5" />
                              <span>Upload Mirror Selfie</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleStyleCheckUpload}
                              />
                            </label>
                          </div>
                        )}

                        {msg.type === 'style-check-result' && msg.payload && (
                          <div className="mt-3 pt-3 border-t border-[#F2EEE7] space-y-2.5">
                            <div className="grid grid-cols-2 gap-2">
                              <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-center">
                                <p className="font-editorial text-xl font-medium text-[#231F1D]">
                                  {msg.payload.colorScore}/100
                                </p>
                                <p className="text-[10px] text-[#8A8278] uppercase tracking-wider">
                                  Color Harmony
                                </p>
                              </div>
                              <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE6DF] text-center">
                                <p className="font-editorial text-xl font-medium text-[#231F1D]">
                                  {msg.payload.occasionScore}/100
                                </p>
                                <p className="text-[10px] text-[#8A8278] uppercase tracking-wider">
                                  Occasion Fit
                                </p>
                              </div>
                            </div>
                            {msg.payload.swapSuggestion && (
                              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#EEF3EC]/60 border border-[#D5E0D1]">
                                <StoredImage
                                  src={msg.payload.swapSuggestion.item.image}
                                  variant="thumb"
                                  bucket="private"
                                  alt={msg.payload.swapSuggestion.item.name}
                                  className="w-10 h-12 rounded-lg object-cover bg-[#F5F1EA]"
                                />
                                <p className="text-[11px] text-[#354631]">
                                  <strong className="font-semibold">Swap idea:</strong>{' '}
                                  {msg.payload.swapSuggestion.reason}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {thinking && (
                    <div className="flex items-center gap-1.5 text-xs text-[#8A8278] px-2">
                      <Sparkles className="w-3.5 h-3.5 animate-pulse text-[#A98652]" />
                      <span>
                        {hasLiveKey
                          ? 'Asking Gemini with live wardrobe...'
                          : 'Checking your live closet...'}
                      </span>
                    </div>
                  )}
                  <div ref={bottomRef} />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendPrompt(input);
                  }}
                  className="p-3 bg-white border-t border-[#EAE6DF] flex items-center gap-2"
                >
                  <label
                    className="w-9 h-9 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-[#6A635C] flex items-center justify-center cursor-pointer hover:text-[#231F1D]"
                    title="Upload mirror selfie for Style Check"
                  >
                    <Camera className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleStyleCheckUpload}
                    />
                  </label>
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask anything about your closet..."
                    className="flex-1 px-4 py-2.5 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-xs text-[#231F1D] placeholder:text-[#9E968D] focus:outline-none focus:border-[#231F1D]"
                  />
                  <button
                    type="submit"
                    className="w-9 h-9 rounded-full bg-[#231F1D] text-[#FBF9F5] flex items-center justify-center hover:bg-[#3A332F] cursor-pointer"
                    aria-label="Send message"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
