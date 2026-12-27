import type {Range} from './dates';

export type Money = string;
export type Financial = Record<'sales_iqd'|'receipts_iqd'|'refunded_iqd'|'commission_earned_iqd'|'commission_paid_iqd'|'commission_payable_iqd'|'prepaid_iqd'|'platform_refund_due_iqd'|'agent_refund_due_iqd'|'agent_debt_iqd', Money>;
export type Operations = Record<'issued'|'active'|'awaiting_open'|'expired'|'open_bookings'|'funded_bookings'|'overdue'|'follow_up'|'agents'|'active_agents'|'suspended'|'branches'|'staff'|'renewals'|'edits'|'refunds'|'themes',number>;
export type SeriesPoint = {day:string;sales_iqd:Money;receipts_iqd:Money;refunds_iqd:Money;outstanding:number};
export type Breakdown = {label:string;id?:string;count:number;amount_iqd?:Money};

/** TASK23B extension. Producers populate verified context and explicitly allowlisted change fields. */
export type SystemEvent = {
 id:string;event:string;occurred_at:string;actor_id:string|null;actor_role?:string|null;permission?:string|null;
 account_id:string|null;branch_id:string|null;request_id:string|null;gift_id:string|null;
 entity_type?:string|null;entity_id?:string|null;order_id?:string|null;
 result?:'success'|'denied'|'failure'|null;failure_code?:string|null;correlation_id?:string|null;
 change?:{before:AuditValues|null;after:AuditValues|null}|null;
};
export type AuditValues=Record<string,string|number|boolean|null|string[]>;
export type DashboardData = {
 period:Range&{grouping:'day'|'week'|'month'|'year';zone:'Asia/Baghdad'};
 as_of:string;financial:Financial;operations:Operations;series:SeriesPoint[];
 modes:Breakdown[];agents:Breakdown[];themes:Breakdown[];plans:Breakdown[];activity:SystemEvent[];
};
export type DashboardClient = {rpc: (name:string,args:Record<string,string>) => {
 abortSignal(signal:AbortSignal):PromiseLike<{data:unknown;error:{message:string}|null}>;
}};
export async function readDashboard(client:DashboardClient,revision:string,range:Range|undefined,signal:AbortSignal):Promise<DashboardData>{
 const response=await client.rpc('oomniah_superadmin_dashboard_v1',{p_revision:revision,...(range&&{p_from:range.from,...(range.to&&{p_to:range.to})})}).abortSignal(signal);
 if(response.error||!response.data)throw Error('Dashboard unavailable');
 const data=response.data as DashboardData;
 if(!data.period||!data.financial||!data.operations||!Array.isArray(data.series)||!Array.isArray(data.activity))
  throw Error('Invalid dashboard response');
 return data;
}
