/**
 * CLOZIA Media Storage Service Adapter
 * --------------------------------------------------------------------------
 * Local prototype implementation backed by IndexedDB + client-side WebP
 * compression, dual-size resizing (max 1080px full + 320px thumbnail),
 * and automatic client-side studio background removal (edge BFS flood-fill
 * with soft edge feathering).
 *
 * Heavy image bytes NEVER enter localStorage — only tiny URI pointers
 * (`idb://private/<id>` or `idb://public/<id>`) are persisted in app state.
 *
 * Drop-in Cloud / AI Upgrade Paths:
 *   1. Cloud storage: replace IndexedDB methods with Cloudflare R2 or
 *      `supabase.storage.from(bucket)` keeping uploadPhoto / getPhotoUrl /
 *      deletePhoto / getStorageStats unchanged.
 *   2. Complex real-world photo cutouts: replace the body of
 *      `removeBackground()` with `@imgly/background-removal` or a cloud API.
 */

const DB_NAME = 'clozia_media_db';
const DB_VERSION = 1;
const BUCKETS = ['private', 'public'];

const FULL_MAX_PX = 1080;
const THUMB_MAX_PX = 320;
const FULL_QUALITY = 0.84;
const THUMB_QUALITY = 0.8;

const URI_PREFIX = 'idb://';

const urlCache = new Map();
const cutoutCache = new Map();
const listeners = new Set();

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore subscriber errors
    }
  });
}

export function subscribeStorageChanges(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isStoredMediaUri(value) {
  return typeof value === 'string' && value.startsWith(URI_PREFIX);
}

export function parseMediaUri(uriOrId, fallbackBucket = 'private') {
  if (!uriOrId) return null;
  if (typeof uriOrId === 'string' && uriOrId.startsWith(URI_PREFIX)) {
    const rest = uriOrId.slice(URI_PREFIX.length);
    const slashIdx = rest.indexOf('/');
    if (slashIdx === -1) return { bucket: fallbackBucket, id: rest };
    const bucket = rest.slice(0, slashIdx);
    const id = rest.slice(slashIdx + 1);
    return {
      bucket: BUCKETS.includes(bucket) ? bucket : fallbackBucket,
      id,
    };
  }
  return { bucket: fallbackBucket, id: uriOrId };
}

export function buildMediaUri(bucket, id) {
  const safeBucket = BUCKETS.includes(bucket) ? bucket : 'private';
  return `${URI_PREFIX}${safeBucket}/${id}`;
}

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ---------------------------------------------------------------------------
// IndexedDB Core
// ---------------------------------------------------------------------------
let dbPromise = null;

function openMediaDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      BUCKETS.forEach((bucket) => {
        if (!db.objectStoreNames.contains(bucket)) {
          db.createObjectStore(bucket, { keyPath: 'id' });
        }
      });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open media DB'));
  });
  return dbPromise;
}

async function idbPut(bucket, record) {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(bucket, 'readwrite');
    tx.objectStore(bucket).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGet(bucket, id) {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(bucket, 'readonly');
    const req = tx.objectStore(bucket).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(bucket, id) {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(bucket, 'readwrite');
    tx.objectStore(bucket).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetAll(bucket) {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(bucket, 'readonly');
    const req = tx.objectStore(bucket).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

// ---------------------------------------------------------------------------
// Image Decoding & Automatic Client-Side Studio Background Removal
// ---------------------------------------------------------------------------
function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image file'));
    };
    img.src = objectUrl;
  });
}

function loadImageFromSrc(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//.test(src) && !src.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image source'));
    img.src = src;
  });
}

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Converts solid light/studio backgrounds (cream, beige, ivory, white flat-lays)
 * into clean transparent cutouts using edge-seeded BFS flood-fill thresholding
 * plus soft perimeter feathering. Because flood-fill starts ONLY from image
 * borders, light interior garment details (ivory fabric, buttons, highlights)
 * remain solidly opaque!
 *
 * Replace internals with `@imgly/background-removal` or a cloud API later
 * without changing any component.
 *
 * @param {HTMLImageElement|string} imageOrSrc - Image element, URL, or `idb://` URI
 * @param {Object} [options]
 * @param {number} [options.maxDim=720] - Working resolution for crisp fast cutouts
 * @param {number} [options.tolerance=34] - Color distance from studio backdrop to clear
 * @param {number} [options.feather=18] - Soft anti-alias falloff width in RGB distance
 * @param {boolean} [options.trim=true] - Tightly crop empty transparent margins
 * @returns {Promise<string>} Transparent PNG/WebP data URL
 */
