export type MessageTemplate = { id: string; text: string; category: string };
export type SongTemplate = { id: string; title: string; url: string; start: number };
export type Draft = { id: string; date: string; title: string; data: Record<string, unknown> };
let scope = '';
const keys = ['messages', 'songs', 'drafts'];
function key(kind: string) { if (!scope) throw new Error('لم يحدد نطاق الحساب.'); return 'oomniah:pos:v2:' + scope + ':' + kind; }
function read<T>(kind: string): T[] {
  try { const p = JSON.parse(sessionStorage.getItem(key(kind)) || '{}'); return p.expires > Date.now() && Array.isArray(p.rows) ? p.rows.filter((row: { expiresAt?: number }) => row && typeof row.expiresAt === 'number' && row.expiresAt > Date.now()).slice(0, 20) : []; }
  catch { return []; }
}
function write(kind: string, rows: unknown[]) { sessionStorage.setItem(key(kind), JSON.stringify({ expires: Date.now() + 86400000, rows: rows.slice(0, 20) })); }
function add(kind: string, row: object) { write(kind, [{ ...row, id: crypto.randomUUID(), date: new Date().toLocaleString('ar-IQ'), expiresAt: Date.now() + 86400000 }, ...read(kind)]); }
function remove(kind: string, id: string) { write(kind, read<{ id: string }>(kind).filter(row => row.id !== id)); }
export const POSStorage = {
  configure(userId: string, branchId: string) { scope = encodeURIComponent(userId) + ':' + encodeURIComponent(branchId); },
  clear() { keys.forEach(kind => sessionStorage.removeItem(key(kind))); },
  getMessages: () => read<MessageTemplate>('messages'), saveMessage: (row: Omit<MessageTemplate, 'id'>) => add('messages', row), deleteMessage: (id: string) => remove('messages', id),
  getSongs: () => read<SongTemplate>('songs'), saveSong: (row: Omit<SongTemplate, 'id'>) => add('songs', row), deleteSong: (id: string) => remove('songs', id),
  getDrafts: () => read<Draft>('drafts'),
  saveDraft(title: string, data: Record<string, unknown>, includePrivate = false) {
    const allowed = ['theme_id', 'duration_type', 'recipient_gender'];
    if (includePrivate) allowed.push('sender_name', 'recipient_name', 'message', 'song_url', 'song_start_seconds');
    add('drafts', { title: title.slice(0, 80), data: Object.fromEntries(Object.entries(data).filter(([field]) => allowed.includes(field))) });
  },
  deleteDraft: (id: string) => remove('drafts', id),
};
