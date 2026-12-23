import { useState } from 'react';
import { useCloziaStore } from './hooks/useCloziaStore';
import AuthGate, { useCloziaAuth } from './components/AuthGate';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import TodayTab from './components/TodayTab';
import ClosetTab from './components/ClosetTab';
import FeedTab from './components/FeedTab';
import ShopTab from './components/ShopTab';
import YouTab from './components/YouTab';
import CloziaAIDrawer from './components/CloziaAIDrawer';
import TryOnStudioModal from './components/TryOnStudioModal';
import AddPieceModal from './components/AddPieceModal';
import AddPostModal from './components/AddPostModal';
import ShoppingBagDrawer from './components/ShoppingBagDrawer';
import ShareClosetModal from './components/ShareClosetModal';
import SharedClosetPreviewModal from './components/SharedClosetPreviewModal';
import TripPlannerModal from './components/TripPlannerModal';
import CreatorClosetModal from './components/CreatorClosetModal';

function AppContent() {
  const { user, guest, signOut } = useCloziaAuth();
  const { state, toast, showToast, actions } = useCloziaStore();

  const [activeTab, setActiveTab] = useState('today');
  const [activeOccasion, setActiveOccasion] = useState('Work');
  const [youInitialSection, setYouInitialSection] = useState('overview');

  // Overlays & modals
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState('');
  const [aiInitialMode, setAiInitialMode] = useState('chat');
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [tryOnItem, setTryOnItem] = useState(null);
  const [addPieceOpen, setAddPieceOpen] = useState(false);
  const [addPostOpen, setAddPostOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [sharePreviewOpen, setSharePreviewOpen] = useState(false);
  const [tripWizardOpen, setTripWizardOpen] = useState(false);
  const [creatorPinInfo, setCreatorPinInfo] = useState(null);
  const [highlightedProductId, setHighlightedProductId] = useState(null);

  const openShareWithPreset = (preset = {}) => {
    actions.updateShareSettings(preset);
    setShareOpen(true);
  };

  const handleShopSimilar = (query) => {
    const match = state.products.find((p) =>
      `${p.name} ${p.subCategory} ${p.category}`.toLowerCase().includes((query || '').toLowerCase())
    );
    if (match) setHighlightedProductId(match.id);
    setActiveTab('shop');
    showToast(match ? `Highlighted ${match.name} in Shop` : 'Opened Shop marketplace');
    setTimeout(() => setHighlightedProductId(null), 4000);
  };

  const bagCount = state.bag.reduce((sum, b) => sum + b.qty, 0);

  const openAIWithPrompt = (prompt = '') => {
    setAiInitialMode('chat');
    setAiInitialPrompt(prompt);
    setAiOpen(true);
  };

  const openAICombos = () => {
    setAiInitialPrompt('');
    setAiInitialMode('combos');
    setAiOpen(true);
  };

  const openTryOn = (item = null) => {
    if (item) actions.logTryOn(item);
    setTryOnItem(item);
    setTryOnOpen(true);
  };

  const handleShopMissingPiece = (product) => {
    if (!product) return;
    setHighlightedProductId(product.id);
    setActiveTab('shop');
    showToast(`Highlighted ${product.name} in Shop`);
    setTimeout(() => setHighlightedProductId(null), 4500);
  };

  const handlePinClick = (pin, post) => {
    if (pin.targetType === 'shop' && pin.targetId) {
      setHighlightedProductId(pin.targetId);
      setActiveTab('shop');
      showToast(`Opened ${pin.label} in Shop`);
      setTimeout(() => setHighlightedProductId(null), 4000);
    } else {
      setCreatorPinInfo({
        pin,
        post,
        image: post.stripImages?.[1] || post.image,
      });
    }
  };

  const handleRefreshTodayLook = (generated) => {
    actions.addLook(
      {
        title: generated.title,
        subtitle: generated.subtitle,
        occasion: generated.occasion,
        itemIds: generated.items.map((i) => i.id),
        creator: 'CLOZIA Edit',
      },
      true
    );
  };

  const handleRemixLook = (source) => {
    actions.addLook(
      {
        title: `Remix: ${source.title}`,
        subtitle: `Remixed with your ${state.profile.wardrobePreference} capsule.`,
        occasion: source.occasion || 'Everyday',
        itemIds: source.itemIds || state.closet.slice(0, 3).map((i) => i.id),
        customImage: source.image || null,
        creator: state.profile.name,
      },
      false
    );
  };

  return (
    <div className="min-h-screen bg-editorial-paper text-[#231F1D] flex flex-col">
      <Header
        onSignOut={signOut}
        accountLabel={user?.email || (guest ? 'Guest' : '')}
        bagCount={bagCount}
        onOpenBag={() => setBagOpen(true)}
        onOpenShare={() => setShareOpen(true)}
        wardrobePreference={state.profile.wardrobePreference}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-28">
        {activeTab === 'today' && (
          <TodayTab
            profile={state.profile}
            closet={state.closet}
            looks={state.looks}
            todayLookId={state.todayLookId}
            activeOccasion={activeOccasion}
            trendSignals={state.trendSignals}
            onChangeOccasion={setActiveOccasion}
            onWearLook={actions.wearLook}
            onRefreshTodayLook={handleRefreshTodayLook}
            onLogRefresh={actions.logLookRefresh}
            onLogDislike={actions.logLookDislike}
            onOpenAddPiece={() => setAddPieceOpen(true)}
            onOpenPacking={() => {
              setYouInitialSection('packing');
              setActiveTab('you');
            }}
            onRemixCreatorLook={() => setActiveTab('feed')}
            onOpenAI={openAIWithPrompt}
            onOpenCombos={openAICombos}
          />
        )}

        {activeTab === 'closet' && (
          <ClosetTab
            closet={state.closet}
            profile={state.profile}
            onOpenAddPiece={() => setAddPieceOpen(true)}
            onOpenTryOn={openTryOn}
            onOpenShare={() => setShareOpen(true)}
            onAddQuickPiece={(q) =>
              actions.addClosetItem({
                ...q,
                size: state.profile.sizes.top,
                status: 'Clean',
              })
            }
            onUpdateStatus={actions.updateItemStatus}
            onUpdateVisibility={actions.updateItemVisibility}
            onToggleOpenToBorrow={actions.toggleItemOpenToBorrow}
            onDeleteItem={actions.deleteClosetItem}
            onToggleResale={actions.toggleResaleListing}
          />
        )}

        {activeTab === 'feed' && (
          <FeedTab
            posts={state.posts}
            looks={state.looks}
            closet={state.closet}
            onOpenAddPost={() => setAddPostOpen(true)}
            onToggleLike={actions.togglePostLike}
            onToggleSave={actions.togglePostSave}
            onToggleFollow={actions.togglePostFollow}
            onAddComment={actions.addPostComment}
            onPinClick={handlePinClick}
            onWearLook={actions.wearLook}
            onToggleLookFavorite={actions.toggleLookFavorite}
            onDeleteLook={actions.deleteLook}
            onRemixLook={handleRemixLook}
          />
        )}

        {activeTab === 'shop' && (
          <ShopTab
            products={state.products}
            closet={state.closet}
            profile={state.profile}
            bagCount={bagCount}
            highlightedProductId={highlightedProductId}
            onAddToBag={actions.addToBag}
            onTryOnProduct={openTryOn}
            onOpenBag={() => setBagOpen(true)}
          />
        )}

        {activeTab === 'you' && (
          <YouTab
            key={youInitialSection}
            profile={state.profile}
            closet={state.closet}
            posts={state.posts}
            trips={state.trips}
            aiMemory={state.aiMemory}
            onResetAiMemory={actions.resetAiMemory}
            onExportBackup={actions.exportBackupJson}
            initialSection={youInitialSection}
            onUpdateProfile={actions.updateProfile}
            onToggleTripItem={actions.toggleTripItem}
            onToggleTripLastMinute={actions.toggleTripItemLastMinute}
            onToggleTripReturnCheck={actions.toggleTripItemReturnCheck}
            onAddMissingEssential={actions.addMissingEssentialToTrip}
            onAddTripItem={actions.addTripItem}
            onOpenTripWizard={() => setTripWizardOpen(true)}
            onShopSimilar={handleShopSimilar}
            onDeleteTrip={actions.deleteTrip}
            onToggleResale={actions.toggleResaleListing}
            onAddProductToShop={actions.addProductToShop}
            onOpenShare={() => setShareOpen(true)}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={(tab) => {
          if (tab !== 'you') setYouInitialSection('overview');
          setActiveTab(tab);
        }}
      />

      {/* Persistent Floating CLOZIA AI Assistant */}
      <CloziaAIDrawer
        isOpen={aiOpen}
        onOpen={() => {
          setAiInitialMode('chat');
          setAiOpen(true);
        }}
        onClose={() => setAiOpen(false)}
        initialPrompt={aiInitialPrompt}
        initialMode={aiInitialMode}
        onClearInitialPrompt={() => setAiInitialPrompt('')}
        state={{ ...state, activeOccasion }}
        actions={{ ...actions, showToast, openShareWithPreset }}
        onOpenTryOn={openTryOn}
        onShopMissingPiece={handleShopMissingPiece}
        onNavigatePacking={() => {
          setYouInitialSection('packing');
          setActiveTab('you');
        }}
      />

      {/* Interactive Photo Try-On Studio */}
      <TryOnStudioModal
        isOpen={tryOnOpen}
        onClose={() => setTryOnOpen(false)}
        closet={state.closet}
        products={state.products}
        profile={state.profile}
        initialItem={tryOnItem}
        onSaveLook={(look) => actions.addLook(look, false)}
        onPostToFeed={actions.addPost}
      />

      {/* Modals & Drawers */}
      <AddPieceModal
        isOpen={addPieceOpen}
        onClose={() => setAddPieceOpen(false)}
        profile={state.profile}
        onAddPiece={actions.addClosetItem}
      />

      <AddPostModal
        isOpen={addPostOpen}
        onClose={() => setAddPostOpen(false)}
        closet={state.closet}
        products={state.products}
        profile={state.profile}
        onPublish={actions.addPost}
      />

      <ShoppingBagDrawer
        isOpen={bagOpen}
        onClose={() => setBagOpen(false)}
        bag={state.bag}
        onUpdateQty={actions.updateBagQty}
        onCheckout={actions.checkoutBag}
      />

      <ShareClosetModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        profile={state.profile}
        closet={state.closet}
        shareSettings={state.shareSettings}
        borrowRequests={state.borrowRequests}
        onUpdateShareSettings={actions.updateShareSettings}
        onOpenPreview={() => setSharePreviewOpen(true)}
        onApproveBorrow={actions.approveBorrowRequest}
        onDeclineBorrow={actions.declineBorrowRequest}
      />

      <SharedClosetPreviewModal
        isOpen={sharePreviewOpen}
        onClose={() => setSharePreviewOpen(false)}
        profile={state.profile}
        closet={state.closet}
        shareSettings={state.shareSettings}
        onSendOutfitSuggestion={(look) => actions.addLook(look, false)}
        onRequestBorrow={actions.createBorrowRequest}
      />

      <TripPlannerModal
        isOpen={tripWizardOpen}
        onClose={() => setTripWizardOpen(false)}
        closet={state.closet}
        profile={state.profile}
        onCreateTrip={(trip) => {
          actions.addTrip(trip);
          setYouInitialSection('packing');
          setActiveTab('you');
        }}
      />

      <CreatorClosetModal
        pinInfo={creatorPinInfo}
        onClose={() => setCreatorPinInfo(null)}
        onTryOn={openTryOn}
      />

      {/* Subtle Editorial Toast */}
      {toast && (
        <div
          key={toast.id}
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium shadow-lg animate-fade-up pointer-events-none"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}


export default function App() { return <AuthGate><AppContent /></AuthGate>; }
