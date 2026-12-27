import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { GiftImage } from './media/types';

export type ThemeBridge = { open(): boolean; prime?(): void; cancel?(): void; dispose(): void };
type Props = { recipient?:boolean; onAudioError?():void; video?: string; onAssetError?(): void; src: string; opened: boolean; images?: readonly GiftImage[]; gift?: Record<string,string>; onReady(): void; onError(): void; onRestart?(): void };
type FrameWindow = Window & { oomniahTheme?: ThemeBridge };
export default forwardRef<ThemeBridge, Props>(function PreparedThemeFrame(props, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef(props); latest.current = props;
  const [channel,setChannel] = useState(() => crypto.randomUUID());
  const url = new URL(props.src, location.origin);
  url.searchParams.set('gift_hosted', '1'); url.searchParams.set('gift_channel', channel);
  if(props.recipient)url.searchParams.set('gift_recipient','1');
  const init = useCallback(() => { frame.current?.contentWindow?.postMessage({ protocol: 'oomniah-theme-v1', channel, type: 'init', images: latest.current.images ?? [], gift:latest.current.gift ?? {}, video:latest.current.video }, location.origin); }, [channel]);
  useImperativeHandle(ref, () => ({
    open: () => !!(frame.current?.contentWindow as FrameWindow)?.oomniahTheme?.open(),
    prime: () => (frame.current?.contentWindow as FrameWindow)?.oomniahTheme?.prime?.(),
    cancel: () => (frame.current?.contentWindow as FrameWindow)?.oomniahTheme?.cancel?.(),
    dispose: () => (frame.current?.contentWindow as FrameWindow)?.oomniahTheme?.dispose(),
  }), []);
  useEffect(() => {
    const child = frame.current?.contentWindow as FrameWindow;
    const timeout = setTimeout(() => latest.current.onError(), 25000);
    const receive = (event: MessageEvent) => {
      if (event.source !== child || event.origin !== location.origin || event.data?.protocol !== 'oomniah-theme-v1' || event.data.channel !== channel) return;
      if (event.data.type === 'boot') init();
      if (event.data.type === 'ready') { clearTimeout(timeout); if(event.data.audioWarning)latest.current.onAudioError?.(); if(event.data.videoFallback)latest.current.onAssetError?.(); init(); latest.current.onReady(); }
      if (event.data.type === 'error') { clearTimeout(timeout); latest.current.onError(); }
      if (event.data.type === 'restart') {
        clearTimeout(timeout);child?.oomniahTheme?.dispose();latest.current.onRestart?.();setChannel(crypto.randomUUID());
      }
    };
    window.addEventListener('message', receive);
    // StrictMode effect replay must not dispose the still-mounted document.
    const element=frame.current;
    return () => { clearTimeout(timeout); window.removeEventListener('message', receive);queueMicrotask(()=>{if(!element?.isConnected)child?.oomniahTheme?.dispose();}); };
  }, [props.src, channel, init]);
  return <iframe key={channel} ref={frame} src={url.pathname + url.search} onLoad={init} onError={props.onError}
    title="هدية أمنية" allow="autoplay; fullscreen" aria-hidden={!props.opened} inert={!props.opened} tabIndex={props.opened ? 0 : -1}
    className={props.recipient?'recipient-frame':undefined}
    style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 'none', zIndex: 999999,
      opacity: props.opened ? 1 : 0, pointerEvents: props.opened ? 'auto' : 'none', background: '#050a15' }} />;
});
