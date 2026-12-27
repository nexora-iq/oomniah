import {useEffect, useRef, useState} from 'react';
import {agentApi, AgentApiError} from '../../agent-onboarding/api';
import {Button, Contacts, ErrorState, Loading, Status} from '../ui';
import {baghdadTime} from '../model';

export type RecoveryDetails = {
  id?: string;
  state?: string;
  created_at?: string;
  contact?: {name?: string; store?: string; phone?: string; email?: string};
  can_issue: boolean;
  can_reject: boolean;
};

export const recoveryStates: Record<string, string> = {
  submitted: 'بانتظار الإجراء', under_review: 'قيد المراجعة', verified: 'قيد المراجعة',
  issuing: 'قيد إنشاء الرابط', link_issued: 'أُصدر الرابط', completed: 'اكتملت الاستعادة', rejected: 'مرفوض',
};

export default function Recovery({user, recovery, onChanged}: {
  user?: string; recovery?: string; onChanged?: () => void;
}) {
  const [details, setDetails] = useState<RecoveryDetails>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [link, setLink] = useState('');
  const [expires, setExpires] = useState('');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  const intent = useRef<string | undefined>(undefined);
  const running = useRef(false);
  useEffect(() => {
    let current = true;
    const query = user ? 'agent=' + encodeURIComponent(user) : 'id=' + encodeURIComponent(recovery ?? '');
    setLoadError('');
    void agentApi.call<RecoveryDetails>('/admin/recoveries/details?' + query)
      .then(result => {if (current) setDetails(result);})
      .catch(error => {if (current) setLoadError(error.message);});
    return () => {current = false;};
  }, [user, recovery, refresh]);

  async function issue() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    intent.current ??= crypto.randomUUID();
    try {
      const result = await agentApi.call<{link: string; expires_at: string}>(
        user ? '/admin/recoveries/profile' : '/admin/recoveries/link',
        {request_id: intent.current, ...(user ? {user_id: user} : {id: recovery})},
      );
      intent.current = undefined;
      setLink(result.link);
      setExpires(result.expires_at);
      setDetails(current => current ? {...current, state: 'link_issued', can_reject: false} : current);
      onChanged?.();
    } catch (error) {
      if (error instanceof AgentApiError && error.code === 'RECOVERY_UNAVAILABLE') intent.current = undefined;
      setError((error as Error).message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function reject() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await agentApi.call('/admin/recoveries/reject', {id: recovery});
      setDetails(current => current ? {...current, state: 'rejected', can_reject: false, can_issue: false} : current);
      setNotice('حُفظ قرار الرفض.');
      onChanged?.();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const contact = details?.contact;
  return <section className="ap-form">
    {loadError && <ErrorState message={loadError} retry={() => setRefresh(value => value + 1)}/>}
    {error && <p className="ap-error" role="alert">{error}</p>}
    {notice && <p className="ap-toast" role="status">{notice}</p>}
    {!details && !loadError && <Loading/>}
    {details && <>
      <div className="ap-section-heading">
        <h3>{contact?.name || 'طلب استعادة حساب'}</h3>
        {details.state && <Status tone={details.state === 'rejected' ? 'red' : 'blue'}>{recoveryStates[details.state]}</Status>}
      </div>
      <dl className="ap-link-facts">
        <div><dt>المتجر</dt><dd>{contact?.store || '—'}</dd></div>
        <div><dt>البريد المسجل</dt><dd><bdi>{contact?.email || '—'}</bdi></dd></div>
        <div><dt>الهاتف المسجل</dt><dd><bdi>{contact?.phone || '—'}</bdi></dd></div>
        {details.created_at && <div><dt>وقت الطلب</dt><dd>{baghdadTime(details.created_at)}</dd></div>}
      </dl>
      {contact ? <Contacts phone={contact.phone} email={contact.email}/> :
        <p className="ap-muted">تعذرت مطابقة الطلب مع بيانات اتصال مسجلة لحساب واحد.</p>}
      {link && <div className="ap-form">
        <label>رابط تغيير كلمة المرور<input dir="ltr" readOnly value={link} onFocus={event => event.currentTarget.select()}/></label>
        <p className="ap-muted">أرسل الرابط عبر وسيلة اتصال مسجلة. صالح لاستخدام واحد حتى {baghdadTime(expires)}.</p>
        <Button onClick={() => {
          void navigator.clipboard.writeText(link).then(() => setNotice('نُسخ رابط الاستعادة.'))
            .catch(() => setError('حدد الرابط وانسخه يدوياً.'));
        }}>نسخ الرابط</Button>
      </div>}
      <div className="ap-actions">
        {details.can_issue && <Button kind={link ? 'quiet' : 'primary'} busy={busy} onClick={() => void issue()}>
          {link || details.state === 'link_issued' ? 'إنشاء رابط بديل' : 'إنشاء رابط تغيير كلمة المرور'}
        </Button>}
        {details.can_reject && <Button kind="danger" disabled={busy} onClick={() => void reject()}>رفض الطلب</Button>}
      </div>
    </>}
  </section>;
}
