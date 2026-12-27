import AdminSelect from '../../admin-experience/AdminSelect';
import { useState } from 'react';
import { BookOpen, FileText, Trash2, Plus } from 'lucide-react';
import { POSStorage } from './workspaceStorage';
import type { GiftForm } from './workspaceModel';
export default function POSDashboard({ onClose, onSelectData }: { onClose: () => void; onSelectData: (data: Partial<GiftForm>) => void; todayLinks?: unknown[] }) {
  const categories = ['عام', 'أنثى', 'ذكر', 'حب', 'اعتذار', 'عيد ميلاد'];
  const [category, setCategory] = useState('عام'), [categoryFilter, setCategoryFilter] = useState('الكل');
  const [tab, setTab] = useState('messages'), [revision, setRevision] = useState(0), [text, setText] = useState(''), [note, setNote] = useState('');
  const messages = POSStorage.getMessages(), drafts = POSStorage.getDrafts();
  function run(task: () => void) { try { task(); setRevision(revision + 1); setNote('تم تحديث المحفوظات لهذه الجلسة.'); } catch { setNote('لم يسمح المتصفح بالتخزين. حاول مجدداً.'); } }
  const insert = (data: Partial<GiftForm>) => {
    const {song_url: _historicalUrl,song_start_seconds: _historicalTime,...content}=data;
    onSelectData(content);onClose();
  };
  return <section className="pw-card pw-library"><div className="pw-section-title"><div><span className="pw-eyebrow">وقت أقل، لمسة أجمل</span><h2>مساحتك المحفوظة</h2><p>قوالب ورسائل ومسودات تخص هذا الحساب والفرع فقط.</p></div><button onClick={onClose}>العودة لإنشاء هدية</button></div><p className="pw-notice">محفوظات مؤقتة في جلسة هذا المتصفح، تنتهي بعد 24 ساعة أو عند تسجيل الخروج. لم تُستورد المحفوظات القديمة المشتركة تلقائياً لحماية خصوصية أصحابها.</p><div className="pw-library-tabs" role="group" aria-label="أنواع المحفوظات">{[['messages', 'رسائل جاهزة', BookOpen], ['drafts', 'المسودات', FileText]].map(([id, label, Icon]) => { const I = Icon as typeof BookOpen; return <button key={String(id)} aria-pressed={tab === id} onClick={() => setTab(String(id))}><I size={17} />{String(label)}</button>; })}</div>{note && <p role="status" className="pw-notice">{note}</p>}
  {tab === 'messages' && <><div className="pw-fields"><label>تصنيف القالب<AdminSelect value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</AdminSelect></label><label>عرض الرسائل<AdminSelect value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>{['الكل', ...categories].map(c => <option key={c}>{c}</option>)}</AdminSelect></label></div><div className="pw-fields"><label>قالب رسالة عام، دون بيانات خاصة<textarea value={text} onChange={e => setText(e.target.value)} rows={3} /></label><button onClick={() => text.trim() && run(() => { POSStorage.saveMessage({ text: text.trim(), category }); setText(''); })}><Plus size={17} /> حفظ القالب</button></div><div className="pw-library-grid">{[{ id: 'preset', text: 'كل الأمنيات الجميلة لك، وكل اللحظات السعيدة بقربك.', category: 'اقتراح أمنية' }, ...messages].filter(m => categoryFilter === 'الكل' || m.category === categoryFilter).map(m => <article key={m.id}><small>{m.category}</small><p>{m.text}</p><button onClick={() => insert({ message: m.text })}>إدراج الرسالة</button>{m.id !== 'preset' && <button aria-label="حذف الرسالة" onClick={() => run(() => POSStorage.deleteMessage(m.id))}><Trash2 size={16} /></button>}</article>)}</div></>}

  {tab === 'drafts' && <><div className="pw-library-grid">{drafts.map(d => <article key={d.id}><FileText /><h3>{d.title}</h3><p>{d.date}</p><button onClick={() => insert(d.data)}>استرجاع المسودة</button><button aria-label="حذف المسودة" onClick={() => run(() => POSStorage.deleteDraft(d.id))}><Trash2 size={16} /></button></article>)}</div>{!drafts.length && <p className="pw-empty">لا توجد مسودات. احفظ إعداد هدية من صفحة الإنشاء.</p>}<button onClick={() => run(() => POSStorage.clear())}>حذف كل محفوظات هذا الحساب والفرع</button></>}
  </section>;
}
