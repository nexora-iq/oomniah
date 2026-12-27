import { supabase } from '../supabase';
import { type Gift } from './policy';
import { readGiftRecord } from '../security/publicData';
import { SECURITY_RPC_V1 } from '../security/client';
import { issuanceEnabled } from '../issuance/runtimeLifecycle';

type Request = { controller: AbortController; consumers: number; promise: Promise<Gift> };
const pending = new Map<string, Request>();

// Deduplicate only in-flight reads (including StrictMode); never cache access status.
export function acquireGift(shortId: string) {
  let request = pending.get(shortId);
  if (!request) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const entry: Request = { controller, consumers: 0, promise: undefined! };
    entry.promise = (async () => {
      try {
        const result = await readGiftRecord(supabase, shortId, SECURITY_RPC_V1, controller.signal, undefined, issuanceEnabled);
        if (result.outcome === 'activation_expired') throw new Error('انتهت مهلة تفعيل الهدية. تواصل مع أمنية.');
        if (result.outcome === 'maintenance') throw new Error('روابط الهدايا تحت الصيانة مؤقتاً. أعد المحاولة بعد انتهائها.');
        if (result.outcome === 'blocked') throw new Error('تم إيقاف هذا الرابط من قبل الإدارة.');
        if (result.outcome === 'expired') throw new Error('انتهت صلاحية الهدية. يمكنك التواصل مع أمنية لتجديدها.');
        if (!result.gift) throw new Error('لم نعثر على هذه الهدية. تأكد من الرابط.');
        return result.gift;
      } catch (error) {
        if (error instanceof Error && error.message === 'GIFT_READ_UNAVAILABLE') {
          throw new Error('تعذّر الاتصال للتحقق من الهدية. تحقق من الإنترنت وحاول مجدداً.');
        }
        throw error;
      } finally {
        clearTimeout(timeout);
        if (pending.get(shortId) === entry) pending.delete(shortId);
      }
    })();
    request = entry;
    pending.set(shortId, entry);
  }
  request.consumers++;
  const current = request;
  let released = false;
  return {
    promise: current.promise,
    release() {
      if (released) return;
      released = true;
      current.consumers--;
      queueMicrotask(() => {
        if (!current.consumers && pending.get(shortId) === current) {
          pending.delete(shortId);
          current.controller.abort();
        }
      });
    },
  };
}
