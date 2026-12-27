import {useEffect, useRef, useState} from 'react';
import {Button} from './ui';
import './formControls.css';

export function useInlineDecision() {
  const [decision, setDecision] = useState<{message:string; complete:(text:string)=>void; reason:boolean}>();
  const [reason, setReason] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (decision) panel.current?.focus();
    else if (previous.current?.isConnected) {
      previous.current.focus({preventScroll:true});
      previous.current = null;
    }
  }, [decision]);

  function finish() {
    setDecision(undefined);
  }
  function ask(message:string, complete:(text:string)=>void, options?:{reason:boolean}) {
    if (decision) return;
    previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setReason('');
    setDecision({message,complete,reason:!!options?.reason});
  }
  const normalized = reason.trim();
  const confirmation = decision && <div className="adm-confirm-panel" tabIndex={-1} ref={panel} role="group"
    aria-label={decision.message} onKeyDown={event => {
      if (event.key === 'Escape') {event.preventDefault();event.stopPropagation();finish();}
    }}>
    <p>{decision.message}</p>
    {decision.reason && <label>سبب الإيقاف<textarea rows={2} value={reason} onChange={event => setReason(event.target.value)}/></label>}
    <div className="adm-confirm-actions">
      <Button kind="danger" disabled={decision.reason && normalized.length < 10} onClick={() => {
        finish();
        decision.complete(normalized);
      }}>تأكيد الإجراء</Button>
      <Button kind="quiet" onClick={finish}>إلغاء</Button>
    </div>
  </div>;
  return {ask, confirmation, decisionPending:!!decision};
}