export async function removeBackground(
  imageOrSrc,
  { maxDim = 720, tolerance = 34, feather = 18, trim = true } = {}
) {
  const cacheKey = typeof imageOrSrc === 'string' ? `${imageOrSrc}|${tolerance}|${trim}` : null;
  if (cacheKey && cutoutCache.has(cacheKey)) {
    return cutoutCache.get(cacheKey);
  }

  let img;
  if (typeof imageOrSrc === 'string') {
    const resolved = isStoredMediaUri(imageOrSrc)
      ? await getPhotoUrl(imageOrSrc, { variant: 'full' })
      : imageOrSrc;
    if (!resolved) return '';
    img = await loadImageFromSrc(resolved);
  } else {
    img = imageOrSrc;
  }

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return '';

  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Sample average studio backdrop color from the 4 corners (5x5 patches)
  const samples = [];
  const samplePatch = (sx, sy) => {
    for (let dy = 0; dy < 5; dy++) {
      for (let dx = 0; dx < 5; dx++) {
        const px = Math.min(w - 1, Math.max(0, sx + dx));
        const py = Math.min(h - 1, Math.max(0, sy + dy));
        const i = (py * w + px) * 4;
        samples.push([data[i], data[i + 1], data[i + 2]]);
      }
    }
  };
  samplePatch(2, 2);
  samplePatch(w - 7, 2);
  samplePatch(2, h - 7);
  samplePatch(w - 7, h - 7);

  // Average background color
  const bgR = samples.reduce((s, c) => s + c[0], 0) / samples.length;
  const bgG = samples.reduce((s, c) => s + c[1], 0) / samples.length;
  const bgB = samples.reduce((s, c) => s + c[2], 0) / samples.length;
  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

  // Check if corners are reasonably consistent (flat studio backdrop vs busy room)
  const variance =
    samples.reduce((s, c) => s + colorDist(c[0], c[1], c[2], bgR, bgG, bgB), 0) /
    samples.length;
  const isUniformStudio = variance < 38 || bgLum > 190;
  if (!isUniformStudio) {
    // Busy real-world photo fallback — return original unchanged
    return typeof imageOrSrc === 'string' ? imageOrSrc : canvas.toDataURL('image/png');
  }

  // Adaptive per-image tolerance slightly tighter for very light garments (ivory linen shirt)
  const centerIdx = (Math.floor(h * 0.5) * w + Math.floor(w * 0.5)) * 4;
  const centerDist = colorDist(data[centerIdx], data[centerIdx + 1], data[centerIdx + 2], bgR, bgG, bgB);
  const effTol = centerDist < 32 ? Math.max(12, Math.min(20, tolerance * 0.52)) : tolerance;
  const effFeather = centerDist < 32 ? Math.max(10, feather * 0.65) : feather;

  // Edge-seeded BFS flood-fill
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const i = idx * 4;
    if (colorDist(data[i], data[i + 1], data[i + 2], bgR, bgG, bgB) <= effTol + effFeather * 0.55) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed all four borders
  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }

  const dirs = [-1, 1, -w, w];
  while (head < tail) {
    const curr = queue[head++];
    const ci = curr * 4;
    const cx = curr % w;
    const cy = (curr - cx) / w;
    const dist = colorDist(data[ci], data[ci + 1], data[ci + 2], bgR, bgG, bgB);

    if (dist <= effTol) {
      data[ci + 3] = 0; // Fully transparent background pixel
    } else if (dist < effTol + effFeather) {
      const alpha = Math.round(((dist - effTol) / effFeather) * 255);
      data[ci + 3] = Math.min(data[ci + 3], alpha);
    }

    // Expand to 4-neighbors if pixel is background-ish (including soft cast shadows)
    if (dist <= effTol + effFeather * 0.5) {
      for (let d = 0; d < 4; d++) {
        const next = curr + dirs[d];
        if (next < 0 || next >= w * h || visited[next]) continue;
        // prevent horizontal wrap-around
        if (d === 0 && cx === 0) continue;
        if (d === 1 && cx === w - 1) continue;
        if (d === 2 && cy === 0) continue;
        if (d === 3 && cy === h - 1) continue;

        const ni = next * 4;
        const nDist = colorDist(data[ni], data[ni + 1], data[ni + 2], bgR, bgG, bgB);
        if (nDist <= effTol + effFeather * 0.55) {
          visited[next] = 1;
          queue[tail++] = next;
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  // Also clear ultra-light soft drop shadows right next to transparent pixels
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] > 28) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  let outCanvas = canvas;
  if (trim && maxX > minX + 10 && maxY > minY + 10) {
    const pad = 10;
    const tx = Math.max(0, minX - pad);
    const ty = Math.max(0, minY - pad);
    const tw = Math.min(w - tx, maxX - minX + pad * 2);
    const th = Math.min(h - ty, maxY - minY + pad * 2);
    const trimmed = document.createElement('canvas');
    trimmed.width = tw;
    trimmed.height = th;
    trimmed.getContext('2d').drawImage(canvas, tx, ty, tw, th, 0, 0, tw, th);
    outCanvas = trimmed;
  }

  const dataUrl = outCanvas.toDataURL('image/png');
  if (cacheKey) cutoutCache.set(cacheKey, dataUrl);
  return dataUrl;
}

function resizeCanvasToBlob(sourceCanvasOrImg, maxDim, quality, preserveAlpha = false) {
  return new Promise((resolve, reject) => {
    const srcW = sourceCanvasOrImg.naturalWidth || sourceCanvasOrImg.width;
    const srcH = sourceCanvasOrImg.naturalHeight || sourceCanvasOrImg.height;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas context unavailable'));
      return;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (preserveAlpha) ctx.clearRect(0, 0, width, height);
    ctx.drawImage(sourceCanvasOrImg, 0, 0, width, height);

    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.size > 0) {
          resolve({ blob: webpBlob, width, height, mimeType: webpBlob.type || 'image/webp' });
          return;
        }
        const fallbackType = preserveAlpha ? 'image/png' : 'image/jpeg';
        canvas.toBlob(
          (fallbackBlob) => {
            if (!fallbackBlob) reject(new Error('Image compression failed'));
            else
              resolve({
                blob: fallbackBlob,
                width,
                height,
                mimeType: fallbackBlob.type || fallbackType,
              });
          },
          fallbackType,
          quality
        );
      },
      'image/webp',
      quality
    );
  });
}

