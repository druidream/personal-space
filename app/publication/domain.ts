export type Scope = 'public' | 'all'
export const languages = ['zh','ja','en','ko','de'] as const
export type Slot = 'original' | typeof languages[number]
export type Expression = { slot: Slot; body: string; instance_id?: string; revision?: string; published?: boolean }
export type ThoughtCard = { id: string; recorded_at: string; expressions: Expression[]; delete_token?: string }
export type FeedPage = { epoch: string; restart: boolean; more: boolean; total: number; items: ThoughtCard[] }
export type Cursor = { recorded_at: string; id: string; epoch: string }
export type Intent = {scope: Scope; query: string; day: string}
export type Anchor = {id:string; time:string; top:number}
const two=(n:number)=>String(n).padStart(2,'0')
export function localInput(d:Date):string {
  return `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`
}
export function dayBounds(day:string) {
  const from=new Date(day+'T00:00:00')
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(+from)||localInput(from).slice(0,10)!==day) return {}
  const until=new Date(from);until.setDate(until.getDate()+1)
  return {p_from:from.toISOString(),p_until:until.toISOString()}
}

export const expressionLabels={original:'Original',zh:'中文',ja:'日本語',en:'English',ko:'한국어',de:'Deutsch'} as const
