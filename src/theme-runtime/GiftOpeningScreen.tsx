import BrandLogo from '../brand/BrandLogo';
import OpeningAssets from './OpeningAssets';
import type {RuntimeAssets} from '../theme-management/runtimeSlots';

type Props = {
  assets?:RuntimeAssets;
  preview?:boolean;
  ready?: boolean;
  error?: string;
  detail?: string;
  onOpen?: () => void;
  onRetry?: () => void;
};

export default function GiftOpeningScreen({ ready, error, detail, onOpen, onRetry, assets, preview }: Props) {
  return <section className="gift-opening" aria-busy={!ready && !error}>
    <OpeningAssets assets={{background:assets?.background}} preview={preview}/>
    <div className="gift-opening__card">
      <OpeningAssets assets={{decoration:assets?.decoration,preview:assets?.preview,cover:assets?.cover}} preview={preview}/>
      <BrandLogo className="gift-opening__logo" kind="mark" draw={!ready&&!error}  alt="أمنية" width="88" height="88"/>
      {!ready && !error && <div className="gift-opening__activity" aria-hidden="true" />}
      {ready && <div className="gift-opening__ready" aria-hidden="true">♡</div>}
      <div role={error ? 'alert' : 'status'} aria-live="polite">
        <h1>{error ? 'تعذّر فتح الهدية' : ready ? 'هديتك جاهزة' : 'نجهّز هديتك بكل حب'}</h1>
        <p>{error || detail || (ready ? 'لحظة جميلة بانتظارك' : 'نجهّز المحتوى الأساسي…')}</p>
      </div>
      {error ? onRetry && <button onClick={onRetry}>إعادة المحاولة</button> :
        <button disabled={!ready} onClick={onOpen}>افتح هديتك</button>}
      {ready && <p className="gift-opening__note">يمكنك تشغيل الصوت يدوياً إذا منعه المتصفح.</p>}
    </div>
  </section>;
}
