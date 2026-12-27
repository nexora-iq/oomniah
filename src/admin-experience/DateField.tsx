import {useEffect, useId, useRef, useState, type ComponentPropsWithoutRef} from 'react';
import {CalendarDays, Clock} from 'lucide-react';
import {Calendar} from './Calendar';
import {displayDate} from '../superadmin-v2/dates';
import {latinDigits} from '../shared/contactValidation';
import './experience10.css';
import './formControls.css';
import {pickerPopover,useFieldPopup} from './useFieldPopup';

type Kind = 'date' | 'datetime-local' | 'month' | 'time';
type Props = Omit<ComponentPropsWithoutRef<'input'>, 'type'> & {type: Kind};
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

function fieldLabel(value: string, type: Kind) {
  if (!value) return {date: 'اختر التاريخ', month: 'اختر الشهر', time: 'اختر الوقت', 'datetime-local': 'اختر التاريخ والوقت'}[type];
  if (type === 'time') return value;
  if (type === 'month') {
    const date = new Date(value + '-01T00:00:00Z');
    return Number.isNaN(+date) ? value : new Intl.DateTimeFormat('ar-IQ', {month:'long',year:'numeric',timeZone:'UTC'}).format(date);
  }
  return displayDate(value.slice(0,10)) + (type === 'datetime-local' ? ' · ' + value.slice(11) : '');
}

export default function DateField({type, id, value, defaultValue, onInvalid, className='', ...props}: Props) {
  const panelId = useId();
  const field = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [uncontrolled, setUncontrolled] = useState(String(defaultValue ?? ''));
  const rawSelection = value == null ? uncontrolled : String(value);
  const selected = type === 'datetime-local' ? rawSelection.replace(' ','T') : rawSelection;
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState('');
  const [hour, setHour] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [label, setLabel] = useState('');
  const hasTime = type === 'time' || type === 'datetime-local';
  const dateValue = type === 'datetime-local' ? day + 'T' + hour : hour;
  const timeValid = !!((type === 'time' || day) && timePattern.test(hour) &&
    (!props.min || dateValue >= String(props.min)) && (!props.max || dateValue <= String(props.max)));

  useEffect(() => {
    const labels = trigger.current?.labels;
    setLabel(Array.from(labels ?? [], item => {
      const copy = item.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('.adm-date,.adm-date-button').forEach(node => node.remove());
      return copy.textContent?.trim() ?? '';
    }).filter(Boolean).join('، '));
    const input = field.current;
    const form = input?.form;
    const reset = () => window.requestAnimationFrame(() => {setUncontrolled(input?.value ?? '');setInvalid(false);});
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, []);

  useFieldPopup(open,panel,trigger,{minWidth:330,maxWidth:330});
  useEffect(() => {
    if (!open) return;
    panel.current?.focus({preventScroll:true});
    const outside = (event: PointerEvent) => {if (!root.current?.contains(event.target as Node)) setOpen(false);};
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus({preventScroll: true});
  }
  function apply(next: string) {
    const target = field.current;
    if (!target) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(target, next);
    setUncontrolled(target.value);
    target.dispatchEvent(new Event('input',{bubbles:true}));
    setInvalid(false);
    close();
  }
  function show() {
    if (open) {close();return;}
    setDay(type === 'time' ? '' : selected.slice(0, 10));
    setHour(type === 'time' ? selected : selected.slice(11) || '00:00');
    setOpen(true);
  }

  return <span ref={root} dir="rtl" className={'adm-date '+className} onKeyDown={event => {
    if (event.key === 'Escape' && open) {event.preventDefault();event.stopPropagation();close();}
  }} onBlur={event => {
    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <input {...props} type={type} ref={field} value={value} defaultValue={defaultValue} hidden inert tabIndex={-1}
      aria-hidden="true" className="adm-date-field" onInvalid={event => {
        event.preventDefault();
        setInvalid(true);
        trigger.current?.focus();
        onInvalid?.(event);
      }}/>
    <button id={id} type="button" ref={trigger} className="adm-select-button adm-date-button" data-field-picker
      aria-label={[props['aria-label'] || label,fieldLabel(selected,type)].filter(Boolean).join('، ')}
      aria-labelledby={props['aria-labelledby']} aria-expanded={open} aria-controls={open ? panelId : undefined}
      aria-invalid={invalid || undefined} aria-required={props.required} aria-haspopup="dialog" disabled={props.disabled || props.readOnly} onClick={show}>
      <span>{fieldLabel(selected,type)}</span>{type === 'time' ? <Clock size={17} aria-hidden="true"/> : <CalendarDays size={17} aria-hidden="true"/>}
    </button>
    {open && <div ref={panel} id={panelId} popover={pickerPopover}
      className="adm-date-popup" tabIndex={-1} role="dialog" aria-label="اختيار التاريخ أو الوقت">
      {type !== 'time' && <Calendar from={day} min={props.min ? String(props.min) : undefined} max={props.max ? String(props.max) : undefined}
        monthOnly={type === 'month'} select={next => type === 'datetime-local' ? setDay(next) : apply(next)}/>}
      {hasTime && <label className="adm-date-time">الوقت (ساعة ودقيقة)
        <input type="text" inputMode="text" dir="ltr" size={5} maxLength={5} value={hour} placeholder="00:00"
          onKeyDown={event => {if (event.key === 'Enter') {event.preventDefault();if(timeValid) apply(dateValue);}}}
          onChange={event => setHour(latinDigits(event.currentTarget.value))}/>
      </label>}
      <div className="adm-date-actions">
        {hasTime && <button className="ap-button ap-primary" type="button" disabled={!timeValid} onClick={() => apply(dateValue)}>تطبيق</button>}
        {selected && <button className="ap-button ap-quiet" type="button" onClick={() => apply('')}>مسح الاختيار</button>}
        <button className="ap-button ap-quiet" type="button" onClick={close}>إغلاق</button>
      </div>
    </div>}
  </span>;
}
