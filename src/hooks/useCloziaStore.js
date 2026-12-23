import { useState, useEffect, useCallback } from 'react';
import {
  INITIAL_CLOSET,
  INITIAL_LOOKS,
  INITIAL_POSTS,
  INITIAL_PROFILE,
  INITIAL_SHOP_PRODUCTS,
  INITIAL_TRIPS,
} from '../data/seedData';
import { INITIAL_TREND_SIGNALS } from '../data/trends2026';
import {
  DEFAULT_AI_MEMORY,
  bumpTrendMomentum,
  updateAiMemory,
} from '../services/cloziaAI';
import { deletePhoto, isStoredMediaUri } from '../services/storageService';
import { useCloziaAuth } from '../components/AuthGate';

const STORAGE_KEY = 'clozia_app_state_v1';
const getScopedStorageKey = (user) => user?.id ? `${STORAGE_KEY}:user:${user.id}` : `${STORAGE_KEY}:guest`;

export const DEFAULT_SHARE_SETTINGS = {
  scope: 'all', // 'all' | 'clean'
  hidePersonalDetails: false,
  allowSuggestions: true,
  allowBorrowRequests: true,
};

function hydrateClosetItem(item, idx = 0) {
  const defaultVis =
    item.visibility ||
    (idx % 5 === 4 ? 'Private' : idx % 3 === 1 ? 'Friends' : 'Public');
  const defaultBorrow =
    typeof item.openToBorrow === 'boolean'
      ? item.openToBorrow
      : ['Outerwear', 'Ethnic', 'Accessories'].includes(item.category) || idx % 4 === 0;
  const borrower =
    item.borrower !== undefined
      ? item.borrower
      : item.status === 'Lent Out'
      ? 'Rohan Kulkarni'
      : null;
  return {
    ...item,
    visibility: defaultVis,
    openToBorrow: defaultBorrow,
    borrower,
  };
}

function hydrateTrip(trip) {
  const defaultGoa = INITIAL_TRIPS[0];
  if (trip?.id === 'trip-goa' && !Array.isArray(trip.dayOutfits)) {
    return defaultGoa;
  }
  return {
    ...trip,
    items: (trip.items || []).map((it) => ({
      ...it,
      group:
        it.group ||
        (it.category === 'Footwear'
          ? 'Footwear'
          : it.category === 'Accessories'
          ? 'Accessories'
          : 'Clothing'),
      lastMinute: Boolean(it.lastMinute),
      returnChecked: Boolean(it.returnChecked),
    })),
    dayOutfits: trip.dayOutfits || [],
    missingEssentials: trip.missingEssentials || [],
  };
}

const getInitialState = (storageKey) => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) throw new Error('empty');
    const parsed = JSON.parse(raw);
    const rawCloset =
      Array.isArray(parsed.closet) && parsed.closet.length ? parsed.closet : INITIAL_CLOSET;
    const rawTrips =
      Array.isArray(parsed.trips) && parsed.trips.length ? parsed.trips : INITIAL_TRIPS;
    return {
      profile: { ...INITIAL_PROFILE, ...(parsed.profile || {}) },
      closet: rawCloset.map(hydrateClosetItem),
      looks: Array.isArray(parsed.looks) && parsed.looks.length ? parsed.looks : INITIAL_LOOKS,
      posts: Array.isArray(parsed.posts) && parsed.posts.length ? parsed.posts : INITIAL_POSTS,
      products:
        Array.isArray(parsed.products) && parsed.products.length
          ? parsed.products
          : INITIAL_SHOP_PRODUCTS,
      trips: rawTrips.map(hydrateTrip),
      bag: Array.isArray(parsed.bag) ? parsed.bag : [],
      todayLookId: parsed.todayLookId || 'look-1',
      aiMemory: parsed.aiMemory?.colors ? parsed.aiMemory : DEFAULT_AI_MEMORY,
      trendSignals: parsed.trendSignals?.colors ? parsed.trendSignals : INITIAL_TREND_SIGNALS,
      shareSettings: { ...DEFAULT_SHARE_SETTINGS, ...(parsed.shareSettings || {}) },
      borrowRequests: Array.isArray(parsed.borrowRequests) ? parsed.borrowRequests : [],
    };
  } catch {
    return {
      profile: INITIAL_PROFILE,
      closet: INITIAL_CLOSET.map(hydrateClosetItem),
      looks: INITIAL_LOOKS,
      posts: INITIAL_POSTS,
      products: INITIAL_SHOP_PRODUCTS,
      trips: INITIAL_TRIPS,
      bag: [],
      todayLookId: 'look-1',
      aiMemory: DEFAULT_AI_MEMORY,
      trendSignals: INITIAL_TREND_SIGNALS,
      shareSettings: DEFAULT_SHARE_SETTINGS,
      borrowRequests: [],
    };
  }
};

