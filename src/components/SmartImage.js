// src/components/SmartImage.js
// A3 - fast, sharp images everywhere in the app.
//
// 1. Right size: asks the image server for exactly the pixels the box needs on THIS
//    phone (box size x screen density), rounded to a few fixed sizes so the cache is
//    reused. A 104 px card on a 3x phone gets a 320 px image, not a 1200 px one.
// 2. Right format: Unsplash sends WebP/AVIF when the phone supports it (auto=format).
// 3. Cached: expo-image keeps images in memory and on disk, so the menu opens
//    instantly the second time and works offline for photos already seen.
// 4. Smooth: a short fade-in over a neutral placeholder - no flashing or jumping.

import { PixelRatio } from 'react-native';
import { Image } from 'expo-image';

const SIZES = [96, 160, 240, 320, 480, 640, 960, 1280, 1600];

// Smallest fixed size that is at least the pixels we need
function pickSize(points) {
  const pixels = Math.ceil(points * PixelRatio.get());
  return SIZES.find((s) => s >= pixels) ?? SIZES[SIZES.length - 1];
}

// Rewrites an Unsplash URL to the exact width/height we need. Other URLs are left as they are.
export function sizedUri(uri, width, height = width, quality = 75) {
  if (!uri || !/images\.unsplash\.com/.test(uri)) return uri;
  const w = pickSize(width);
  const h = Math.round((w * height) / width);
  const base = uri.split('?')[0];
  return `${base}?w=${w}&h=${h}&q=${quality}&auto=format&fit=crop`;
}

// Start downloading images before they are on screen (e.g. the whole menu)
export function prefetchImages(uris, width, height = width) {
  const list = (uris ?? []).filter(Boolean).map((u) => sizedUri(u, width, height));
  if (list.length) Image.prefetch(list, 'memory-disk').catch(() => {});
}

export default function SmartImage({ uri, width, height = width, style, quality, priority, accessibilityLabel }) {
  if (!uri) return null;
  return (
    <Image
      source={{ uri: sizedUri(uri, width, height, quality) }}
      style={style}
      contentFit="cover"
      transition={180}
      cachePolicy="memory-disk"
      recyclingKey={uri}
      priority={priority ?? 'normal'}
      accessible={Boolean(accessibilityLabel)}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
