// Older Android WebViews have AbortController without the newer signal helpers.
if (typeof AbortSignal.timeout !== 'function') {
  AbortSignal.timeout = (milliseconds: number): AbortSignal => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), milliseconds);
    return controller.signal;
  };
}

if (typeof AbortSignal.any !== 'function') {
  AbortSignal.any = (signals: AbortSignal[]): AbortSignal => {
    const controller = new AbortController();
    const aborted = signals.find(signal => signal.aborted);
    if (aborted) {
      controller.abort(aborted.reason);
      return controller.signal;
    }

    const forwardAbort = (event: Event) => {
      const source = event.currentTarget as AbortSignal;
      for (const signal of signals) signal.removeEventListener('abort', forwardAbort);
      controller.abort(source.reason);
    };
    for (const signal of signals) signal.addEventListener('abort', forwardAbort, { once: true });
    return controller.signal;
  };
}

if (typeof AbortSignal.prototype.throwIfAborted !== 'function') {
  AbortSignal.prototype.throwIfAborted = function (this: AbortSignal) {
    if (this.aborted) throw this.reason ?? new DOMException('Request cancelled', 'AbortError');
  };
}
