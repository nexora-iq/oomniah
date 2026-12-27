export type GiftImage = { id: string; url: string; order: number; alt?: string };
export type GiftSongSource =
  | { kind: 'mp3'; url: string; startSeconds?: number; title?: string }
  | { kind: 'youtube'; url: string; startSeconds?: number; title?: string };
export type GiftMediaData = { images: readonly GiftImage[]; song?: GiftSongSource | null };
export type GiftAudioController = {
  readonly state: string;
  prepare(): Promise<unknown>; play(): void; toggle(): void; seek(seconds: number): void;
  current(): number; duration(): number; dispose(): void;
};
export type GiftMediaOptions = {
  /** Prefer the theme's existing controller. Borrowed controllers are never disposed here. */
  audio?: { mode: 'borrowed'; controller: GiftAudioController } | { mode: 'owned' };
  autoAdvanceMs?: number;
  interactionPauseMs?: number;
  theme?: { accent?: string; background?: string; foreground?: string; radius?: string; fontFamily?: string };
};
export type GiftMediaHandle = { update(data: GiftMediaData, options?: GiftMediaOptions): void; dispose(): void };
export type GiftMediaModule = {
  mountGiftMedia(root: HTMLElement, data: GiftMediaData, options?: GiftMediaOptions): GiftMediaHandle;
};
