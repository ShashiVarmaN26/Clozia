import { useState } from 'react';
import {
  Heart,
  MessageCircle,
  Bookmark,
  BadgeCheck,
  Plus,
  Send,
  Trash2,
  Shuffle,
  Check,
  Tag,
} from 'lucide-react';
import { OCCASIONS } from '../data/categories';
import StoredImage from './StoredImage';

const POST_TYPES = ['All', 'OOTD', 'Designs', 'Style Ideas', 'Guidance'];

export default function FeedTab({
  posts,
  looks,
  closet,
  onOpenAddPost,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onAddComment,
  onPinClick,
  onWearLook,
  onToggleLookFavorite,
  onDeleteLook,
  onRemixLook,
}) {
  const [subTab, setSubTab] = useState('community'); // 'community' | 'looks'
  const [postFilter, setPostFilter] = useState('All');
  const [lookOccasion, setLookOccasion] = useState('All');
  const [commentInputs, setCommentInputs] = useState({});
  const [openCommentsId, setOpenCommentsId] = useState(null);
  const [activePinPostId, setActivePinPostId] = useState('post-1');

  const filteredPosts =
    postFilter === 'All' ? posts : posts.filter((p) => p.type === postFilter);

  const filteredLooks =
    lookOccasion === 'All' ? looks : looks.filter((l) => l.occasion === lookOccasion);

  const handleCommentSubmit = (postId) => {
    const val = commentInputs[postId];
    if (!val?.trim()) return;
    onAddComment(postId, val);
    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header + Sub-tabs */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#8A8278]">
            Editorial Journal & Archive
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#231F1D] mt-1">
            Feed
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-full bg-[#EFEAE1] border border-[#E3DDD2]">
            <button
              type="button"
              onClick={() => setSubTab('community')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                subTab === 'community'
                  ? 'bg-white text-[#231F1D] shadow-xs'
                  : 'text-[#6F675E] hover:text-[#231F1D]'
              }`}
            >
              Community
            </button>
            <button
              type="button"
              onClick={() => setSubTab('looks')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                subTab === 'looks'
                  ? 'bg-white text-[#231F1D] shadow-xs'
                  : 'text-[#6F675E] hover:text-[#231F1D]'
              }`}
            >
              My Looks ({looks.length})
            </button>
          </div>
          {subTab === 'community' && (
            <button
              type="button"
              onClick={onOpenAddPost}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Post</span>
            </button>
          )}
        </div>
      </section>

      {/* COMMUNITY SUB-TAB */}
      {subTab === 'community' ? (
        <>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {POST_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setPostFilter(type)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  postFilter === type
                    ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                    : 'bg-white text-[#655D55] border-[#EAE6DF] hover:border-[#CFC7BB]'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="space-y-5 pb-4 max-w-2xl mx-auto">
            {filteredPosts.map((post) => {
              const showPins = activePinPostId === post.id;
              const commentsOpen = openCommentsId === post.id;
              const strip = post.stripImages?.length >= 2 ? post.stripImages : [post.image];

              return (
                <article
                  key={post.id}
                  className="bg-white rounded-[26px] border border-[#EAE6DF] overflow-hidden shadow-[0_6px_24px_rgba(35,31,29,0.03)]"
                >
                  {/* Author bar */}
                  <div className="px-5 py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium flex items-center justify-center shrink-0">
                        {post.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-sm font-medium text-[#231F1D] truncate">
                            {post.author}
                          </span>
                          {post.verified && (
                            <BadgeCheck className="w-3.5 h-3.5 text-[#A98652] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-[#8A8278] truncate">
                          {post.handle} · {post.city} · {post.createdAt}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-[#F5F1EA] text-[#78716A] border border-[#EAE6DF]">
                        {post.type}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleFollow(post.handle)}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                          post.following
                            ? 'bg-[#F3EFE8] text-[#231F1D] border-[#CFC7BB]'
                            : 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                        }`}
                      >
                        {post.following ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  </div>

                  {/* Interactive editorial collage with tappable garment pins */}
                  <div
                    className="relative bg-[#FAF7F2] px-4 py-4 cursor-pointer"
                    onClick={() => setActivePinPostId(showPins ? null : post.id)}
                  >
                    <div
                      className={`grid gap-2.5 ${
                        strip.length === 1
                          ? 'grid-cols-1 max-w-sm mx-auto'
                          : strip.length === 2
                          ? 'grid-cols-2'
                          : 'grid-cols-3'
                      }`}
                    >
                      {strip.slice(0, 3).map((src, i) => (
                        <div
                          key={`${post.id}-img-${i}`}
                          className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#F5F1EA] border border-[#EAE6DF]"
                        >
                          <StoredImage src={src} variant="full" bucket="public" alt={post.title} className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </div>

                    {/* Garment Pins */}
                    {showPins &&
                      (post.pins || []).map((pin) => (
                        <button
                          key={pin.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPinClick(pin, post);
                          }}
                          style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#231F1D]/92 text-[#FBF9F5] text-[10.5px] font-medium shadow-md hover:scale-105 transition-transform cursor-pointer backdrop-blur-xs"
                        >
                          <Tag className="w-2.5 h-2.5 text-[#E8C58E]" />
                          <span className="whitespace-nowrap">{pin.label}</span>
                        </button>
                      ))}

                    {(post.pins || []).length > 0 && (
                      <span className="absolute bottom-2.5 right-5 px-2.5 py-1 rounded-full bg-white/90 border border-[#EAE6DF] text-[10px] font-medium text-[#231F1D]">
                        {showPins ? 'Tap pins to shop' : `View ${post.pins.length} pins`}
                      </span>
                    )}
                  </div>

                  {/* Body & Actions */}
                  <div className="p-5 space-y-3">
                    <div>
                      <h2 className="font-editorial text-xl font-medium text-[#231F1D]">
                        {post.title}
                      </h2>
                      <p className="text-sm text-[#615952] leading-relaxed mt-1">
                        {post.caption}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#F2EEE7]">
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => onToggleLike(post.id)}
                          className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                            post.liked ? 'text-[#C83E37]' : 'text-[#6A635C] hover:text-[#231F1D]'
                          }`}
                        >
                          <Heart className="w-4 h-4" fill={post.liked ? 'currentColor' : 'none'} />
                          <span>{post.likes}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setOpenCommentsId(commentsOpen ? null : post.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6A635C] hover:text-[#231F1D] cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>{post.comments.length}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onRemixLook(post)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6A635C] hover:text-[#231F1D] cursor-pointer"
                        >
                          <Shuffle className="w-3.5 h-3.5" />
                          <span>Remix</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleSave(post.id)}
                        className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer transition-colors ${
                          post.saved ? 'text-[#231F1D]' : 'text-[#8A8278] hover:text-[#231F1D]'
                        }`}
                        aria-label="Save post"
                      >
                        <Bookmark className="w-4 h-4" fill={post.saved ? 'currentColor' : 'none'} />
                      </button>
                    </div>

                    {commentsOpen && (
                      <div className="pt-3 border-t border-[#F2EEE7] space-y-2.5 animate-fade-up">
                        {post.comments.map((cm) => (
                          <p key={cm.id} className="text-xs text-[#544C45]">
                            <span className="font-semibold text-[#231F1D] mr-1.5">{cm.author}</span>
                            {cm.text}
                          </p>
                        ))}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={commentInputs[post.id] || ''}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            onKeyDown={(e) => e.key === 'Enter' && handleCommentSubmit(post.id)}
                            placeholder="Add a thoughtful comment..."
                            className="flex-1 px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[#EAE6DF] text-xs focus:outline-none focus:border-[#231F1D]"
                          />
                          <button
                            type="button"
                            onClick={() => handleCommentSubmit(post.id)}
                            className="w-8 h-8 rounded-full bg-[#231F1D] text-[#FBF9F5] flex items-center justify-center cursor-pointer"
                            aria-label="Send comment"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : (
        /* MY LOOKS SUB-TAB */
        <>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {['All', ...OCCASIONS].map((occ) => (
              <button
                key={occ}
                type="button"
                onClick={() => setLookOccasion(occ)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  lookOccasion === occ
                    ? 'bg-[#231F1D] text-[#FBF9F5] border-[#231F1D]'
                    : 'bg-white text-[#655D55] border-[#EAE6DF] hover:border-[#CFC7BB]'
                }`}
              >
                {occ}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4">
            {filteredLooks.map((look) => {
              const items = (look.itemIds || [])
                .map((id) => closet.find((c) => c.id === id))
                .filter(Boolean);
              return (
                <article
                  key={look.id}
                  className="bg-white rounded-[24px] border border-[#EAE6DF] overflow-hidden flex flex-col shadow-[0_4px_18px_rgba(35,31,29,0.03)]"
                >
                  <div className="p-4 flex items-start justify-between gap-2 border-b border-[#F2EEE7]">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A98652]">
                        {look.occasion}
                      </span>
                      <h3 className="font-editorial text-xl font-medium text-[#231F1D] mt-0.5">
                        {look.title}
                      </h3>
                      <p className="text-xs text-[#78716A] mt-0.5">{look.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleLookFavorite(look.id)}
                      className={`p-2 rounded-full border border-[#EAE6DF] cursor-pointer transition-colors ${
                        look.favorite ? 'text-[#C83E37] bg-[#FDF5F4]' : 'text-[#9A9288]'
                      }`}
                      aria-label="Favorite look"
                    >
                      <Heart className="w-4 h-4" fill={look.favorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  {look.customImage ? (
                    <div className="aspect-[4/3] bg-[#F5F1EA] overflow-hidden">
                      <StoredImage src={look.customImage} variant="full" bucket="private" alt={look.title} className="w-full h-full object-contain" />
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 p-3 bg-[#FAF7F2]">
                      {(items.length ? items.slice(0, 3) : closet.slice(0, 3)).map((it) => (
                        <div
                          key={it.id}
                          className="aspect-[3/4] rounded-xl overflow-hidden bg-[#F5F1EA] border border-[#EAE6DF]"
                        >
                          <StoredImage src={it.image} variant="thumb" bucket="private" alt={it.name} className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="p-4 flex items-center justify-between gap-2 mt-auto">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onWearLook(look.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#231F1D] text-[#FBF9F5] text-xs font-medium hover:bg-[#3A332F] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Wore it ({look.wornCount || 0})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemixLook(look)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-[#EAE6DF] text-xs font-medium text-[#231F1D] hover:bg-[#FAF7F2] cursor-pointer"
                      >
                        <Shuffle className="w-3 h-3" />
                        <span>Remix</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteLook(look.id)}
                      className="p-2 rounded-full text-[#9A9288] hover:text-[#C83E37] cursor-pointer"
                      aria-label="Delete look"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
