/** Resources owned by one mounted story. Pending work from replay cannot enter the next run. */
export function storyLifetime() {
  const lifetime = new AbortController();
  const timers = new Set(), frames = new Set();
  return {
    signal: lifetime.signal,
    listen(target, type, callback, options) {
      target.addEventListener(type, callback, {...options, signal: lifetime.signal});
    },
    later(callback, delay) {
      const id = setTimeout(() => { timers.delete(id); callback(); }, delay);
      timers.add(id);
      return id;
    },
    cancel(id) { clearTimeout(id); timers.delete(id); },
    frame(callback) {
      const id = requestAnimationFrame(time => { frames.delete(id); callback(time); });
      frames.add(id);
      return id;
    },
    clear() {
      for (const id of timers) clearTimeout(id);
      for (const id of frames) cancelAnimationFrame(id);
      timers.clear();
      frames.clear();
    },
    dispose() { lifetime.abort(); this.clear(); },
  };
}
