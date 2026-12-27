import { mountGiftMedia, orderedImages } from './gift-media.js';

// Only photographs are mounted here. The original song card/controller belongs to its theme.
export function mountThemeGallery(root, images, theme) {
  const seen = new Set();
  const safe = (Array.isArray(images) ? images : []).flatMap(image => {
    try {
      const [value] = orderedImages([image], location.href);
      if (seen.has(value.id)) return [];
      seen.add(value.id); return [value];
    } catch { return []; }
  });
  if (!safe.length) return null;
  root.dataset.galleryTheme = theme;
  return mountGiftMedia(root, { images: safe }, {});
}
