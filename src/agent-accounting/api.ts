export type CollectionMode = 'agent_collects' | 'platform_collects';
export type Money = string;
export type Operation = 'create_order' | 'collect' | 'settlement_request' | 'settlement_apply' | 'settlement_reject' | 'withdraw_request' | 'withdraw_approve' | 'withdraw_pay' | 'withdraw_reject' | 'withdraw_fail' | 'reverse_accrual';
export interface CatalogItem { sku: string; kind: string; unit_iqd: Money }
export interface Order { id: string; gift_reference: string; mode: CollectionMode; status: string; payment_status: string; total_iqd: Money; agent_iqd: Money; platform_iqd: Money; collected_iqd: Money; source: string; source_other: string | null; payment_method: string; payment_other: string | null; created_at: string }
export interface Settlement { id: string; requested_iqd: Money; applied_iqd: Money; status: string; proof_id: string; created_at: string; destination_box_id?:string;destination_name?:string }
export interface Withdrawal { id: string; amount_iqd: Money; status: string; created_at: string }
export interface VerifiedRecord { id: string; target_id: string; kind: string; outcome: string; amount_iqd: Money; provider: string; external_reference: string; verified_at: string }
export interface AuditEvent { id: string; event: string; actor_id: string | null; request_id: string; created_at: string; details: Record<string, unknown> }
export interface Snapshot {
  account_id: string; branch_id: string; mode: CollectionMode; state: string; review_allowed: boolean;
  summary: { confirmed_sales_iqd: Money; agent_collects_sales_iqd: Money; platform_collects_sales_iqd: Money; agent_share_iqd: Money; platform_share_iqd: Money; platform_due_iqd: Money; available_iqd: Money; reserved_iqd: Money; overdue_iqd: Money; next_due_at: string | null; pending_orders: number; confirmed_orders: number };
  orders: Order[]; settlements: Settlement[]; withdrawals: Withdrawal[]; audit: AuditEvent[]; catalog: CatalogItem[]; verified_records: VerifiedRecord[];
  offset: number; page_size: number; balance_scope: string; sales_scope: string; legacy_included: false;
}
export interface AccountSummary { name?: string; id: string; branch_id: string; state: string; collection_mode: CollectionMode; confirmed_sales_iqd: Money; platform_due_iqd: Money; available_iqd: Money; reserved_iqd: Money; withdrawal_queue: number }
export interface Filters { from?: string; to?: string; offset?: number }
export interface AccountingApi {
  myAccounts?: () => Promise<{ accounts: { account_id: string; branch_id: string; mode: CollectionMode }[] }>;
  read(account: string, filters?: Filters): Promise<Snapshot>;
  overview(filters?: Filters & { mode?: string; search?: string }): Promise<{ accounts: AccountSummary[] }>;
  command(account: string, operation: Operation, input: Record<string, unknown>, requestId: string): Promise<{ id: string; request_id: string }>;
  uploadProof?: (account: string, file: File, requestId: string) => Promise<string>;
  proofUrl?: (account: string, proofId: string) => Promise<string>;
}
export type RpcTransport = (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error?: unknown }>;
/** No singleton Supabase client or implicit production connection. Host supplies auth. */
export function createAccountingApi(rpc: RpcTransport, proof?: Pick<AccountingApi, 'uploadProof' | 'proofUrl'>): AccountingApi {
  async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const result = await rpc(name, args);
    if (result.error) throw new Error('تعذر إكمال العملية المالية. تحقق من الصلاحية والرصيد وحالة الإثبات ثم أعد المحاولة بنفس الطلب.');
    if (!result.data) throw new Error('لم يصل تأكيد خادمي. لا تنشئ طلباً بديلاً قبل التحقق.');
    return result.data as T;
  }
  return {
    myAccounts: () => call('oomniah_accounting_my_accounts_v1', {}),
    read: (account, filters = {}) => call<Snapshot>('oomniah_accounting_read_v1', { p_account_id: account, p_from: filters.from || '-infinity', p_to: filters.to || 'infinity', p_offset: filters.offset || 0 }),
    overview: (filters = {}) => call('oomniah_accounting_overview_v1', { p_from: filters.from || '-infinity', p_to: filters.to || 'infinity', p_mode: filters.mode || null, p_search: filters.search || '', p_offset: filters.offset || 0 }),
    command: (account, operation, input, key) => call('oomniah_accounting_command_v1', { p_request_id: key, p_account_id: account, p_operation: operation, p_input: input }),
    ...proof,
  };
}
export function money(value: Money | undefined | null) {
  if (value == null || !/^-?\d+$/.test(value)) return 'غير متاح';
  return BigInt(value).toLocaleString('ar-IQ-u-nu-latn') + ' د.ع';
}
export function baghdadDate(value?: string | null) {
  return value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('ar-IQ-u-nu-latn', { timeZone: 'Asia/Baghdad', dateStyle: 'medium', timeStyle: 'short' }) + ' · بغداد' : 'غير متاح';
}
export function positiveIqd(value: string) { return /^\d+$/.test(value) && BigInt(value) > 0n; }
export function period(from: string, to: string): Filters {
  if (!from && !to) return {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw new Error('حدد فترة صحيحة ومكتملة.');
  return { from: new Date(from + 'T00:00:00+03:00').toISOString(), to: new Date(+new Date(to + 'T00:00:00+03:00') + 86400000).toISOString() };
}
