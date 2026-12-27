import AdminSelect from '../admin-experience/AdminSelect';
import {useState,type ComponentType} from 'react';
import { estimate, iqd, type Catalog } from './catalog';

type ChoiceProps={label:string;options:{value:string;label:string}[];value:string;onChange:(value:string)=>void};
export default function CatalogEstimate({catalog,Choice,admin=false,planName=(plan)=>plan.label}:{catalog:Catalog;admin?:boolean;Choice?:ComponentType<ChoiceProps>;planName?:(plan:Catalog['plans'][number])=>string}) {
  const { plans, themes, addons } = catalog;
  const [planCode, setPlanCode] = useState('');
  const [themeId, setThemeId] = useState('');
  const [photos, setPhotos] = useState(0);
  const [qr, setQr] = useState(false);
  const plan = plans.find(p => p.code === planCode) ?? plans[0];
  const theme = themes.find(t => t.id === themeId) ?? themes[0];
  const quantity = Math.min(addons.photo_limit, photos);
  const themePrice = theme?.fee_mode === 'paid' ? theme.fee_iqd : 0;
  const photoPrice = addons.photo_iqd ?? 0;
  const qrPrice = qr ? addons.qr_iqd ?? 0 : 0;
  if (!plan || !theme) return null;
  return <fieldset className="pricing-estimate">
    <legend>{admin?'الباقة والإضافات':'معاينة المجموع'}</legend>
    <div className="pricing-fields">
      {Choice?<Choice label="الباقة" value={plan.code} onChange={setPlanCode} options={plans.map(p=>({value:p.code,label:planName(p)+' · '+iqd(p.amount_iqd)}))}/>:
       <label>الباقة<AdminSelect value={plan.code} onChange={e=>setPlanCode(e.target.value)}>
        {plans.map(p=><option key={p.code} value={p.code}>{p.label} · {iqd(p.amount_iqd)}</option>)}
       </AdminSelect></label>}
      {Choice?<Choice label="التصميم" value={theme.id} onChange={setThemeId} options={themes.map(t=>({value:t.id,label:t.name+' · '+(t.fee_mode==='paid'?iqd(t.fee_iqd):'بدون رسوم')}))}/>:
       <label>الثيم<AdminSelect value={theme.id} onChange={e=>setThemeId(e.target.value)}>
        {themes.map(t=><option key={t.id} value={t.id}>{t.name} · {t.fee_mode==='paid'?iqd(t.fee_iqd):'بدون رسوم'}</option>)}
       </AdminSelect></label>}
      {addons.photo_iqd !== null && addons.photo_limit > 0 && <label>الصور الإضافية
        <input type="number" min={0} max={addons.photo_limit} value={quantity}
          onChange={e => setPhotos(Math.max(0, Math.min(addons.photo_limit, Math.trunc(Number(e.target.value)))))} />
      </label>}
      {addons.qr_iqd !== null && <label className="pricing-checkbox"><input type="checkbox" checked={qr} onChange={e => setQr(e.target.checked)} />{admin?'الباركود المميز':' إضافة QR'}</label>}
    </div>
    <dl className="pricing-summary">
      <div><dt>سعر الباقة</dt><dd>{iqd(plan.amount_iqd)}</dd></div>
      <div><dt>رسوم الثيم</dt><dd>{iqd(themePrice)}</dd></div>
      <div><dt>الصور ({addons.photo_iqd === null ? 0 : quantity})</dt><dd>{iqd(photoPrice * quantity)}</dd></div>
      <div><dt>{admin?'الباركود المميز':'QR'}</dt><dd>{iqd(qrPrice)}</dd></div>
      <div className="pricing-total"><dt>المجموع</dt><dd><output>{iqd(estimate(plan.amount_iqd, themePrice, photoPrice, quantity, qrPrice))}</output></dd></div>
    </dl>
  </fieldset>;
}
