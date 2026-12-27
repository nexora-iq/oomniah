import {useEffect} from 'react';
import {ArrowUpLeft, BellRing, CalendarClock, Clock3, FileCheck2, HandCoins, Link2, ListChecks, ReceiptText, ShieldCheck, UserRoundPlus, Wallet} from 'lucide-react';
import {Link, useSearchParams} from 'react-router-dom';
import {type CenterResource, type Category} from '../superadmin-v2/adminCenter';
import {useFounder} from '../founder-finance/api';
import {usePeriod} from './period';
import {CountUp} from './CountUp';
import DailyQueue from './DailyQueue';
import {ErrorState} from './ui';

const cards = [
  {key:'payments',name:'تأكيد المدفوعات',description:'مراجعة الدفعات والإثباتات الواردة',icon:ReceiptText,tone:'blue'},
  {key:'applications',name:'طلبات الوكلاء',description:'مراجعة طلبات الانضمام الجديدة',icon:UserRoundPlus,tone:'violet'},
  {key:'followups',name:'متابعة روابط التعبئة',description:'الروابط المتأخرة التي تحتاج متابعة',icon:Link2,tone:'teal'},
  {key:'agent_transfers',name:'متابعة تحويلات الوكلاء',description:'وكلاء لديهم حصة مستحقة لأمنية',icon:HandCoins,tone:'amber',href:'/control/platform/finance/dues'},
  {key:'expirations',name:'الروابط القريبة من الانتهاء',description:'متابعة الروابط قبل انتهاء صلاحيتها',icon:Clock3,tone:'rose',href:'/control/platform/expirations'},
  {key:'subscriptions_due',name:'الاشتراكات القادمة',description:'المواعيد المستحقة خلال 14 يوماً أو المتأخرة',icon:CalendarClock,tone:'teal',href:'/control/platform/finance/subscriptions'},
  {key:'settlements',name:'إثباتات التحويل',description:'التحويلات التي تنتظر قرار المراجعة',icon:FileCheck2,tone:'blue'},
  {key:'withdrawals',name:'طلبات السحب',description:'مراجعة سحب أرباح الوكلاء',icon:Wallet,tone:'green'},
  {key:'documents',name:'المستمسكات',description:'المستمسكات التي تنتظر المراجعة',icon:ShieldCheck,tone:'violet'},
  {key:'recoveries',name:'استعادة الحساب',description:'طلبات الاستعادة التي تحتاج إجراءً',icon:BellRing,tone:'amber'},
] as const;

export default function TaskCenter({resource}: {resource:CenterResource}) {
  const [params]=useSearchParams();
  const kind=params.get('queue')??'';
  useEffect(()=>{if(kind)document.getElementById('task-list')?.scrollIntoView({block:'start'});},[kind]);
  const period=usePeriod(), finance=useFounder('overview',period.range);
  return <section className="adm-task-center">
    <header className="adm-page-head"><div><h1><ListChecks/> المهام اليومية</h1><p>راجع الدفعات والطلبات التي تحتاج إجراءً، وتابع مواعيد الاستحقاق.</p></div></header>
    {resource.error&&<ErrorState message={resource.error} retry={resource.refresh}/>}
    {finance.error&&<ErrorState message={finance.error} retry={finance.refresh}/>}
    <div className="adm-task-groups">
      {cards.filter(card => 'href' in card || !resource.data || resource.data.categories.includes(card.key as Category)).map(card=>{
        const Icon=card.icon;
        const count=card.key==='agent_transfers'||card.key==='subscriptions_due' ? finance.data?.operations[card.key] : resource.data?.counts[card.key as Category];
        return <Link className={'adm-task-group tone-'+card.tone} key={card.key} aria-current={kind===card.key?'page':undefined}
          to={'href' in card?card.href:'/control/platform/operations-center?queue='+card.key}>
          <span className="adm-task-icon"><Icon size={23}/></span><strong><CountUp value={count}/></strong>
          <h2>{card.name}</h2><p>{card.description}</p><span>فتح المجموعة <ArrowUpLeft size={16}/></span>
        </Link>;
      })}
    </div>
    <div id="task-list"><DailyQueue key={kind} kind={kind} onChanged={()=>{resource.refresh();finance.refresh();}}/></div>
  </section>;
}

