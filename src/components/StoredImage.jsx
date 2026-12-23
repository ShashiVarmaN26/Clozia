import { useEffect, useState } from 'react';
import { getPhotoUrl, isStoredMediaUri } from '../services/storageService';

/**
 * Drop-in <img> wrapper that seamlessly resolves IndexedDB `idb://...` URIs
 * (choosing thumbnail or full resolution WebP variants) while passing through
 * regular static paths or remote URLs immediately with zero flicker.
 */
export default function StoredImage({
  src,
  alt = '',
  variant = 'full',
  bucket = 'private',
  fallbackSrc = '',
  className = '',
  ...rest
}) {
  const needsAsync = isStoredMediaUri(src);
  const [resolved, setResolved] = useState(needsAsync ? '' : src || fallbackSrc);

  useEffect(() => {
    let active = true;
    if (!src) {
      setResolved(fallbackSrc);
      return;
    }
    if (!isStoredMediaUri(src)) {
      setResolved(src);
      return;
    }
    getPhotoUrl(src, { bucket, variant }).then((url) => {
      if (active) setResolved(url || fallbackSrc);
    });
    return () => {
      active = false;
    };
  }, [src, bucket, variant, fallbackSrc]);

  if (!resolved) {
    return (
      <div
        className={`bg-[#F5F1EA] animate-pulse ${className}`}
        aria-label={alt}
        role="img"
      />
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
      {...rest}
    />
  );
}
