export type DirectPhoto = { id: string; name: string; preview: string; body?: Blob };

export default function DirectPhotos({ photos, limit, unit, busy, error, select, remove }: {
  photos: DirectPhoto[]; limit: number; unit: number; busy: boolean; error: string;
  select: (files: File[]) => void; remove: (photo: DirectPhoto) => void;
}) {
  return <section className="pw-card" aria-label="صور الهدية">
    <h3>صور الهدية</h3>
    <p>حتى {limit} صورة · {unit.toLocaleString('ar-IQ')} د.ع للصورة · JPEG أو PNG حتى 5 MiB</p>
    <label>اختيار الصور ({photos.length}/{limit})<input name="direct_photos" type="file" accept="image/jpeg,image/png" multiple
      disabled={busy || photos.length >= limit} onChange={e => { select(Array.from(e.currentTarget.files ?? [])); e.currentTarget.value = ''; }} /></label>
    {busy && <p role="status">جارٍ تجهيز الصور…</p>}
    {error && <p role="alert">{error}</p>}
    {!!photos.length && <ol className="pw-photo-list">{photos.map((photo, index) =>
      <li key={photo.id}><img src={photo.preview} alt={`معاينة الصورة ${index + 1}`} width="80" height="64" />
        <span>{photo.name}</span><button type="button" disabled={busy} onClick={() => remove(photo)}>إزالة الصورة {index + 1}</button>
      </li>)}</ol>}
  </section>;
}
