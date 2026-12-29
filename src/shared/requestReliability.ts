type FailureDetails = {
 status?: number;
 code?: string;
 name?: string;
 retryAfter?: number;
};

const temporaryCodes = new Set([
 'AUTH_BACKEND_UNAVAILABLE', 'GATEWAY_UPSTREAM_UNAVAILABLE', 'GATEWAY_UPSTREAM_TIMEOUT',
 'PGRST000', 'PGRST001', 'PGRST002', 'PGRST003',
 '57014', '53300', '55P03', '57P01', '57P02', '57P03',
]);

export function requestFailure(error: unknown) {
 const {status, code, name, retryAfter} = (error ?? {}) as FailureDetails;
 if (status === 429 || code === 'AUTH_RATE_LIMITED' || code === 'RATE_LIMITED') {
  return {kind: 'limited' as const, retryAfter};
 }
 if (status === 0 || status === 408 || (status !== undefined && status >= 500) ||
     temporaryCodes.has(code ?? '') || name === 'TypeError' || name === 'TimeoutError' ||
     name === 'AbortError' || name === 'AuthRetryableFetchError' || name === 'LockAcquireTimeoutError') {
  return {kind: 'temporary' as const, retryAfter};
 }
 if (status === 401) return {kind: 'session' as const, retryAfter};
 if (status === 403 || code === '42501') return {kind: 'forbidden' as const, retryAfter};
 return {kind: 'other' as const, retryAfter};
}

export function retryAfterSeconds(header: string | null, seconds?: unknown) {
 if (typeof seconds === 'number' && Number.isFinite(seconds)) return Math.max(0, seconds);
 if (!header) return undefined;
 const value = Number(header);
 if (Number.isFinite(value)) return Math.max(0, value);
 const date = Date.parse(header);
 return Number.isFinite(date) ? Math.max(0, (date - Date.now()) / 1000) : undefined;
}

export function readFailureMessage(error: unknown) {
 switch (requestFailure(error).kind) {
  case 'limited': return 'طلبات كثيرة مؤقتاً. انتظر قليلاً ثم أعد المحاولة.';
  case 'temporary': return 'تعذّر الوصول إلى الخدمة مؤقتاً. أعد المحاولة بعد قليل.';
  case 'session': return 'تعذّر تأكيد الجلسة. تحقّق من تسجيل الدخول.';
  case 'forbidden': return 'هذا الإجراء غير متاح بصلاحيات الحساب الحالية.';
  default: return undefined;
 }
}

export async function boundedRequest<T>(
 run: (signal: AbortSignal) => Promise<T>,
 timeout: number,
 signal?: AbortSignal,
): Promise<T> {
 signal?.throwIfAborted();
 const controller = new AbortController();
 const cancel = () => controller.abort(signal?.reason);
 const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeout);
 signal?.addEventListener('abort', cancel, {once: true});
 try {
  return await run(controller.signal);
 } finally {
  clearTimeout(timer);
  signal?.removeEventListener('abort', cancel);
 }
}

export function waitToRetry(delay: number, signal?: AbortSignal) {
 return new Promise<void>((resolve, reject) => {
  signal?.throwIfAborted();
  const cancel = () => {
   clearTimeout(timer);
   reject(signal?.reason);
  };
  const timer = setTimeout(() => {
   signal?.removeEventListener('abort', cancel);
   resolve();
  }, delay);
  signal?.addEventListener('abort', cancel, {once: true});
 });
}

/** Call only for reads, including POST RPCs with a read-only contract. */
export async function retryRead<T>(
 read: () => Promise<T>,
 {signal, delays = [450, 1100], maxWait = 3500}: {signal?: AbortSignal; delays?: number[]; maxWait?: number} = {},
): Promise<T> {
 for (let attempt = 0; ; attempt++) {
  signal?.throwIfAborted();
  try {
   return await read();
  } catch (error) {
   const {kind, retryAfter} = requestFailure(error);
   if (attempt >= delays.length || (kind !== 'temporary' && kind !== 'limited')) throw error;
   const delay = Math.max(delays[attempt], (retryAfter ?? 0) * 1000, kind === 'limited' ? 1000 : 0);
   if (delay > maxWait) throw error;
   await waitToRetry(delay, signal);
  }
 }
}
