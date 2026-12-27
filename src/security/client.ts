import {themeDisplayName} from '../theme-management/displayNames';
import { supabase } from '../supabase';
import { PUBLIC_CATALOG_FIELDS, type CatalogKind } from './publicData';

// Deliberately OFF until actual-schema review, RPC rollout and staging acceptance.
// Once enabled, an RPC failure is a failure, never a downgrade to legacy permissions.
export const SECURITY_RPC_V1 = import.meta.env.VITE_SECURITY_RPC_V1 === 'true';

export async function readPublicRows(kind: CatalogKind, signal?: AbortSignal): Promise<{ data: any[] | null; error: any }> {
  if (SECURITY_RPC_V1) {
    const rpc = supabase.rpc('oomniah_catalog_v1', { p_kind: kind });
    const { data, error } = await (signal ? rpc.abortSignal(signal) : rpc);
    return { data: Array.isArray(data) ? (kind==='themes'?data.map(row=>({...row,name:themeDisplayName(row.slug,row.name)})):data) : null, error: error || (!Array.isArray(data) ? new Error('CATALOG_UNAVAILABLE') : null) };
  }
  // Preserve legacy schema compatibility until review, then project in memory.
  // Backend disclosure is closed only by the v1 RPC + cutover migration.
  const fields = kind === 'settings' || kind === 'platform_settings' ? PUBLIC_CATALOG_FIELDS[kind] : '*';
  let query = supabase.from(kind).select(fields);
  if (kind === 'themes') query = query.eq('status','active');
  if (kind === 'settings' || kind === 'platform_settings') query = query.eq('id',1);
  else query = query.order('created_at', { ascending: false });
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  const keys = PUBLIC_CATALOG_FIELDS[kind].split(',');
  const rows=kind==='themes'&&Array.isArray(data)?data.filter(row=>(row as unknown as {catalog_hidden?:boolean} | null)?.catalog_hidden!==true):data;
  return { data: Array.isArray(rows) ? rows.map((row: unknown) => {
    if (!row || typeof row !== 'object') return {};
    const record = row as Record<string, unknown>;
    const projected = Object.fromEntries(keys.filter(key => Object.hasOwn(record,key)).map(key => [key,record[key]]));
    if(kind==='themes'&&typeof projected.name==='string')projected.name=themeDisplayName(typeof projected.slug==='string'?projected.slug:undefined,projected.name);
    return projected;
  }) : null, error };
}

export async function readPublicRow(kind: CatalogKind, field?: string, value?: string, signal?: AbortSignal) {
  if (kind === 'verified_pages' && field === 'handle') {
    if (SECURITY_RPC_V1) return supabase.rpc('oomniah_verified_page_v1', { p_handle: value });
    // Certificate lookups must not depend on the first 1000 catalogue entries.
    return supabase.from('verified_pages').select(PUBLIC_CATALOG_FIELDS.verified_pages).ilike('handle',value ?? '').maybeSingle();
  }
  const { data, error } = await readPublicRows(kind,signal);
  return { data: field ? data?.find(row => field === 'handle'
    ? typeof row[field] === 'string' && row[field].toLowerCase() === value?.toLowerCase() : row[field] === value) : data?.[0], error };
}

export async function ownedUploadPath(filename: string): Promise<string> {
  if (!SECURITY_RPC_V1) return filename;
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('يلزم تسجيل الدخول لرفع الملف.');
  // Public media URLs must not reveal the gift creator's Auth UUID.
  // Storage ownership is enforced by owner_id, never inferred from this path.
  return `uploads/${crypto.randomUUID()}/${filename}`;
}

// Task15A metadata found oomniah_media (public), not songs. Only NEW uploads
// use this destination; existing song URLs are never rewritten. No error fallback.
export const SONGS_BUCKET = import.meta.env.VITE_SECURITY_SONG_BUCKET === 'songs' ? 'songs' : 'oomniah_media';

export function appendOperationalEvent(event: { admin_name: string; pos_name: string; action_type: string; details: string }) {
  return SECURITY_RPC_V1
    ? supabase.rpc('oomniah_append_event_v1', { p_kind: event.action_type, p_details: event.details, p_pos_name: event.pos_name })
    : supabase.from('system_logs').insert([event]);
}
