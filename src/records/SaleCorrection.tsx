import {useRef, useState, type FormEvent} from 'react';
import AdminSelect from '../admin-experience/AdminSelect';
import {Button, Modal} from '../admin-experience/ui';
import {money} from '../agent-workspace/format';
import {intentStore} from '../issuance/intentStore';
import {isGiftPublicToken,isShortGiftToken} from '../issuance/giftToken';
import {cloudflareOrigin,cloudflareSiteOrigin,productionSiteOrigin} from '../routing/production';
import {giftThemeCapabilities} from '../theme-management/definitions';
import {recordRpc} from './api';
import {WalletSelect} from '../admin-finance/WalletContext';

type Effect = {net_delta_iqd: string; wallet_delta_iqd: string; retains_payment: boolean; wallet_name?:string};
const kinds = {unreceived: 'بيع صدر بالخطأ ولم يُقبض', duplicate: 'رابطان مقابل دفعة واحدة', replacement: 'ربط هدية بديلة بالدفعة الأصلية', refund:'تسجيل مبلغ أُعيد فعلاً للزبون'};
type Kind = keyof typeof kinds;

function tokenFor(input: string) {
  const value = input.trim();
  if (isGiftPublicToken(value)) return value;
  try {
    const url = new URL(value, location.origin);
    const origin=location.origin;
    if(url.origin!==origin&&!(cloudflareOrigin(origin)&&[cloudflareSiteOrigin,productionSiteOrigin].includes(url.origin)))return '';
    const parts=url.pathname.split('/').filter(Boolean);
    if(parts.length===1)return isShortGiftToken(parts[0])?parts[0]:'';
    if(parts.length!==2||parts[0]!=='g'&&!giftThemeCapabilities(parts[0]))return '';
    const token=parts[1];
    return isGiftPublicToken(token) ? token : '';
  } catch {return '';}
}

export default function SaleCorrection({gift, revision, actor, onClose, onChanged}: {
  gift: string; revision: string; actor: string; onClose: () => void; onChanged: () => void;
}) {
  const [kind, setKind] = useState<Kind>('unreceived');
  const [other, setOther] = useState('');
  const [amount,setAmount]=useState(''),[wallet,setWallet]=useState('');
  const [quote, setQuote] = useState<Effect>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    const refunds=kind==='refund';
    const token = kind === 'unreceived'||refunds ? null : tokenFor(other);
    if (token === '') {setError('أدخل رابط الهدية من أمنية أو رمزها.'); return;}
    if(refunds&&(!/^[1-9][0-9]{0,9}$/.test(amount)||!wallet)){setError('أدخل المبلغ المسترد واختر وسيلة الصرف الفعلية.');return;}
    lock.current = true; setBusy(true); setError('');
    const args = {p_revision: revision, p_gift: gift, ...(refunds?{p_amount:amount,p_wallet:wallet}:{p_kind:kind,p_other:token})};
    const command=refunds?'oomniah_record_official_refund_v1':'oomniah_correct_official_sale_v1';
    const store = intentStore(sessionStorage, 'oomniah:sale-correction:' + actor + ':' + gift);
    try {
      if (!quote) {
        setQuote(await recordRpc<Effect>(command, args));
        return;
      }
      const request = await store.save(crypto.randomUUID(), {command,...args, p_expected: quote});
      await recordRpc(command, {...args, p_request: request, p_expected: quote});
      store.clear();
      onChanged();
      onClose();
    } catch (failure) {
      const problem = failure as Error & {code?: string};
      if (problem.code === 'SALE_CORRECTION_QUOTE_CHANGED') {store.clear(); setQuote(undefined);}
      setError(problem.message);
    } finally {lock.current = false; setBusy(false);}
  }

  return <Modal title="تصحيح البيع" center closeDisabled={busy} onClose={onClose}>
    <form className="ap-form" onSubmit={submit}>
      <label>نوع التصحيح<AdminSelect disabled={busy || !!quote} value={kind} onChange={event => setKind(event.target.value as Kind)}>
        {Object.entries(kinds).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </AdminSelect></label>
      {(kind==='duplicate'||kind==='replacement') && <label>{kind === 'duplicate' ? 'رابط الهدية الصحيحة' : 'رابط هدية بديلة مجانية بانتظار الفتح'}
        <input dir="ltr" required value={other} maxLength={512} disabled={busy || !!quote} onChange={event => setOther(event.target.value)}/>
      </label>}
      {kind==='refund'&&<fieldset disabled={busy||!!quote} className="om-record-card"><label>المبلغ الذي أُعيد فعلاً (د.ع)<input required inputMode="numeric" dir="ltr" value={amount} maxLength={10} onChange={event=>setAmount(event.target.value)}/></label><WalletSelect label="وسيلة الصرف الفعلية" value={wallet} onChange={setWallet}/></fieldset>}
      {quote && <section className="om-record-card">
        <h3>أثر التصحيح</h3>
        <dl className="om-record-fields">
          <div><dt>صافي المبيعات والأرباح</dt><dd>{money(quote.net_delta_iqd)}</dd></div>
          <div><dt>{quote.wallet_name??'حركة المحفظة'}</dt><dd>{money(quote.wallet_delta_iqd)}</dd></div>
        </dl>
        <p>{kind==='refund'?'سيُسجّل المبلغ الذي أُعيد فعلاً في دفتر المحفظة وسجل التدقيق.':'يُعطّل الرابط الخطأ ويُوثّق التصحيح في السجل.'}</p>
        {kind!=='refund'&&quote.retains_payment && <p>تبقى دفعة الزبون الفعلية مسجلة مرة واحدة.</p>}
      </section>}
      {error && <p role="alert">{error}</p>}
      <div className="ap-actions">
        <Button type="submit" kind={quote ? 'danger' : 'primary'} busy={busy}>{quote ? 'اعتماد التصحيح' : 'مراجعة أثر التصحيح'}</Button>
        {quote && <Button kind="quiet" disabled={busy} onClick={() => {setError('');setQuote(undefined);}}>تعديل الاختيار</Button>}
      </div>
    </form>
  </Modal>;
}