export function useCloziaStore() {
  const { user } = useCloziaAuth();
  const storageKey = getScopedStorageKey(user);
  const [state, setState] = useState(() => getInitialState(storageKey));
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }, [state, storageKey]);

  const showToast = useCallback((message, tone = 'dark') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const updateProfile = useCallback(
    (patch) => {
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...patch,
          sizes: patch.sizes ? { ...prev.profile.sizes, ...patch.sizes } : prev.profile.sizes,
        },
      }));
      showToast('Profile updated');
    },
    [showToast]
  );

  const addClosetItem = useCallback(
    (item) => {
      const newItem = {
        ...item,
        id: `c-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        wears: Number(item.wears || 0),
        wornThisWeek: false,
        status: item.status || 'Clean',
        addedAt: new Date().toISOString().slice(0, 10),
        resaleListed: false,
      };
      setState((prev) => ({ ...prev, closet: [newItem, ...prev.closet] }));
      showToast(`Added ${newItem.name} to Closet`);
      return newItem;
    },
    [showToast]
  );

  const updateItemStatus = useCallback(
    (itemId, status) => {
      setState((prev) => ({
        ...prev,
        closet: prev.closet.map((item) => (item.id === itemId ? { ...item, status } : item)),
      }));
      showToast(`Status set to ${status}`);
    },
    [showToast]
  );

  const toggleResaleListing = useCallback(
    (itemId) => {
      setState((prev) => ({
        ...prev,
        closet: prev.closet.map((item) =>
          item.id === itemId ? { ...item, resaleListed: !item.resaleListed } : item
        ),
      }));
      showToast('Updated Resale / Swap listing');
    },
    [showToast]
  );

  const incrementItemWear = useCallback((itemId) => {
    setState((prev) => ({
      ...prev,
      closet: prev.closet.map((item) =>
        item.id === itemId ? { ...item, wears: item.wears + 1, wornThisWeek: true } : item
      ),
    }));
  }, []);

  const deleteClosetItem = useCallback(
    (itemId) => {
      setState((prev) => {
        const target = prev.closet.find((i) => i.id === itemId);
        if (target?.image && isStoredMediaUri(target.image)) {
          deletePhoto(target.image, { bucket: 'private' }).catch(() => {});
        }
        return {
          ...prev,
          closet: prev.closet.filter((i) => i.id !== itemId),
        };
      });
      showToast('Removed piece from Closet');
    },
    [showToast]
  );

  const wearLook = useCallback(
    (lookId) => {
      setState((prev) => {
        const target = prev.looks.find((l) => l.id === lookId);
        if (!target) return prev;
        const itemSet = new Set(target.itemIds || []);
        const wornItems = prev.closet.filter((item) => itemSet.has(item.id));
        return {
          ...prev,
          looks: prev.looks.map((l) =>
            l.id === lookId ? { ...l, wornCount: (l.wornCount || 0) + 1 } : l
          ),
          closet: prev.closet.map((item) =>
            itemSet.has(item.id)
              ? { ...item, wears: item.wears + 1, wornThisWeek: true }
              : item
          ),
          aiMemory: updateAiMemory(prev.aiMemory, {
            type: 'wear',
            items: wornItems,
            occasion: target.occasion,
            aesthetic: prev.profile.tasteLevel,
          }),
        };
      });
      showToast('Look logged · CLOZIA AI learned your taste (+3)');
    },
    [showToast]
  );

  const toggleLookFavorite = useCallback((lookId) => {
    setState((prev) => {
      const target = prev.looks.find((l) => l.id === lookId);
      const turningOn = target && !target.favorite;
      const favItems = turningOn
        ? prev.closet.filter((i) => (target.itemIds || []).includes(i.id))
        : [];
      return {
        ...prev,
        looks: prev.looks.map((l) =>
          l.id === lookId ? { ...l, favorite: !l.favorite } : l
        ),
        aiMemory: turningOn
          ? updateAiMemory(prev.aiMemory, {
              type: 'like',
              items: favItems,
              occasion: target.occasion,
            })
          : prev.aiMemory,
      };
    });
  }, []);

  const deleteLook = useCallback(
    (lookId) => {
      setState((prev) => {
        const target = prev.looks.find((l) => l.id === lookId);
        if (target?.customImage && isStoredMediaUri(target.customImage)) {
          deletePhoto(target.customImage, { bucket: 'private' }).catch(() => {});
        }
        return {
          ...prev,
          looks: prev.looks.filter((l) => l.id !== lookId),
          todayLookId:
            prev.todayLookId === lookId
              ? prev.looks.find((l) => l.id !== lookId)?.id || ''
              : prev.todayLookId,
        };
      });
      showToast('Look deleted');
    },
    [showToast]
  );

  const addLook = useCallback(
    (look, setAsToday = false) => {
      const created = {
        id: `look-${Date.now()}`,
        title: look.title || 'New Look',
        subtitle: look.subtitle || 'Curated from your wardrobe.',
        occasion: look.occasion || 'Everyday',
        gender: look.gender || [state.profile.wardrobePreference],
        itemIds: look.itemIds || [],
        customImage: look.customImage || null,
        wornCount: 0,
        favorite: false,
        createdAt: new Date().toISOString().slice(0, 10),
        creator: look.creator || state.profile.name,
      };
      setState((prev) => ({
        ...prev,
        looks: [created, ...prev.looks],
        todayLookId: setAsToday ? created.id : prev.todayLookId,
      }));
      showToast(setAsToday ? `Styled "${created.title}" for Today` : `Saved "${created.title}" to My Looks`);
      return created;
    },
    [showToast, state.profile.name, state.profile.wardrobePreference]
  );

  const setTodayLookId = useCallback((lookId) => {
    setState((prev) => ({ ...prev, todayLookId: lookId }));
  }, []);

  // Community Posts
  const addPost = useCallback(
    (post) => {
      const created = {
        id: `post-${Date.now()}`,
        type: post.type || 'OOTD',
        author: state.profile.name,
        handle: state.profile.handle,
        city: state.profile.city,
        verified: state.profile.creatorMode,
        avatarInitials: state.profile.name
          .split(' ')
          .map((s) => s[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        title: post.title,
        caption: post.caption,
        image: post.image,
        stripImages: post.stripImages || [post.image],
        likes: 1,
        liked: true,
        saved: false,
        following: false,
        createdAt: 'Just now',
        comments: [],
        pins: post.pins || [],
      };
      setState((prev) => ({ ...prev, posts: [created, ...prev.posts] }));
      showToast('Published to Community Feed');
      return created;
    },
    [showToast, state.profile]
  );

  const togglePostLike = useCallback((postId) => {
    setState((prev) => {
      const target = prev.posts.find((p) => p.id === postId);
      const turningOn = target && !target.liked;
      const textBlob = target ? `${target.title} ${target.caption} ${target.type}` : '';
      return {
        ...prev,
        posts: prev.posts.map((p) =>
          p.id === postId
            ? { ...p, liked: !p.liked, likes: p.liked ? Math.max(0, p.likes - 1) : p.likes + 1 }
            : p
        ),
        aiMemory: turningOn
          ? updateAiMemory(prev.aiMemory, {
              type: 'like',
              items: (target.pins || []).map((pin) => ({
                subCategory: pin.subCategory,
                color: textBlob.toLowerCase().includes('ivory') ? 'Ivory' : 'Stone',
              })),
              aesthetic: target.type,
            })
          : prev.aiMemory,
        trendSignals: turningOn
          ? bumpTrendMomentum(prev.trendSignals, textBlob, 1)
          : prev.trendSignals,
      };
    });
  }, []);

  const togglePostSave = useCallback(
    (postId) => {
      setState((prev) => {
        const target = prev.posts.find((p) => p.id === postId);
        const turningOn = target && !target.saved;
        const textBlob = target ? `${target.title} ${target.caption} ${target.type}` : '';
        showToast(target?.saved ? 'Removed from Saved Posts' : 'Saved · Trends & AI updated (+2)');
        return {
          ...prev,
          posts: prev.posts.map((p) => (p.id === postId ? { ...p, saved: !p.saved } : p)),
          aiMemory: turningOn
            ? updateAiMemory(prev.aiMemory, {
                type: 'save',
                items: (target.pins || []).map((pin) => ({
                  subCategory: pin.subCategory,
                })),
                aesthetic: target.type,
              })
            : prev.aiMemory,
          trendSignals: turningOn
            ? bumpTrendMomentum(prev.trendSignals, textBlob, 1)
            : prev.trendSignals,
        };
      });
    },
    [showToast]
  );

  const togglePostFollow = useCallback((authorHandle) => {
    setState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) =>
        p.handle === authorHandle ? { ...p, following: !p.following } : p
      ),
    }));
  }, []);

  const addPostComment = useCallback(
    (postId, text) => {
      if (!text.trim()) return;
      setState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) =>
          p.id === postId
            ? {
                ...p,
                comments: [
                  ...p.comments,
                  { id: `cm-${Date.now()}`, author: prev.profile.name, text: text.trim() },
                ],
              }
            : p
        ),
      }));
    },
    []
  );

  // Shop / Marketplace & Bag
  const addProductToShop = useCallback(
    (product) => {
      const created = {
        ...product,
        id: `p-${Date.now()}`,
        verified: true,
        price: Number(product.price || 0),
      };
      setState((prev) => ({ ...prev, products: [created, ...prev.products] }));
      showToast(`Listed "${created.name}" on Marketplace`);
      return created;
    },
    [showToast]
  );

  const addToBag = useCallback(
    (product, size) => {
      const chosenSize = size || product.sizes?.[0] || 'M';
      setState((prev) => {
        const existing = prev.bag.find(
          (b) => b.productId === product.id && b.size === chosenSize
        );
        if (existing) {
          return {
            ...prev,
            bag: prev.bag.map((b) =>
              b.productId === product.id && b.size === chosenSize
                ? { ...b, qty: b.qty + 1 }
                : b
            ),
          };
        }
        return {
          ...prev,
          bag: [
            ...prev.bag,
            {
              key: `${product.id}-${chosenSize}`,
              productId: product.id,
              name: product.name,
              brand: product.brand,
              price: product.price,
              size: chosenSize,
              image: product.image,
              category: product.category,
              subCategory: product.subCategory,
              gender: product.gender,
              color: product.color,
              occasions: product.occasions || ['Everyday'],
              qty: 1,
            },
          ],
        };
      });
      showToast(`Added ${product.name} (${chosenSize}) to Bag`);
    },
    [showToast]
  );

  const updateBagQty = useCallback((key, delta) => {
    setState((prev) => ({
      ...prev,
      bag: prev.bag
        .map((b) => (b.key === key ? { ...b, qty: b.qty + delta } : b))
        .filter((b) => b.qty > 0),
    }));
  }, []);

  const checkoutBag = useCallback(
    (autoAddToCloset = true) => {
      setState((prev) => {
        const additions = autoAddToCloset
          ? prev.bag.map((b, idx) => ({
              id: `c-shop-${Date.now()}-${idx}`,
              name: b.name,
              brand: b.brand,
              category: b.category,
              subCategory: b.subCategory,
              gender: b.gender || ['men', 'women'],
              color: b.color || 'Ivory',
              size: b.size,
              price: b.price,
              wears: 0,
              wornThisWeek: false,
              status: 'Clean',
              occasions: b.occasions || ['Everyday'],
              image: b.image,
              addedAt: new Date().toISOString().slice(0, 10),
              resaleListed: false,
            }))
          : [];
        return {
          ...prev,
          closet: [...additions, ...prev.closet],
          bag: [],
        };
      });
      showToast(
        autoAddToCloset
          ? 'Order placed & added to your Closet'
          : 'Order confirmed'
      );
    },
    [showToast]
  );

  // Packing Trips
  const addTrip = useCallback(
    (trip) => {
      setState((prev) => ({ ...prev, trips: [trip, ...prev.trips] }));
      showToast(`Created ${trip.destination} packing checklist`);
    },
    [showToast]
  );

  const toggleTripItem = useCallback((tripId, itemId) => {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === tripId
          ? {
              ...t,
              items: t.items.map((it) =>
                it.id === itemId ? { ...it, packed: !it.packed } : it
              ),
            }
          : t
      ),
    }));
  }, []);

  const addTripItem = useCallback((tripId, label, group = 'Clothing', lastMinute = false) => {
    if (!label.trim()) return;
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === tripId
          ? {
              ...t,
              items: [
                ...t.items,
                {
                  id: `ti-${Date.now()}`,
                  label: label.trim(),
                  group,
                  packed: false,
                  lastMinute,
                  returnChecked: false,
                },
              ],
            }
          : t
      ),
    }));
  }, []);

  const toggleTripItemLastMinute = useCallback((tripId, itemId) => {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === tripId
          ? {
              ...t,
              items: t.items.map((it) =>
                it.id === itemId ? { ...it, lastMinute: !it.lastMinute } : it
              ),
            }
          : t
      ),
    }));
  }, []);

  const toggleTripItemReturnCheck = useCallback((tripId, itemId) => {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === tripId
          ? {
              ...t,
              items: t.items.map((it) =>
                it.id === itemId ? { ...it, returnChecked: !it.returnChecked } : it
              ),
            }
          : t
      ),
    }));
  }, []);

  const addMissingEssentialToTrip = useCallback(
    (tripId, missingItem) => {
      setState((prev) => ({
        ...prev,
        trips: prev.trips.map((t) =>
          t.id === tripId
            ? {
                ...t,
                items: [
                  ...t.items,
                  {
                    id: `ti-${Date.now()}-${Math.floor(Math.random() * 100)}`,
                    label: missingItem.label,
                    group: missingItem.group || 'Essentials / Toiletries',
                    packed: false,
                    lastMinute: true,
                    returnChecked: false,
                  },
                ],
                missingEssentials: (t.missingEssentials || []).filter(
                  (m) => m.id !== missingItem.id
                ),
              }
            : t
        ),
      }));
      showToast(`Added "${missingItem.label}" to checklist`);
    },
    [showToast]
  );

  const deleteTrip = useCallback(
    (tripId) => {
      setState((prev) => ({ ...prev, trips: prev.trips.filter((t) => t.id !== tripId) }));
      showToast('Trip removed');
    },
    [showToast]
  );

  // Shareable Closet & Borrow Workflow
  const updateItemVisibility = useCallback(
    (itemId, visibility) => {
      setState((prev) => ({
        ...prev,
        closet: prev.closet.map((item) =>
          item.id === itemId ? { ...item, visibility } : item
        ),
      }));
      showToast(`Visibility set to ${visibility}`);
    },
    [showToast]
  );

  const toggleItemOpenToBorrow = useCallback(
    (itemId) => {
      setState((prev) => ({
        ...prev,
        closet: prev.closet.map((item) =>
          item.id === itemId ? { ...item, openToBorrow: !item.openToBorrow } : item
        ),
      }));
      showToast('Updated borrow availability');
    },
    [showToast]
  );

  const updateShareSettings = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      shareSettings: { ...prev.shareSettings, ...patch },
    }));
  }, []);

  const createBorrowRequest = useCallback(
    ({ item, borrowerName, note = '' }) => {
      const req = {
        id: `br-${Date.now()}`,
        itemId: item.id,
        itemName: item.name,
        itemImage: item.image,
        borrowerName: borrowerName?.trim() || 'A friend',
        note: note.trim(),
        status: 'pending',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        borrowRequests: [req, ...prev.borrowRequests],
      }));
      showToast(`Borrow request sent for ${item.name}`);
      return req;
    },
    [showToast]
  );

  const approveBorrowRequest = useCallback(
    (reqId) => {
      setState((prev) => {
        const req = prev.borrowRequests.find((r) => r.id === reqId);
        if (!req) return prev;
        return {
          ...prev,
          borrowRequests: prev.borrowRequests.map((r) =>
            r.id === reqId ? { ...r, status: 'approved' } : r
          ),
          closet: prev.closet.map((it) =>
            it.id === req.itemId
              ? { ...it, status: 'Lent Out', borrower: req.borrowerName }
              : it
          ),
        };
      });
      showToast('Approved — marked as Lent Out');
    },
    [showToast]
  );

  const declineBorrowRequest = useCallback(
    (reqId) => {
      setState((prev) => ({
        ...prev,
        borrowRequests: prev.borrowRequests.map((r) =>
          r.id === reqId ? { ...r, status: 'declined' } : r
        ),
      }));
      showToast('Borrow request declined');
    },
    [showToast]
  );

  // Self-Learning AI Memory actions
  const logTryOn = useCallback((item) => {
    if (!item) return;
    setState((prev) => ({
      ...prev,
      aiMemory: updateAiMemory(prev.aiMemory, {
        type: 'tryOn',
        items: [item],
      }),
    }));
  }, []);

  const logLookRefresh = useCallback((items = [], occasion) => {
    setState((prev) => ({
      ...prev,
      aiMemory: updateAiMemory(prev.aiMemory, {
        type: 'refresh',
        items,
        occasion,
      }),
    }));
  }, []);

  const logLookDislike = useCallback(
    (items = [], occasion) => {
      setState((prev) => ({
        ...prev,
        aiMemory: updateAiMemory(prev.aiMemory, {
          type: 'dislike',
          items,
          occasion,
        }),
      }));
      showToast('Noted — avoiding similar pairings (-3)');
    },
    [showToast]
  );

  const resetAiMemory = useCallback(() => {
    setState((prev) => ({
      ...prev,
      aiMemory: {
        colors: {},
        categories: {},
        occasions: {},
        silhouettes: {},
        pairings: {},
        aesthetics: {},
        events: 0,
        lastUpdated: new Date().toISOString().slice(0, 10),
      },
      trendSignals: INITIAL_TREND_SIGNALS,
    }));
    showToast('AI Memory reset to neutral');
  }, [showToast]);

  const exportBackupJson = useCallback(() => {
    try {
      const payload = {
        app: 'CLOZIA — Smart Wardrobe & Style OS',
        exportedAt: new Date().toISOString(),
        schemaVersion: 1,
        data: state,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `clozia-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Exported clozia-backup-${stamp}.json`);
    } catch {
      showToast('Could not export backup');
    }
  }, [state, showToast]);

  return {
    state,
    toast,
    showToast,
    actions: {
      updateProfile,
      addClosetItem,
      updateItemStatus,
      toggleResaleListing,
      incrementItemWear,
      deleteClosetItem,
      updateItemVisibility,
      toggleItemOpenToBorrow,
      updateShareSettings,
      createBorrowRequest,
      approveBorrowRequest,
      declineBorrowRequest,
      wearLook,
      toggleLookFavorite,
      deleteLook,
      addLook,
      setTodayLookId,
      addPost,
      togglePostLike,
      togglePostSave,
      togglePostFollow,
      addPostComment,
      addProductToShop,
      addToBag,
      updateBagQty,
      checkoutBag,
      addTrip,
      toggleTripItem,
      addTripItem,
      toggleTripItemLastMinute,
      toggleTripItemReturnCheck,
      addMissingEssentialToTrip,
      deleteTrip,
      logTryOn,
      logLookRefresh,
      logLookDislike,
      resetAiMemory,
      exportBackupJson,
    },
  };
}
