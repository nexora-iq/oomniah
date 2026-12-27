import {lazy, Suspense, useEffect, useRef, useState} from 'react';
import {Button, ErrorState} from '../admin-experience/ui';
import {previewBlob} from '../theme-runtime/draftMedia';
import {giftMusicUrl} from '../music/api';
import {recordRpc, type Area, type Profile} from './api';

const StoredGiftQr = lazy(() => import('../qr/QrEditor').then(module => ({default: module.StoredGiftQr})));

export default function GiftRecordMedia({area, revision, record}: {area: Area; revision: string; record: Profile}) {
  const content = record.content;
  return <>
    <section className="om-record-card"><h3>الرسالة</h3><p className="om-record-message" dir="auto">{content?.message || record.message || 'لا توجد رسالة محفوظة.'}</p></section>
    <section className="om-record-card"><h3>الأغنية</h3>
      <p>{record.library_music || content?.song_id || content?.song_url ? (record.library_music ? record.library_music + ' · ' : '') + 'الثانية ' + (content?.song_start_seconds ?? 0) : 'لا توجد أغنية مختارة.'}</p>
      {record.library_music && record.short_id && <audio controls preload="none" src={giftMusicUrl(record.short_id)} onLoadedMetadata={event => {
        const start = content?.song_start_seconds ?? 0;
        if (start >= 0 && start < event.currentTarget.duration) event.currentTarget.currentTime = start;
      }}/>}
      {content?.song_id && <ProtectedMedia area={area} revision={revision} gift={record.id} id={content.song_id} audio start={content.song_start_seconds}/>}
    </section>
    <section className="om-record-card"><h3>الصور</h3>
      {content?.photo_ids?.length ? <div className="om-record-media">{content.photo_ids.map((id, index) => <ProtectedMedia key={id} area={area} revision={revision} gift={record.id} id={id} label={'الصورة ' + (index + 1)}/>)}</div> : <p>لا توجد صور مضافة.</p>}
    </section>
    <Suspense fallback={null}><StoredGiftQr gift={record.id} revision={revision} hideWhenNotEntitled/></Suspense>
  </>;
}

function ProtectedMedia({area, revision, gift, id, label, audio = false, start = 0}: {
  area: Area; revision: string; gift: string; id: string; label?: string; audio?: boolean; start?: number;
}) {
  const [media, setMedia] = useState<{url: string; dispose: () => void}>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => () => media?.dispose(), [media]);

  async function load() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true); setError('');
    try {
      const saved = await recordRpc<{base64: string; kind: string} | null>('oomniah_record_media_v1', {
        p_revision: revision, p_area: area, p_gift: gift, p_media: id,
      }, controller.signal);
      if (controller.signal.aborted) return;
      if (!saved) throw Error();
      const blob = previewBlob(saved.base64, audio ? 'audio/mpeg' : 'image/png');
      const url = URL.createObjectURL(blob);
      setMedia({url, dispose: () => URL.revokeObjectURL(url)});
    } catch {if (!controller.signal.aborted) setError(audio ? 'تعذّر تحميل الأغنية.' : 'تعذّر تحميل الصورة.');}
    finally {pending.current = undefined; if (!controller.signal.aborted) setBusy(false);}
  }
  if (media) return audio ? <audio controls preload="metadata" src={media.url} onLoadedMetadata={event => {
    if (start >= 0 && start < event.currentTarget.duration) event.currentTarget.currentTime = start;
  }}/> : <img src={media.url} alt={label}/>;
  return error ? <ErrorState message={error} retry={() => void load()}/> : <Button kind="quiet" busy={busy} onClick={() => void load()}>{audio ? 'تحميل المعاينة الصوتية' : 'عرض ' + label}</Button>;
}