// ---------------------------------------------------------------------------
// Public Storage Service API (Swap internals here for R2 / Supabase Storage)
// ---------------------------------------------------------------------------

/**
 * Compresses & stores a user-selected image File/Blob into the specified bucket.
 * Optionally removes solid studio backgrounds into a clean transparent cutout!
 */
export async function uploadPhoto(file, { bucket = 'private', removeBg = false, onProgress } = {}) {
  if (!file) throw new Error('No image file provided');
  const safeBucket = BUCKETS.includes(bucket) ? bucket : 'private';

  onProgress?.('Reading image...');
  const rawImg = await loadImageFromFile(file);

  let sourceForCompression = rawImg;
  let bgRemoved = false;

  if (removeBg) {
    onProgress?.('Removing background cutout...');
    try {
      const cutoutDataUrl = await removeBackground(rawImg, { maxDim: FULL_MAX_PX, trim: true });
      if (cutoutDataUrl) {
        sourceForCompression = await loadImageFromSrc(cutoutDataUrl);
        bgRemoved = true;
      }
    } catch {
      sourceForCompression = rawImg;
    }
  }

  onProgress?.('Compressing WebP (1080px + 320px)...');
  const [full, thumb] = await Promise.all([
    resizeCanvasToBlob(sourceForCompression, FULL_MAX_PX, FULL_QUALITY, bgRemoved),
    resizeCanvasToBlob(sourceForCompression, THUMB_MAX_PX, THUMB_QUALITY, bgRemoved),
  ]);

  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const uri = buildMediaUri(safeBucket, id);

  const record = {
    id,
    bucket: safeBucket,
    name: file.name || `photo-${id}.webp`,
    mimeType: full.mimeType,
    width: full.width,
    height: full.height,
    originalSize: file.size || 0,
    fullSize: full.blob.size,
    thumbSize: thumb.blob.size,
    fullBlob: full.blob,
    thumbBlob: thumb.blob,
    bgRemoved,
    createdAt: new Date().toISOString(),
  };

  onProgress?.(`Saving to ${safeBucket} bucket...`);
  await idbPut(safeBucket, record);

  const url = URL.createObjectURL(full.blob);
  const thumbUrl = URL.createObjectURL(thumb.blob);
  urlCache.set(`${uri}:full`, url);
  urlCache.set(`${uri}:thumb`, thumbUrl);

  notifyListeners();

  return {
    id,
    bucket: safeBucket,
    uri,
    thumbUri: uri,
    url,
    thumbUrl,
    originalSize: record.originalSize,
    fullSize: record.fullSize,
    thumbSize: record.thumbSize,
    width: record.width,
    height: record.height,
    mimeType: record.mimeType,
    bgRemoved,
  };
}

