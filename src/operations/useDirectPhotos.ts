import { useEffect, useRef, useState } from 'react';
import { prepareDocument } from '../agent-onboarding/api';
import { linkMediaEndpoint } from '../issuance/linkMediaUrl';
import { supabase } from '../supabase';
import type { Context } from '../pages/pos/workspaceModel';
import type { DirectPhoto } from './DirectPhotos';

export function useDirectPhotos(context: Context | null) {
  const [photos, setPhotos] = useState<DirectPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progress,setProgress]=useState(0);
  const state = useRef({ batch: '', drafts: [] as DirectPhoto[], locked: false, generation: 0 });
  const ownerKey = context?.accountId;
  useEffect(() => {
    const currentState = state.current;
    const current = ++currentState.generation;
    setPhotos([]); setError(''); setBusy(false);
    return () => {
      if (currentState.generation !== current) return;
      currentState.generation++;
      currentState.drafts.forEach(photo => URL.revokeObjectURL(photo.preview));
      currentState.drafts = [];
      currentState.batch = '';
      currentState.locked = false;
    };
  }, [ownerKey]);

  function clear() {
    state.current.drafts.forEach(photo => URL.revokeObjectURL(photo.preview));
    state.current.drafts = [];
    state.current.batch = '';
    setPhotos([]);
    setError('');
  }

  async function deleteDraft(id: string, batchId: string, account: string, revision: string) {
    const { error: failure } = await supabase.rpc('oomniah_pos_photo_remove_v1', {
      p_account: account, p_batch: batchId, p_id: id, p_revision: revision,
    });
    if (failure) throw Error('تعذّر حذف الصورة المحفوظة.');
  }

  async function select(files: File[], limit: number) {
    if (!files.length || state.current.locked || !context?.accountId || !context.authorityRevision) return;
    if (state.current.drafts.length + files.length > limit) { setError('عدد الصور يتجاوز الحد المعتمد.'); return; }
    const version = state.current.generation;
    state.current.locked = true; setBusy(true); setError('');
    const batchId = state.current.batch ||= crypto.randomUUID();
    let uploading: string | null = null;
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session || data.session.user.id !== context.userId) throw Error('سجل الدخول مجدداً قبل رفع الصور.');
      for (const file of files) {
        const body = await prepareDocument(file);
        if (version !== state.current.generation) return;
        uploading = crypto.randomUUID();
        const response = await fetch(linkMediaEndpoint() + '/issue-photo', {
          method: 'POST', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(45000), body, headers: {
            Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'image/png',
            'x-link-id': batchId, 'x-media-id': uploading, 'x-media-kind': 'photo',
            'x-authority-revision': context.authorityRevision, 'x-issuance-account': context.accountId,
          },
        });
        const result = await response.json();
        if (!response.ok || result.id !== uploading) throw Error('تعذّر حفظ الصورة على الخادم. اخترها مجدداً.');
        if (version !== state.current.generation) return;
        state.current.drafts = [...state.current.drafts, { id: uploading, name: file.name, preview: URL.createObjectURL(body) }];
        setPhotos(state.current.drafts);
        uploading = null;
      }
    } catch (failure) {
      if (uploading) await deleteDraft(uploading, batchId, context.accountId, context.authorityRevision).catch(() => {});
      if (version === state.current.generation) setError((failure as Error).message || 'تعذّر حفظ الصور.');
    } finally {
      if (version === state.current.generation) { state.current.locked = false; setBusy(false); }
    }
  }

  async function apply(next: (DirectPhoto & {file?: File})[]) {
    const current=state.current;
    if(current.locked||!context?.accountId||!context.authorityRevision)throw Error('تعذّر التحقق من الحساب.');
    const revision=context.authorityRevision, account=context.accountId, generation=current.generation;
    const batch=current.batch ||= crypto.randomUUID();
    const staged: DirectPhoto[]=[];
    const attempts: string[]=[];
    current.locked=true;setBusy(true);setProgress(0);
    try {
      const session=(await supabase.auth.getSession()).data.session;
      if(session?.user.id!==context.userId)throw Error('سجل الدخول مجدداً قبل رفع الصور.');
      const count=next.filter(photo=>photo.file).length;
      for(const photo of next){
        if(!photo.file)continue;
        attempts.push(photo.id);
        try {
          const body=await prepareDocument(photo.file);
          const response=await fetch(linkMediaEndpoint()+'/issue-photo',{method:'POST',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000),
            headers:{Authorization:'Bearer '+session!.access_token,'Content-Type':'image/png','x-link-id':batch,'x-media-id':photo.id,
              'x-media-kind':'photo','x-authority-revision':revision,'x-issuance-account':account},body});
          if(!response.ok||(await response.json()).id!==photo.id)throw Error();
          staged.push({id:photo.id,name:photo.name,preview:URL.createObjectURL(body)});
          setProgress(Math.round(staged.length*100/count));
        }catch{throw Error('تعذّر رفع '+photo.name+'. أعد المحاولة أو أزل هذه الصورة.');}
      }
      if(generation!==current.generation)throw Error('تغير الحساب أثناء رفع الصور.');
      const old=current.drafts;
      const keep=new Set(next.map(photo=>photo.id));
      current.drafts=next.map(photo=>staged.find(item=>item.id===photo.id)??{id:photo.id,name:photo.name,preview:photo.preview});
      setPhotos(current.drafts);
      for(const photo of old){
        if(keep.has(photo.id))continue;
        URL.revokeObjectURL(photo.preview);
        void deleteDraft(photo.id,batch,account,revision).catch(()=>{});
      }
    }catch(failure){
      staged.forEach(photo=>URL.revokeObjectURL(photo.preview));
      await Promise.allSettled(attempts.map(id=>deleteDraft(id,batch,account,revision)));
      throw failure;
    }finally{
      if(generation===current.generation){current.locked=false;setBusy(false);}
    }
  }

  async function remove(photo: DirectPhoto) {
    if (state.current.locked || !context?.accountId || !context.authorityRevision || !state.current.batch) return;
    const version = state.current.generation;
    state.current.locked = true; setBusy(true); setError('');
    try {
      await deleteDraft(photo.id, state.current.batch, context.accountId, context.authorityRevision);
      if (version !== state.current.generation) return;
      state.current.drafts = state.current.drafts.filter(item => item.id !== photo.id);
      URL.revokeObjectURL(photo.preview);
      setPhotos(state.current.drafts);
    } catch (failure) {
      if (version === state.current.generation) setError((failure as Error).message);
    } finally {
      if (version === state.current.generation) { state.current.locked = false; setBusy(false); }
    }
  }
  function restore(batch:string,photos:DirectPhoto[]){
    clear();state.current.batch=batch;state.current.drafts=photos;setPhotos(photos);
  }
  function move(id:string,delta:number){
    const next=[...state.current.drafts],from=next.findIndex(photo=>photo.id===id),to=from+delta;
    if(from<0||to<0||to>=next.length)return;
    [next[from],next[to]]=[next[to],next[from]];state.current.drafts=next;setPhotos(next);
  }
  const payload = () => state.current.drafts.length ? { photo_batch: state.current.batch, photo_ids: state.current.drafts.map(photo => photo.id) } : {};
  return { photos, busy, error, progress, apply, select, remove, clear, restore, move, payload };
}
