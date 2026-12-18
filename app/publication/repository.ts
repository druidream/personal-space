import {dayBounds,type Intent,type Cursor,type FeedPage,type Expression,type Slot,type ThoughtCard} from './domain.ts'

export class PublicationError extends Error {
  readonly conflict:boolean
  constructor(conflict:boolean) {
    super(conflict?'This item changed in another session. Your unsaved input is still here.':'Space could not complete the request. Please try again.')
    this.conflict=conflict
  }
}
export function publicationRepository(root:string, apiKey:string, token:()=>Promise<string|null>, owner:boolean) {
  async function rpc<T>(name:string,payload:object):Promise<T> {
    const access=(await token())??(apiKey.startsWith('eyJ')?apiKey:null)
    let response:Response
    try {
      response=await fetch(`${root}/rest/v1/rpc/${name}`,{
        method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',apikey:apiKey,...(access?{Authorization:`Bearer ${access}`}:{})},body:JSON.stringify(payload)
      })
    } catch {throw new PublicationError(false)}
    if(!response.ok) {
      const err=await response.json().catch(()=>({})) as {code?:string}
      throw new PublicationError(err.code==='40001')
    }
    if(response.status===204)return undefined as T
    return await response.json() as T
  }
  return {
    feed(intent:Intent,cursor?:Cursor) {
      return rpc<FeedPage>('space_core_feed',{p_scope:intent.scope,p_query:intent.query,
        p_manage:owner&&intent.scope==='public',
        ...(intent.day&&dayBounds(intent.day)),
        ...(cursor&&{p_before_time:cursor.recorded_at,p_before_id:cursor.id,p_epoch:cursor.epoch})})
    },
    create(body:string,recordedAt:string) {return rpc<string>('space_create',{p_body:body,p_recorded_at:recordedAt})},
    expression(id:string,e:Expression|{slot:Slot},action:'add'|'publish'|'withdraw'|'save'|'delete',body?:string) {
      return rpc<void>('space_expression',{p_thought:id,p_slot:e.slot,
        p_instance:'instance_id'in e?e.instance_id:null,p_revision:'revision'in e?e.revision:null,
        p_action:action,...(body!==undefined&&{p_body:body})})
    },
    changeTime(t:ThoughtCard,time:string) {return rpc<void>('space_record_time',{p_id:t.id,p_expected:t.recorded_at,p_time:time})},
    auxiliaryThought(id:string,scope:Intent['scope']) {return rpc<ThoughtCard|null>('space_aux_thought',{p_id:id,p_scope:scope})},
    connections(id:string) {return rpc<ThoughtCard[]>('space_connections',{p_id:id})},
    changeConnection(id:string,other:string,link:boolean) {return rpc<void>('space_connection_change',{p_id:id,p_other:other,p_link:link})},
    createLinked(id:string,body:string,time:string) {return rpc<string>('space_create_linked',{p_source:id,p_body:body,p_recorded_at:time})},
    async archive() {
      for(let attempt=0;attempt<2;attempt++){
        const items:ThoughtCard[]=[]
        let cursor:Cursor|undefined
        while(true){
          const page=await rpc<FeedPage>('space_core_feed',{p_scope:'all',p_limit:50,
            ...(cursor&&{p_before_time:cursor.recorded_at,p_before_id:cursor.id,p_epoch:cursor.epoch})})
          if(page.restart)break
          items.push(...page.items)
          if(!page.more)return items
          const tail=items.at(-1)
          if(!tail)throw new PublicationError(false)
          cursor={id:tail.id,recorded_at:tail.recorded_at,epoch:page.epoch}
        }
      }
      throw new PublicationError(true)
    },
    deleteThought(t:ThoughtCard) {return rpc<void>('space_delete_thought',{p_id:t.id,p_expected:t.delete_token})},
  }
}