/**
 * Resolves a stored media URI (`idb://private/<id>`) or regular URL to a displayable `src`.
 */
export async function getPhotoUrl(uriOrId, { bucket = 'private', variant = 'full' } = {}) {
  if (!uriOrId) return '';
  if (!isStoredMediaUri(uriOrId) && /^(https?:|\/|data:|blob:)/.test(uriOrId)) {
    return uriOrId;
  }

  const parsed = parseMediaUri(uriOrId, bucket);
  if (!parsed?.id) return '';
  const canonicalUri = buildMediaUri(parsed.bucket, parsed.id);
  const cacheKey = `${canonicalUri}:${variant}`;

  if (urlCache.has(cacheKey)) {
    return urlCache.get(cacheKey);
  }

  try {
    const record = await idbGet(parsed.bucket, parsed.id);
    if (!record) return '';
    const blob = variant === 'thumb' && record.thumbBlob ? record.thumbBlob : record.fullBlob;
    if (!blob) return '';
    const objectUrl = URL.createObjectURL(blob);
    urlCache.set(cacheKey, objectUrl);
    return objectUrl;
  } catch {
    return '';
  }
}

/**
 * Deletes a photo from the specified bucket and revokes cached object URLs.
 */
export async function deletePhoto(uriOrId, { bucket = 'private' } = {}) {
  if (!uriOrId || (!isStoredMediaUri(uriOrId) && /^(https?:|\/|data:|blob:)/.test(uriOrId))) {
    return false;
  }
  const parsed = parseMediaUri(uriOrId, bucket);
  if (!parsed?.id) return false;
  const canonicalUri = buildMediaUri(parsed.bucket, parsed.id);

  ['full', 'thumb'].forEach((variant) => {
    const key = `${canonicalUri}:${variant}`;
    if (urlCache.has(key)) {
      URL.revokeObjectURL(urlCache.get(key));
      urlCache.delete(key);
    }
  });

  await idbDelete(parsed.bucket, parsed.id);
  notifyListeners();
  return true;
}

/**
 * Returns live photo count and total byte usage across `private` and `public` buckets.
 */
export async function getStorageStats() {
  try {
    const [privateItems, publicItems] = await Promise.all([
      idbGetAll('private'),
      idbGetAll('public'),
    ]);

    const sumBytes = (list) =>
      list.reduce((acc, rec) => acc + (rec.fullSize || 0) + (rec.thumbSize || 0), 0);

    const privateBytes = sumBytes(privateItems);
    const publicBytes = sumBytes(publicItems);
    const totalBytes = privateBytes + publicBytes;
    const totalPhotos = privateItems.length + publicItems.length;

    return {
      totalPhotos,
      totalBytes,
      privateCount: privateItems.length,
      privateBytes,
      publicCount: publicItems.length,
      publicBytes,
      formattedTotal: formatBytes(totalBytes),
      formattedPrivate: formatBytes(privateBytes),
      formattedPublic: formatBytes(publicBytes),
    };
  } catch {
    return {
      totalPhotos: 0,
      totalBytes: 0,
      privateCount: 0,
      privateBytes: 0,
      publicCount: 0,
      publicBytes: 0,
      formattedTotal: '0 B',
      formattedPrivate: '0 B',
      formattedPublic: '0 B',
    };
  }
}

export const storageService = {
  uploadPhoto,
  getPhotoUrl,
  deletePhoto,
  removeBackground,
  getStorageStats,
  isStoredMediaUri,
  subscribeStorageChanges,
  formatBytes,
};

export default storageService;
