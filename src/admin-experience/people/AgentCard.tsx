import ActionMenu from '../ActionMenu';
import {ArrowUpLeft, BadgeCheck, ChartNoAxesColumn, Gift, Phone, MessageCircle, Store, Wallet} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useAuthoritySession} from '../../authority/client';
import {phoneNumber} from '../model';
import {CountUp} from '../CountUp';
import {Status} from '../ui';
import {personPath, type Agent} from './api';
import {BlockAction} from './shared';

const goalLabels = {achieved:'حقق الهدف',not_achieved:'لم يحقق الهدف',in_progress:'قيد الإنجاز',exempt:'معفى من الهدف'};
export default function AgentCard({agent, onChanged}: {agent:Agent;onChanged:()=>void}) {
  const owner = useAuthoritySession()?.owner;
  const phone = phoneNumber(agent.phone);
  const goal = agent.goal;
  const progress = goal?.progress ?? (goal?.minimum ? Math.round(goal.count * 100 / goal.minimum) : 0);
  const open = personPath('agent',agent.user_id);
  const mode = agent.mode === 'agent_collects' ? 'A' : agent.mode === 'platform_collects' ? 'B' : null;
  const active = agent.account_state === 'active';
  return <article className="ap-card adm-agent-card">
    <header className="adm-agent-header">
      <span className="adm-store-photo"><Store size={26}/>{agent.avatar_url && <img src={agent.avatar_url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true;}}/>}</span>
      <div className="adm-agent-name"><h2 title={agent.business_name}>{agent.business_name || 'متجر غير مسجل'}</h2><p title={agent.name}>{agent.name}</p></div>
      <div className="adm-agent-badges"><Status tone={active?'green':'amber'}>{active?'نشط':'موقوف'}</Status>{mode&&<Status tone="violet">عقد <bdi>{mode}</bdi></Status>}</div>
    </header>
    <dl className="adm-card-facts">
      <div><dt><Gift size={16}/>المبيعات</dt><dd><CountUp value={agent.sold_count}/></dd></div>
      <div><dt><ChartNoAxesColumn size={16}/>قيمة المبيعات</dt><dd><CountUp value={agent.sales_iqd} currency/></dd></div>
      <div><dt><BadgeCheck size={16}/>أرباح الوكيل</dt><dd><CountUp value={agent.agent_iqd} currency/></dd></div>
      <div><dt><Wallet size={16}/>{mode==='A'?'حصة أمنية المتبقية':mode==='B'?'مستحقات الوكيل':'المستحقات'}</dt><dd><CountUp value={mode==='A'?agent.due_iqd:agent.payable_iqd} currency/></dd></div>
    </dl>
    <div className="adm-agent-progress">
      {goal?<><div><span>الهدف الشهري <CountUp value={goal.count}/> / <CountUp value={goal.minimum}/></span><b>{goal.exempt?goalLabels.exempt:goal.status?goalLabels[goal.status]:null}</b></div>
      <div><progress max={100} value={Math.min(100,progress)} aria-label="إنجاز الهدف الشهري"/><CountUp value={progress} suffix="%"/></div></>:<small>يتوفر الهدف بعد الربط المالي.</small>}
      {owner&&active&&goal?.review_required&&<Status tone="amber">الهدف يحتاج مراجعة</Status>}
    </div>
    <footer className="adm-card-actions">
      <Link className="ap-button ap-primary" to={open}>عرض التفاصيل<ArrowUpLeft size={18}/></Link>
      {phone&&<><a className="ap-icon" href={'tel:'+phone} aria-label="اتصال"><Phone size={18}/></a><a className="ap-icon" href={'https://wa.me/'+phone.slice(1)} target="_blank" rel="noopener noreferrer" aria-label="واتساب"><MessageCircle size={18}/></a></>}
      <ActionMenu label="إجراءات إضافية">
        <Link to={open+'&tab=performance'}>الأداء والأهداف</Link>
        {agent.can_finance&&<Link to={open+'&tab=finance'}>السجل المالي</Link>}
        {agent.can_state&&<BlockAction portal user={agent.user_id} kind="agent" status={agent.account_state} onChanged={onChanged}/>}
      </ActionMenu>
    </footer>
  </article>;
}

