import {escapeHtml as h} from '../lib/html.ts'
import {dayBounds,languages,localInput,type Anchor,type Intent,type Scope,type Slot,type Expression,type ThoughtCard} from './domain.ts'
import {publicationRepository,PublicationError} from './repository.ts'
import {publicationState} from './state.ts'
import {auxiliaryViews} from './auxiliary.ts'
import {paintNocturneAtmosphere} from './sky.ts'
import './nocturne.css'
import './auxiliary.css'

export function mountNocturne(root:HTMLElement, config:{
  owner:boolean; apiRoot:string; apiKey:string; token:()=>Promise<string|null>
  day?:string; onSignIn?:()=>void; onSignOut?:()=>void
}) {
  const {owner}=config
  const repo=publicationRepository(config.apiRoot,config.apiKey,config.token,owner)
  const pathDay=owner?config.day??'':''
  const validDay=dayBounds(pathDay).p_from?pathDay:''
  const initial:Intent={scope:owner?'all':'public',query:'',day:validDay}
  const state=publicationState(repo,initial)
  const label={original:'Original',zh:'中文',ja:'日本語',en:'English',ko:'한국어',de:'Deutsch'}
  const glyph=(name:string)=>`<i class="glyph glyph-${name}" aria-hidden="true"></i>`
  const shortDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'})
  const shortTime=new Intl.DateTimeFormat('en-US',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  let pending=false, loading=0, request=0
  type Draft={id:string;expression:Expression;value:string;conflict:boolean}
  let draft:Draft|null=null
  let overlay:{type:'compose'|'add'|'time'|'linked';t:ThoughtCard|null;initial:string;trigger:HTMLElement|null}|null=null
  const controller=new AbortController()
  root.innerHTML=`<a class="skip" href="#thoughts">Skip to thoughts</a><canvas class="atmosphere" aria-hidden="true"></canvas>
   <header><div class="bar"><div class="brand-group"><div class="wordmark"><i aria-hidden="true"></i>Space</div><h1>Thoughts</h1></div>
   ${owner?'<fieldset aria-label="Reading scope"><button data-scope="all" type="button">All Thoughts</button><button data-scope="public" type="button">Public</button></fieldset>':'<span class="scope">Public</span>'}
   <form id="search"><button aria-label="Search thoughts">${glyph('search')}</button><label for="query" class="sr">Search Thoughts</label><input id="query" type="search" maxlength="200" placeholder="Search"><button id="clear" type="button" aria-label="Clear search" hidden>${glyph('close')}</button></form>
   ${owner?`<div class="author-tools"><button type="button" class="with-glyph" data-aux="writing">${glyph('writing')}Writing</button><button type="button" class="with-glyph" data-aux="sky">${glyph('sky')}Sky</button><button id="compose" class="accent with-glyph" aria-label="New thought">${glyph('pen')}Record</button>${config.onSignOut?'<button type="button" id="exit-owner">Sign out</button>':''}</div>`:config.onSignIn?'<button id="enter-owner" class="author-entry">Sign in</button>':'<a class="author-entry" href="?role=owner">Sign in</a>'}
   </div></header>
   <main id="thoughts" tabindex="-1"><div class="context"><div id="date-context"></div><p id="result-count" hidden></p><p id="notice" role="status" aria-live="polite"></p></div>
   <section id="feed" aria-label="Timeline" aria-busy="false"></section><button id="more" hidden>Load older thoughts</button></main>
   <dialog id="editor" aria-labelledby="form-title"><canvas class="editor-art" aria-hidden="true"></canvas><form id="write"><div class="dialog-title"><i class="section-mark" aria-hidden="true"></i><h2 id="form-title">Record a thought</h2><button type="button" id="cancel">Cancel</button><button class="accent with-glyph" id="save">${glyph('lock')}<span>Save as Private</span></button></div>
   <div class="paper"><p id="linked-source" class="connection-source" hidden></p><label id="language-label" hidden>Language <select id="language">${languages.map(l=>`<option value="${l}">${label[l]}</option>`).join('')}</select></label>
   <label id="date-label" class="with-glyph">${glyph('clock')}Record time <input id="recorded" type="datetime-local" required></label><p id="time-warning" hidden>A published Thought moves in Public too.</p>
   <label class="sr" for="body">Thought text</label><textarea id="body" rows="8" placeholder="What are you thinking?"></textarea>
   <p id="error" class="error" role="alert"></p></div></form></dialog>
   <dialog id="confirm" class="confirm" aria-labelledby="confirm-title" aria-describedby="confirm-text">
   <form method="dialog"><h2 id="confirm-title"></h2><p id="confirm-text"></p><div><button value="cancel" autofocus>Cancel</button><button id="confirm-action" value="yes" class="danger">Confirm</button></div></form></dialog><dialog id="auxiliary"></dialog>`
  const by=<T extends HTMLElement>(id:string)=>root.querySelector('#'+id) as T
  const si=by<HTMLButtonElement>('enter-owner'),so=by<HTMLButtonElement>('exit-owner')
  if(si)si.onclick=()=>config.onSignIn?.()
  if(so)so.onclick=()=>config.onSignOut?.()
  const timeline=by('feed'), notice=by('notice'), more=by<HTMLButtonElement>('more'), query=by<HTMLInputElement>('query')
  const dialog=by<HTMLDialogElement>('editor'), confirm=by<HTMLDialogElement>('confirm')
  const body=by<HTMLTextAreaElement>('body'), recorded=by<HTMLInputElement>('recorded'), select=by<HTMLSelectElement>('language')

  const backgrounds=[root.querySelector<HTMLCanvasElement>('.atmosphere')!,dialog.querySelector<HTMLCanvasElement>('.editor-art')!]
  const observeArt=new ResizeObserver(()=>backgrounds.forEach(canvas=>paintNocturneAtmosphere(canvas)))
  backgrounds.forEach(canvas=>observeArt.observe(canvas))

  const auxDialog=by<HTMLDialogElement>('auxiliary')
  const aux=auxiliaryViews(auxDialog,repo,{
    jumpDay:day=>{query.value='';void read({scope:'all',query:'',day}).then(()=>by('thoughts').focus({preventScroll:true}))},
    composeLinked:(t,trigger)=>openOverlay('linked',t,trigger),
  })

  function ask(title:string, detail:string, action:string) {
    if(confirm.open)return Promise.resolve(false)
    by('confirm-title').textContent=title;by('confirm-text').textContent=detail
    by('confirm-action').textContent=action;confirm.returnValue='cancel'
    return new Promise<boolean>(resolve=>{
      confirm.addEventListener('close',()=>resolve(confirm.returnValue==='yes'),{once:true})
      confirm.showModal()
    })
  }
  function locate():Anchor|undefined {
    const key=timeline.querySelector<HTMLElement>('article:focus-within')
    const card=key??Array.from(timeline.querySelectorAll<HTMLElement>('article')).find(el=>el.getBoundingClientRect().bottom>Math.max(0,root.querySelector('header')!.getBoundingClientRect().bottom))
    return card?.dataset.id&&card.dataset.time?{id:card.dataset.id,time:card.dataset.time,top:card.getBoundingClientRect().top}:undefined
  }
  function restore(anchor?:Anchor) {
    if(!anchor)return
    const el=timeline.querySelector<HTMLElement>(`article[data-id="${CSS.escape(anchor.id)}"]`)
    const fallback=state.snapshot.items.reduce<ThoughtCard|undefined>((best,x)=>!best||Math.abs(Date.parse(x.recorded_at)-Date.parse(anchor.time))<Math.abs(Date.parse(best.recorded_at)-Date.parse(anchor.time))?x:best,undefined)
    const target=el??(fallback&&timeline.querySelector<HTMLElement>(`article[data-id="${CSS.escape(fallback.id)}"]`))
    if(target)window.scrollBy(0,target.getBoundingClientRect().top-anchor.top)
  }
  function focusThought(id:string, slot?:Slot) {
    const el=timeline.querySelector<HTMLElement>(`article[data-id="${CSS.escape(id)}"]`)
    const focus=slot&&el?.querySelector<HTMLElement>(`[data-slot="${slot}"] [data-action="edit"]`)
    if(focus)focus.focus({preventScroll:true})
    else if(el)el.focus({preventScroll:true})
    else by('thoughts').focus({preventScroll:true})
  }
  function paint() {
    const vm=state.snapshot
    root.querySelectorAll<HTMLButtonElement>('[data-scope]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scope===vm.scope)))
    const result=by('result-count');result.hidden=!vm.query;result.textContent=`${vm.total} ${vm.total===1?'result':'results'}`
    by('clear').hidden=!query.value
    by('date-context').innerHTML=`${owner&&vm.scope==='all'?'<label>Go to date <input id="day" type="date"></label>':''}${vm.day?'<button data-action="clear-day">Clear date</button>':''}${vm.day&&vm.scope==='public'?`<span>On ${h(vm.day)}</span>`:''}`
    const day=document.querySelector<HTMLInputElement>('#day')
    if(day)day.value=vm.day
    timeline.innerHTML=vm.items.length?vm.items.map(renderThought).join(''):`<p class="empty">${vm.query?'No matching thoughts.':vm.day?'No thoughts on this date.':'No thoughts in this view.'}</p>`
    more.hidden=!vm.more
    notice.textContent=vm.note
  }
  function renderThought(t:ThoughtCard) {
    const vm=state.snapshot
    const all=owner&&vm.scope==='all'
    const date=new Date(t.recorded_at)
    const time=`<time datetime="${h(t.recorded_at)}">${h(shortDate.format(date))}<small>${h(shortTime.format(date))}</small></time>`
    const actions=owner?`<details class="thought-menu"><summary aria-label="Thought actions">${glyph('more')}</summary>
      <div><button data-action="prompt">Prompt Generator</button>${all?`${t.expressions.length<6?'<button data-action="add">Add expression</button>':''}
        <button data-action="connections">Connections</button><button data-action="time">Change record time</button>
        <button data-action="delete-thought" class="danger">Delete thought</button>`:''}</div></details>`:''
    const brief=t.expressions.length===1&&t.expressions[0].slot==='original'&&t.expressions[0].body.length<56
    return `<article class="${brief?'brief':''}" tabindex="-1" data-id="${h(t.id)}" data-time="${h(t.recorded_at)}"><aside class="thought-date"><i class="phase" style="--phase:${(date.getDate()*31+date.getHours()*8)%360}deg" aria-hidden="true"></i><div>${time}${actions}</div></aside>
      <div class="expressions">${t.expressions.map(e=>renderExpression(t,e,all)).join('')}</div></article>`
  }
  function renderExpression(t:ThoughtCard,e:Expression,all:boolean) {
    const manageable=owner&&e.instance_id!==undefined
    const edit=draft?.id===t.id&&draft.expression.slot===e.slot?draft:null
    const actions=manageable?`<div class="tools"><button data-action="edit" aria-label="Edit ${label[e.slot]}">${glyph('pen')}Edit</button>
       ${e.published?'<button data-action="withdraw">Withdraw</button>':all?'<button data-action="publish">Publish expression</button>':''}
       ${all&&e.slot!=='original'?'<button data-action="delete-expression" class="danger">Delete expression</button>':''}</div>`:''
    const meta=e.slot!=='original'||manageable?`<div class="meta">${e.slot==='original'?'':`<span class="language">${label[e.slot]}</span>`}
      ${manageable?`<span class="visibility${e.published?' shared':''}">${glyph(e.published?'globe':'lock')}${e.published?'Public':'Private'}</span>`:''}${edit?'<span class="editing-mark">Editing</span>':actions}</div>`:''
    const content=edit?`<form class="inline-editor"><label class="sr" for="inline-body">Edit ${label[e.slot]}</label>
      <textarea id="inline-body" rows="4" required>${h(edit.value)}</textarea>
      <p id="inline-error" role="alert" class="error"></p><div class="edit-actions"><p class="edit-status">${glyph(e.published?'globe':'lock')}${e.published?'Saving updates the public expression immediately.':'This expression remains private.'}</p><div class="tools"><button data-action="cancel-edit" type="button">Cancel</button><button class="accent" type="submit">Save changes</button></div></div></form>`
      :`<p ${e.slot==='original'?`data-script="${/[ぁ-ヿ]/.test(e.body)?'ja':/[一-鿿]/.test(e.body)?'zh':''}"`:`lang="${e.slot==='zh'?'zh-CN':h(e.slot)}"`}>${h(e.body)}</p>`
    return `<section class="expression${edit?' editing':''}" data-slot="${h(e.slot)}">${meta}${content}</section>`
  }
  async function read(intent:Intent,{append=false,anchor,preserve=false}:{append?:boolean;anchor?:Anchor;preserve?:boolean}={}) {
    const ticket=++request;loading=ticket
    timeline.setAttribute('aria-busy','true');more.disabled=true
    if(!preserve&&intent.scope!==state.snapshot.scope)timeline.replaceChildren()
    try {
      if(await state.load(intent,{append,anchor})&&!controller.signal.aborted) {
        paint()
        if(anchor)restore(anchor)
        else if(!append)window.scrollTo(0,0)
        return true
      }
    } catch(e) {
      if(ticket===request) {timeline.replaceChildren();more.hidden=true;notice.textContent=(e as Error).message}
      return false
    } finally {
      if(ticket===request&&!controller.signal.aborted) {loading=0;timeline.setAttribute('aria-busy','false');more.disabled=false}
    }
    return false
  }
  const dirtyInline=()=>Boolean(draft&&draft.value!==draft.expression.body)
  async function leaveInline() {
    if(dirtyInline()&&!await ask('Discard unsaved changes?','This expression will keep its last saved text.','Discard'))return false
    draft=null;return true
  }
  function openOverlay(type:'compose'|'add'|'time'|'linked',t:ThoughtCard|null,trigger:HTMLElement|null) {
    const start=localInput(type==='time'?new Date(t!.recorded_at):new Date())
    overlay={type,t,initial:start,trigger}
    by('form-title').textContent=type==='linked'?'Record a linked Thought':type==='compose'?'Record a thought':type==='add'?'Add an expression':'Change record time'
    by('save').querySelector('span')!.textContent=type==='time'?'Save record time':'Save as Private'
    by('language-label').hidden=type!=='add';by('date-label').hidden=type==='add'
    by('time-warning').hidden=type!=='time'||!t?.expressions.some(e=>e.published)
    const linked=by('linked-source')
    linked.hidden=type!=='linked'
    linked.textContent=type==='linked'?`Linked to: ${t?.expressions[0]?.body.replace(/\s+/g,' ').slice(0,160)??''}`:''
    recorded.disabled=type==='add';body.hidden=type==='time';body.required=type!=='time'
    body.value='';recorded.value=start;by('error').textContent=''
    if(type==='add') {
      const used=t!.expressions.map(e=>e.slot)
      Array.from(select.options).forEach(o=>o.disabled=used.includes(o.value as Slot))
      select.value=languages.find(s=>!used.includes(s))??''
    }
    dialog.showModal();(type==='time'?recorded:body).focus()
  }
  function closeOverlay() {const trigger=overlay?.trigger;overlay=null;dialog.close();trigger?.focus({preventScroll:true})}
  async function cancelOverlay() {
    if(pending||!overlay)return
    if((body.value.length>0||(overlay.type!=='add'&&recorded.value!==overlay.initial))&&
       !await ask('Discard unsaved changes?','Nothing in this panel has been saved.','Discard'))return
    closeOverlay()
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();void cancelOverlay()})
  by('cancel').onclick=()=>void cancelOverlay()
  window.addEventListener('beforeunload',e=>{
    if(dirtyInline()||overlay&&(body.value.length>0||recorded.value!==overlay.initial)){e.preventDefault();e.returnValue=true}
  },{signal:controller.signal})
  const intent=():Intent=>({scope:state.snapshot.scope,query:state.snapshot.query,day:state.snapshot.day})
  async function refresh(anchor:Anchor|undefined,message:string,id?:string,slot?:Slot) {
    if(await read(intent(),{anchor,preserve:true})) {
      notice.textContent=message
      if(id)focusThought(id,slot)
    }
  }
  by('write').onsubmit=async e=>{
    e.preventDefault()
    if(!owner||!overlay||pending||(!body.value.trim()&&overlay.type!=='time'))return
    const a=locate(), o=overlay;pending=true;const save=by<HTMLButtonElement>('save');save.disabled=true
    try {
      if(o.type==='add')await repo.expression(o.t!.id,{slot:select.value as Slot},'add',body.value)
      else {
        const d=new Date(recorded.value)
        if(!Number.isFinite(+d))throw Error('Choose a valid record time.')
        if(o.type==='linked')await repo.createLinked(o.t!.id,body.value,d.toISOString())
        else if(o.type==='compose')await repo.create(body.value,d.toISOString())
        else await repo.changeTime(o.t!,recorded.value===o.initial?o.t!.recorded_at:d.toISOString())
      }
      closeOverlay()
      await refresh(a,o.type==='time'?'Record time updated.':'Saved as Private.',o.t?.id)
    } catch(error){by('error').textContent=(error as Error).message}
    finally{pending=false;save.disabled=false}
  }
  by('search').onsubmit=async e=>{
    e.preventDefault();if(pending||overlay)return
    const value=query.value.trim()
    if(!await leaveInline())return
    await read({...intent(),query:value})
  }
  by('clear').onclick=async()=>{if(pending||!await leaveInline())return;query.value='';await read({...intent(),query:''});query.focus()}
  query.oninput=()=>{by('clear').hidden=!query.value}
  more.onclick=async()=>{if(pending||loading||!await leaveInline())return;const anchor=locate();await read(intent(),{append:true,anchor});if(more.hidden)by('thoughts').focus({preventScroll:true})}
  root.addEventListener('change',async e=>{
    const day=e.target as HTMLInputElement
    if(day.id!=='day'||pending)return
    if(!await leaveInline()){day.value=state.snapshot.day;return}
    await read({...intent(),day:day.value})
  })
  root.addEventListener('input',e=>{const x=e.target as HTMLTextAreaElement;if(x.id==='inline-body'&&draft)draft.value=x.value})
  timeline.addEventListener('submit',async e=>{
    if(!(e.target as HTMLElement).classList.contains('inline-editor'))return
    e.preventDefault()
    const d=draft, save=(e.target as HTMLFormElement).querySelector<HTMLButtonElement>('[type=submit]')
    if(!owner||!d||pending||d.conflict||!d.value.trim())return
    pending=true;if(save)save.disabled=true
    const a=locate()
    try {await repo.expression(d.id,d.expression,'save',d.value);draft=null;await refresh(a,'Expression saved.',d.id,d.expression.slot)}
    catch(error){
      const message=(error as Error).message
      const stale=error instanceof PublicationError&&error.conflict
      d.conflict=stale
      by('inline-error').textContent=message+(stale?' Copy your text before cancelling to load the current value.':'')
    }
    finally{pending=false;if(save&&!d.conflict)save.disabled=false}
  })
  root.addEventListener('click',async e=>{
    const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button')
    if(!b||pending||b.disabled||overlay||confirm.open||auxDialog.open||auxDialog.contains(b))return
    if(b.dataset.action==='clear-day'){if(await leaveInline())await read({...intent(),day:''});return}
    if(!owner)return
    if(b.dataset.aux==='writing'||b.dataset.aux==='sky') {
      const a=locate()
      if(await leaveInline()){paint();restore(a);void aux[b.dataset.aux](b)}
      return
    }
    if(b.dataset.scope) {
      const scope=b.dataset.scope as Scope;if(scope===state.snapshot.scope)return
      const a=locate();if(await leaveInline())await read({...intent(),scope},{anchor:a});return
    }
    if(b.id==='compose') {
      if(await leaveInline()){const a=locate();paint();restore(a);openOverlay('compose',null,b)}
      return
    }
    const action=b.dataset.action
    const t=state.snapshot.items.find(x=>x.id===b.closest('article')?.dataset.id)
    if(!t||!action||loading)return
    const item=t.expressions.find(x=>x.slot===b.closest<HTMLElement>('[data-slot]')?.dataset.slot)
    const a=locate()
    if(action==='cancel-edit'){
      const slot=draft?.expression.slot, conflict=draft?.conflict
      if(await leaveInline()){if(conflict)await refresh(a,'Current version loaded.',t.id,slot);else{paint();restore(a);focusThought(t.id,slot)}}return
    }
    const hadDraft=Boolean(draft)
    if(!await leaveInline())return
    if(hadDraft){paint();restore(a);focusThought(t.id,item?.slot)}
    if(action==='prompt'||(action==='connections'&&state.snapshot.scope==='all')){
      const summary=b.closest('details')?.querySelector<HTMLElement>('summary')
      if(summary?.parentElement instanceof HTMLDetailsElement)summary.parentElement.open=false
      const from=summary?.isConnected?summary:timeline.querySelector<HTMLElement>(`article[data-id="${CSS.escape(t.id)}"]`)
      if(!from)return
      if(action==='prompt')void aux.prompt(t,state.snapshot.scope,from)
      else void aux.connections(t,from)
      return
    }
    if(action==='edit'&&item){draft={id:t.id,expression:item,value:item.body,conflict:false};paint();restore(a);by('inline-body').focus();return}
    if((action==='add'||action==='time')&&state.snapshot.scope==='all'){openOverlay(action,t,b.isConnected?b:timeline.querySelector<HTMLElement>(`article[data-id="${CSS.escape(t.id)}"]`));return}
    if(action==='delete-thought'){
      const ok=await ask('Delete this Thought?','This permanently removes all of its expressions and its connections. Other thoughts are kept.','Delete thought')
      if(!ok)return
    }
    if(action==='delete-expression'){
      const ok=await ask(`Delete ${item?label[item.slot]:'this'} expression?`,'This permanently removes this expression and any public access. The Thought and other expressions stay.','Delete expression')
      if(!ok)return
    }
    pending=true;b.disabled=true
    try{
      if(action==='delete-thought'&&t.delete_token){await repo.deleteThought(t);await refresh(a,'Thought deleted.');by('thoughts').focus({preventScroll:true})}
      else if(item&&(action==='publish'||action==='withdraw'||action==='delete-expression')){
        await repo.expression(t.id,item,action==='delete-expression'?'delete':action)
        await refresh(a,action==='publish'?'Expression is public.':action==='withdraw'?'Expression withdrawn.':'Expression deleted.',t.id,item.slot)
      }
    }catch(error){notice.textContent=(error as Error).message}
    finally{pending=false;b.disabled=false}
  })
  void read(initial)
  return ()=>{
    observeArt.disconnect();controller.abort()
    request++
    for(const modal of root.querySelectorAll<HTMLDialogElement>('dialog[open]'))modal.close()
    root.remove()
  }
}
