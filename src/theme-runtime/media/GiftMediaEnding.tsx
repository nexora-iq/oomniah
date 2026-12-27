import { useEffect, useRef } from 'react';
import { loadPublicModule } from '../publicModules';
import type { GiftMediaData, GiftMediaHandle, GiftMediaModule, GiftMediaOptions } from './types';

type Props = GiftMediaData & { options?: GiftMediaOptions; onError?: (error: Error) => void };
/** Mount at the end of a theme only. This component does not activate gifts or upload files. */
export default function GiftMediaEnding(props: Props) {
  const root = useRef<HTMLDivElement>(null);
  const handle = useRef<GiftMediaHandle | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const hasMedia = props.images.length > 0 || !!props.song;
  useEffect(() => {
    if (!hasMedia) return;
    let cancelled = false;
    loadPublicModule('/theme-runtime/gift-media.js').then((module: GiftMediaModule) => {
      if (cancelled || !root.current) return;
      handle.current = module.mountGiftMedia(root.current, latest.current, latest.current.options);
    }).catch(error => { if (!cancelled) latest.current.onError?.(error); });
    return () => { cancelled = true; handle.current?.dispose(); handle.current = null; };
  }, [hasMedia]);
  useEffect(() => {
    try { handle.current?.update(props, props.options); }
    catch (error) { props.onError?.(error as Error); }
  });
  return hasMedia ? <div ref={root} /> : null;
}
