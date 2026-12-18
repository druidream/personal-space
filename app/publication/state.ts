import type {Anchor,FeedPage,Intent,ThoughtCard} from './domain.ts'
import type {publicationRepository} from './repository.ts'

const cursor=(p:{items:ThoughtCard[];epoch:string})=>{
  const tail=p.items.at(-1)
  return tail?{recorded_at:tail.recorded_at,id:tail.id,epoch:p.epoch}:undefined
}
export function publicationState(repository:ReturnType<typeof publicationRepository>,initial:Intent) {
  let generation=0
  let snapshot:Intent&{items:ThoughtCard[];epoch:string;more:boolean;total:number;note:string}=
    {...initial,items:[],epoch:'',more:false,total:0,note:''}
  return {
    get snapshot(){return snapshot},
    async load(intent:Intent,{append=false,anchor}: {append?:boolean;anchor?:Anchor}={}) {
      const ticket=++generation
      const prior=snapshot
      let page:FeedPage
      try {
        page=await repository.feed(intent,append?cursor(prior):undefined)
        if(ticket!==generation)return false
        let restarted=page.restart
        if(restarted)page=await repository.feed(intent)
        let items=append&&!restarted?[...prior.items,...page.items]:page.items
        if(anchor&&(!append||restarted)) {
          while(page.more&&items.length&&!items.some(x=>x.id===anchor.id)&&Date.parse(items.at(-1)!.recorded_at)>=Date.parse(anchor.time)) {
            const next=await repository.feed(intent,cursor({items,epoch:page.epoch}))
            if(ticket!==generation)return false
            if(next.restart) {page=await repository.feed(intent);items=page.items;restarted=true;break}
            page=next;items=[...items,...page.items]
          }
        }
        if(ticket!==generation)return false
        snapshot={...intent,items:[...new Map(items.map(x=>[x.id,x])).values()],epoch:page.epoch,
          total:page.total,more:page.more,note:restarted?'The timeline changed. Showing the latest order.':''}
        return true
      } catch(error) {
        if(ticket!==generation)return false
        snapshot={...intent,items:[],epoch:'',more:false,total:0,note:''}
        throw error
      }
    },
  }
}
