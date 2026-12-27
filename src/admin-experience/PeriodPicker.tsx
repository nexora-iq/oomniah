import {Calendar} from './Calendar';
import {useState} from 'react';
import {latinDigits} from '../shared/contactValidation';
import {CalendarDays, ChevronDown} from 'lucide-react';
import {addDays, baghdadDay, customRange, displayDate, type Range} from '../superadmin-v2/dates';
import {periodChoices, standardPeriods, type PeriodPreset} from './period';
import {Button, Modal} from './ui';

export default function PeriodPicker({state, options = standardPeriods, compact = false}: {
  state: {preset: PeriodPreset; range: Range; change: (preset: PeriodPreset, range?: Range) => void};
  options?: PeriodPreset[]; compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState<PeriodPreset>(state.preset);
  const [from, setFrom] = useState('');
  const [through, setThrough] = useState('');
  const [selectingEnd, setSelectingEnd] = useState(false);
  const valid = customRange(from, through, baghdadDay(), true);
  const start = () => {
    setPreset(state.preset);
    setFrom(state.range.from === '0001-01-01' ? baghdadDay() : state.range.from);
    setThrough(state.range.to ? addDays(state.range.to,-1) : baghdadDay());
    setSelectingEnd(false);
    setOpen(true);
  };
  return <>
    <button type="button" className="adm-period-trigger" onClick={start} aria-haspopup="dialog">
      <CalendarDays size={20}/><span><strong>{periodChoices[state.preset]}</strong>
      {!compact && state.range.to && <small>{displayDate(state.range.from)} – {displayDate(addDays(state.range.to,-1))}</small>}</span><ChevronDown size={17}/>
    </button>
    {open && <Modal title="الفترة الإحصائية" onClose={() => setOpen(false)}>
      <div className="adm-period-options">{options.map(option => <button type="button" key={option} aria-pressed={preset === option}
        onClick={() => {setPreset(option);if(option !== 'custom'){state.change(option);setOpen(false);}}}>{periodChoices[option]}</button>)}</div>
      {preset === 'custom' && <>
        <div className="ap-fields adm-date-fields">
          <label>من تاريخ<input type="text" inputMode="text" dir="ltr" placeholder="YYYY-MM-DD" autoComplete="off" maxLength={10} value={from} onChange={event=>setFrom(latinDigits(event.target.value))}/></label>
          <label>إلى تاريخ<input type="text" inputMode="text" dir="ltr" placeholder="YYYY-MM-DD" autoComplete="off" maxLength={10} value={through} onChange={event=>setThrough(latinDigits(event.target.value))}/></label>
        </div>
        <Calendar from={from} to={through} min="1900-01-01" max={baghdadDay()} select={day => {
          if (!selectingEnd) {setFrom(day);setThrough(day);setSelectingEnd(true);}
          else {setFrom(day < from ? day : from);setThrough(day < from ? from : day);setSelectingEnd(false);}
        }}/>
        {!valid && <p role="alert">اختر تاريخ انتهاء يساوي تاريخ البداية أو يأتي بعده.</p>}
      </>}
      <div className="adm-period-footer">
        {preset === 'custom' && <Button disabled={!valid} onClick={() => {if(valid){state.change('custom', valid);setOpen(false);}}}>تطبيق الفترة</Button>}
        <Button kind="quiet" onClick={() => setOpen(false)}>إلغاء</Button>
      </div>
    </Modal>}
  </>;
}

