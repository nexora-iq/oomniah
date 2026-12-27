import GiftMediaEnding from './GiftMediaEnding';
import type { GiftImage } from './types';

export default function ThemePhotoGallery({ images, theme }: { images?: readonly GiftImage[]; theme: string }) {
  if (!images?.length) return null;
  return <>
    <link rel="stylesheet" href="/theme-runtime/theme-galleries.css" />
    <div className="theme-photo-gallery" data-gallery-theme={theme}><GiftMediaEnding images={images} /></div>
  </>;
}
