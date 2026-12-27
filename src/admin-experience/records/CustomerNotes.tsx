import {useEffect, useState} from 'react';
import {recordDetail, type Detail} from '../../records/api';
import {useAuthoritySession} from '../../authority/client';
import {Card, Empty, ErrorState, Loading} from '../ui';
import {displayTime} from './api';

export default function CustomerNotes({id}: {id: string}) {
  const authority = useAuthoritySession()!;
  const [notes, setNotes] = useState<Detail['record']['notes']>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    void recordDetail(authority.revision ?? '', 'admin', 'customer', id).then(result => {
      if (current) setNotes(result.record.notes ?? []);
    }).catch(error => {
      if (current) setError(error.message);
    });
    return () => {current = false;};
  }, [id, authority.revision, authority.user_id, attempt]);
  return <Card><h3>الملاحظات الداخلية</h3>
    {error ? <ErrorState message={error} retry={() => setAttempt(n => n + 1)}/> :
      !notes ? <Loading/> : notes.length ? notes.map(note => <article key={note.id} className="adm-detail-group">
        <p className="record-message">{note.body}</p><small>{note.actor_name} · {displayTime(note.created_at)}</small>
      </article>) : <Empty>لا توجد ملاحظات مسجلة.</Empty>}
  </Card>;
}
