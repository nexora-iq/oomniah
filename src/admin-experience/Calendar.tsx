import {useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {addDays, baghdadDay, displayDate} from '../superadmin-v2/dates';

const monthNames = ['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول'];
const weekdays = ['أحد','اثن','ثلا','أرب','خمي','جمع','سبت'];
const monthId = (year: number, month: number) => String(year).padStart(4, '0') + '-' + String(month + 1).padStart(2, '0');
export function Calendar({from = '', to = '', min, max, monthOnly = false, select}: {
  from?: string; to?: string; min?: string; max?: string; monthOnly?: boolean; select: (day: string) => void;
}) {
  const today = baghdadDay();
  const earliest = min?.slice(0, 7) || '0001-01';
  const latest = max?.slice(0, 7) || '9999-12';
  const suggested = (/^\d{4}-\d{2}/.test(from) ? from : today).slice(0, 7);
  const [month, setMonth] = useState(suggested < earliest ? earliest : suggested > latest ? latest : suggested);
  const [year, monthNumber] = month.split('-').map(Number);
  const first = month + '-01';
  const lead = new Date(first+'T00:00:00Z').getUTCDay();
  const last = new Date(first + 'T00:00:00Z');
  last.setUTCMonth(monthNumber, 0);
  const length = last.getUTCDate();
  const allowedMonth = (next: string) => next >= earliest && next <= latest;
  const move = (amount: number) => {
    const date = new Date(first + 'T00:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + amount);
    const next=monthId(date.getUTCFullYear(), date.getUTCMonth());
    if (allowedMonth(next)) setMonth(next);
  };
  return <div className="adm-calendar">
    <div className="adm-calendar-head">
      <button type="button" className="ap-icon" disabled={month <= earliest} onClick={() => move(-1)} aria-label="الشهر السابق"><ChevronRight/></button>
      <span className="adm-calendar-month-label" aria-live="polite">{monthNames[monthNumber - 1]}</span>
      <input type="number" aria-label="السنة" min={Number(earliest.slice(0,4))} max={Number(latest.slice(0,4))} key={year} defaultValue={year} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }} onBlur={e => {
        const next = Number(e.target.value);
        const choice = monthId(next, monthNumber - 1);
        if (Number.isInteger(next) && allowedMonth(choice)) setMonth(choice);
        else if (next === Number(earliest.slice(0, 4))) setMonth(earliest);
        else if (next === Number(latest.slice(0, 4))) setMonth(latest);
        else e.target.value = String(year);
      }}/>
      <button type="button" className="ap-icon" disabled={month >= latest} onClick={() => move(1)} aria-label="الشهر التالي"><ChevronLeft/></button>
    </div>
    {monthOnly ? <div className="adm-calendar-grid adm-calendar-months">
      {monthNames.map((name,index) => {
        const choice = monthId(year,index);
        return <button type="button" key={name} disabled={!allowedMonth(choice)} aria-pressed={choice === from} onClick={() => select(choice)}>{name}</button>;
      })}
    </div> : <div className="adm-calendar-grid" onKeyDown={event => {
      const shifts: Record<string, number> = {ArrowLeft: 1, ArrowRight: -1, ArrowDown: 7, ArrowUp: -7};
      const shift = shifts[event.key];
      if (!shift || !(event.target instanceof HTMLButtonElement)) return;
      event.preventDefault();
      const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
      buttons[buttons.indexOf(event.target) + shift]?.focus();
    }}>
      {weekdays.map(day => <span key={day}>{day}</span>)}
      {Array.from({length: lead}, (_, i) => <span key={'space'+i}/>)}
      {Array.from({length}, (_, i) => {
        const day = addDays(first, i);
        const endpoint = day === from || day === to;
        return <button type="button" key={day} disabled={!!min && day < min.slice(0, 10) || !!max && day > max.slice(0, 10)} aria-label={displayDate(day)} aria-pressed={endpoint}
          data-in-range={day > from && day < to} onClick={() => select(day)}>{i+1}</button>;
      })}
    </div>}
  </div>;
}

