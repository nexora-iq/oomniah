import { supabase } from '../supabase';

export type Plan = {
  code: string; label: string; days: number | null; months: number | null;
  unlimited: boolean; capture: boolean; sort: number; active: boolean; amount_iqd: number;
};
export type CatalogTheme = {
  id: string; name: string; slug: string; description?: string; img_url?: string; cover_id?:string|null;
  categories?: string[]; is_vip?: boolean; is_trending?: boolean; gender?: string;
  configured: boolean; enabled: boolean; available: boolean; fee_mode: 'free' | 'paid'; fee_iqd: number;
};
export type Addons = {
  photo_limit: number; photo_iqd: number | null; qr_iqd: number | null; permanent_edit_iqd: number;
};
export type Catalog = { plans: Plan[]; themes: CatalogTheme[]; addons: Addons };
type AuditRow = {
  id: number; actor_id: string; occurred_at: string; action: string; before_state: object | null;
  after_state: object | null; result: { status: string; code?: string };
};
export type AdminCatalog = Catalog & { revision: string; audit: AuditRow[] };
export type CatalogAction = 'package' | 'theme' | 'addons';
export type SaveResult = { status: 'saved'; revision: string } | { status: 'rejected'; code: string };

async function request<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw error;
  return data as T;
}
export async function readGiftCatalog(signal?:AbortSignal):Promise<Catalog>{
 const query=supabase.rpc('oomniah_gift_catalog_v1');
 const {data,error}=await (signal?query.abortSignal(signal):query);
 if(error)throw error;
 return data as Catalog;
}
export const readAdminCatalog = (revision: string) =>
  request<AdminCatalog>('oomniah_catalog_admin_v1', { p_actor_revision: revision });
export const saveCatalog = (actorRevision: string, catalogRevision: string, id: string, action: CatalogAction, input: object) =>
  request<SaveResult>('oomniah_catalog_save_v1', {
    p_actor_revision: actorRevision, p_catalog_revision: catalogRevision, p_request: id, p_action: action, p_input: input,
  });

export const iqd = (value: number | string) => Number(value).toLocaleString('ar-IQ') + ' د.ع';
export function planTerm(plan: Pick<Plan, 'unlimited' | 'days' | 'months' | 'capture'>) {
  if (plan.capture) return '5 دقائق';
  if (plan.unlimited) return 'دائم';
  return plan.days !== null ? `${plan.days} يوم` : `${plan.months} شهر`;
}
export function estimate(packageIqd: number, themeIqd: number, photoIqd: number, photos: number, qrIqd: number) {
  return packageIqd + themeIqd + photoIqd * photos + qrIqd;
}
