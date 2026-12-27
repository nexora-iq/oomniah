import type {ComponentProps} from 'react';
import {Modal} from './ui';
import './detail-sheet.css';

type Props = Pick<ComponentProps<typeof Modal>, 'title' | 'children' | 'footer' | 'onClose' | 'closeDisabled'>;

export default function DetailSheet(props: Props) {
  return <Modal {...props} className="om-detail-sheet" dismissOnBackdrop/>;
}

export function DetailSkeleton() {
  return <div className="om-detail-skeleton" role="status" aria-label="جارٍ تحميل التفاصيل">
    {[0, 1, 2].map(card => <div key={card}><span/><span/><span/></div>)}
  </div>;
}
