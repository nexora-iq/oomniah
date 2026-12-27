import {useCallback, useEffect, useState} from 'react';
import {useAuthoritySession} from '../authority/client';
import {recordDetail, type Area, type Detail, type RecordKind} from './api';

export function useRecordDetail(area: Area, kind: RecordKind | null, id: string | null, offset = 0) {
  const {revision, user_id} = useAuthoritySession()!;
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [result, setResult] = useState<{key: string; data?: Detail; error?: string}>();
  const key = JSON.stringify([user_id, revision, area, kind, id]);
  const refresh = useCallback(() => setRefreshIndex(n => n + 1), []);

  useEffect(() => {
    if (!id || !kind || !revision) return;
    const request = new AbortController();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(15000)]);
    void recordDetail(revision, area, kind, id, offset, signal).then(data => {
      if (!request.signal.aborted) setResult({key, data});
    }).catch((failure: Error) => {
      if (!request.signal.aborted) {
        setResult(previous => ({key, data: previous?.key === key ? previous.data : undefined, error: failure.message}));
      }
    });
    return () => request.abort();
  }, [key, revision, area, kind, id, offset, refreshIndex]);

  useEffect(() => {
    if (!id) return;
    window.addEventListener('oomniah:records-changed', refresh);
    return () => window.removeEventListener('oomniah:records-changed', refresh);
  }, [id, refresh]);

  return {data: result?.key === key ? result.data : undefined, error: result?.key === key ? result.error : undefined, refresh};
}
