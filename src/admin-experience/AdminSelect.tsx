import {useCallback, useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type KeyboardEvent} from 'react';
import {Check, ChevronDown} from 'lucide-react';

import './polish10.css';
import {pickerPopover,useFieldPopup} from './useFieldPopup';
import {useReducedMotion} from './motion';

type Option = {index: number; text: string; group?: string; disabled: boolean};
type Props = ComponentPropsWithoutRef<'select'>;

export default function AdminSelect(props: Props) {
  if (props.multiple || (props.size ?? 0) > 1) return <select {...props}/>;
  return <Dropdown {...props}/>;
}

function Dropdown({id, onInvalid, ...props}: Props) {
  const listId = useId();
  const native = useRef<HTMLSelectElement>(null);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [state, setState] = useState({text: '', label: '', index: -1, options: [] as Option[]});
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const [invalid, setInvalid] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);

  const sync=useCallback(()=>{
    const field = native.current;
    if (!field) return;
    const options = Array.from(field.options, (option, index) => {
      const group = option.closest('optgroup');
      return {index, text: option.label, group: group?.label, disabled: option.disabled || !!group?.disabled};
    });
    const label = Array.from(field.labels ?? []).map(element => {
      const copy = element.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('.adm-select').forEach(node => node.remove());
      return copy.textContent?.trim();
    }).filter(Boolean).join(' ');
    const externalLabel = id ? Array.from(document.querySelectorAll<HTMLLabelElement>('label')).find(element => element.htmlFor === id)?.textContent?.trim() : undefined;
    const next = {options, index: field.selectedIndex, text: field.selectedOptions[0]?.label ?? '', label: label || externalLabel || ''};
    setState(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
  },[id]);

  useEffect(sync, [sync,props.children,props.value,props.disabled]);
  useEffect(()=>{
    // A wrapping label must activate only the custom trigger. The hidden field is for FormData and validation.
    const labels=Array.from(native.current?.labels??[]);
    const redirect=(event:MouseEvent)=>{
      if(!(event.target instanceof Element)||event.target.closest('button,input,select,textarea,a,[role=option]'))return;
      if(root.current?.contains(event.target))return;
      event.preventDefault();
      button.current?.click();
    };
    labels.forEach(label=>label.addEventListener('click',redirect));
    return()=>labels.forEach(label=>label.removeEventListener('click',redirect));
  },[]);
  useEffect(() => {
    const form = native.current?.form;
    const afterReset = () => window.requestAnimationFrame(sync);
    form?.addEventListener('reset', afterReset);
    return () => form?.removeEventListener('reset', afterReset);
  }, [sync]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const reducedMotion = useReducedMotion();
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  const searchable = state.options.length >= 9;
  const visible = state.options.filter(option => option.text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const enabled = visible.filter(option => !option.disabled);
  const popup = useRef<HTMLDivElement>(null);
  useFieldPopup(open,popup,button,{minWidth:196,maxHeight:334});
  useEffect(() => {
    if (open && searchable) search.current?.focus();
  }, [open, searchable]);
  useEffect(() => {
    if (open && active >= 0) popup.current?.querySelector('[data-active="true"]')?.scrollIntoView({block: 'nearest',container:'nearest'} as ScrollIntoViewOptions);
  }, [active, open]);

  function show() {
    if (props.disabled) return;
    window.clearTimeout(closeTimer.current);
    setClosing(false);
    setQuery('');
    setActive(state.options.find(option => option.index === state.index && !option.disabled)?.index ??
      state.options.find(option => !option.disabled)?.index ?? -1);
    setOpen(true);
  }

  function close() {
    if (!open || closing) return;
    if (reducedMotion) setOpen(false);
    else {
      setClosing(true);
      window.clearTimeout(closeTimer.current);
      closeTimer.current = window.setTimeout(() => {setOpen(false);setClosing(false);}, 120);
    }
    button.current?.focus();
  }

  function choose(index: number) {
    const field = native.current;
    if (closing || !field || !enabled.some(option => option.index === index)) return;
    if (field.selectedIndex !== index) {
      field.selectedIndex = index;
      field.dispatchEvent(new Event('change', {bubbles: true}));
      sync();
    }
    setInvalid(false);
    close();
  }

  function keyboard(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      show();
    } else if (open && (event.key === 'ArrowDown' || event.key === 'ArrowUp' ||
      (event.target !== search.current && ['Home', 'End'].includes(event.key)))) {
      event.preventDefault();
      const current = enabled.findIndex(option => option.index === active);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1 :
        Math.max(0, Math.min(enabled.length - 1, current + (event.key === 'ArrowDown' ? 1 : -1)));
      setActive(enabled[next]?.index ?? -1);
    } else if (open && (event.key === 'Enter' || (event.key === ' ' && event.target !== search.current))) {
      event.preventDefault();
      choose(active);
    }
  }

  const activeId = open && active >= 0 ? listId + '-' + active : undefined;
  return <span ref={root} className="adm-select" onBlur={event => {
    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <select {...props} id={id ? id + '-field' : undefined} ref={native} className="adm-select-field"
      aria-hidden="true" tabIndex={-1} hidden inert onClick={event=>event.preventDefault()} onInvalid={event => {
        event.preventDefault();
        setInvalid(true);
        button.current?.focus();
        onInvalid?.(event);
      }}/>
    <button ref={button} id={id} className={'adm-select-button ' + (props.className ?? '')} type="button"
      role="combobox" aria-haspopup="listbox" aria-controls={open ? listId : undefined}
      aria-expanded={open&&!closing} aria-labelledby={props['aria-labelledby']}
      aria-label={props['aria-label'] ?? (state.label ? state.label + '، ' + state.text : state.text || 'اختر')}
      aria-required={props.required} aria-invalid={invalid || undefined} aria-activedescendant={activeId}
      disabled={props.disabled} onKeyDown={keyboard} onClick={() => open ? close() : show()}>
      <span>{state.text || 'اختر'}</span><ChevronDown size={16} aria-hidden="true"/>
    </button>
    {open && <div ref={popup} className="adm-select-popup" popover={pickerPopover} data-closing={closing}>
      {searchable && <input ref={search} type="search" role="combobox" aria-label="ابحث في الخيارات"
        aria-expanded={!closing} aria-controls={listId} aria-activedescendant={activeId} aria-autocomplete="list"
        placeholder="ابحث في الخيارات" value={query} onKeyDown={keyboard} onChange={event => {
          const value = event.target.value;
          setQuery(value);
          setActive(state.options.find(option => !option.disabled &&
            option.text.toLocaleLowerCase().includes(value.trim().toLocaleLowerCase()))?.index ?? -1);
        }}/>}
      <div id={listId} role="listbox" aria-label={state.label || 'الخيارات'} className="adm-select-options">
        {visible.map(option => <div key={option.index} id={listId + '-' + option.index} role="option"
          aria-selected={option.index === state.index} aria-disabled={option.disabled || undefined}
          data-active={option.index === active} onMouseDown={event => event.preventDefault()}
          onClick={() => choose(option.index)}>
          <span>{option.group && <small>{option.group} · </small>}{option.text}</span>
          {option.index === state.index && <Check size={15} aria-hidden="true"/>}
        </div>)}
        {!visible.length && <p role="status">لا توجد خيارات مطابقة.</p>}
      </div>
    </div>}
  </span>;
}
