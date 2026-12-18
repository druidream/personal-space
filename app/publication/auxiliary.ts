import {escapeHtml as h} from '../lib/html.ts'
import {THOUGHT_REVIEW_MODES,isThoughtReviewMode,thoughtReviewPrompt,type ThoughtReviewMode} from '../models/thoughtReview.ts'
import {heatLevel,localDayKey,summarizeThoughtActivity} from '../models/thoughtActivity.ts'
import {summarizeWriting} from '../models/writingStats.ts'
import {expressionLabels,type ThoughtCard,type Scope,type Cursor,type FeedPage} from './domain.ts'
import type {publicationRepository} from './repository.ts'
import {attachSky} from './sky.ts'

const dateOf=(t:ThoughtCard)=>new Date(t.recorded_at).toLocaleDateString()
const snippet=(t:ThoughtCard)=>t.expressions[0]?.body.replace(/\s+/g,' ').slice(0,130)??'Untitled'
const affirm='<button type="button" data-close class="aux-close" aria-label="Close"><i class="glyph glyph-close" aria-hidden="true"></i></button>'
function archiveMarkup(t:ThoughtCard) {
  return `<div class="aux-expressions">${t.expressions.map(e=>`<section><small>${expressionLabels[e.slot]}</small><p>${h(e.body)}</p></section>`).join('')}</div>`
}
export function auxiliaryViews(
  dialog:HTMLDialogElement,
  repo:ReturnType<typeof publicationRepository>,
  callbacks:{ jumpDay:(day:string)=>void; composeLinked:(t:ThoughtCard,trigger:HTMLElement|null)=>void },
) {
  let generation=0, dispose:(()=>void)|undefined, trigger:HTMLElement|null=null
  const valid=(g:number)=>dialog.open&&generation===g
  function close() {if(dialog.open)dialog.close()}
  dialog.addEventListener('close',()=>{
    if(dialog.open)return
    generation++;dispose?.();dispose=undefined
    dialog.replaceChildren();trigger?.focus({preventScroll:true});trigger=null
  })
  dialog.addEventListener('click',e=>{if((e.target as HTMLElement).closest('[data-close]'))close()})
  function open(kind:string,title:string,from:HTMLElement) {
    if(dialog.open)return null
    const gen=++generation
    trigger=from
    dialog.className=`aux aux-${kind}`
    dialog.setAttribute('aria-label',title)
    dialog.innerHTML=kind==='sky'
        ?`${affirm}<div class="aux-scroll" aria-busy="true">Loading private archive…</div><span class="sr" role="status"></span>`
        :`<div class="aux-head"><span class="section-mark" aria-hidden="true"></span><h2>${title}</h2>
            <span class="aux-privacy with-glyph"><i class="glyph glyph-lock" aria-hidden="true"></i>${kind==='writing'?'Private · Full archive':'Private tools'}</span>${affirm}</div>
            <div class="aux-scroll" aria-busy="true">Loading…</div><p class="aux-status" role="status"></p>`
    dialog.showModal()
    return {gen,body:dialog.querySelector<HTMLElement>('.aux-scroll')!,
      status:dialog.querySelector<HTMLElement>('[role=status]')!}
  }
  function failed(gen:number,body:HTMLElement,error:unknown) {
    if(!valid(gen))return
    body.setAttribute('aria-busy','false')
    body.textContent=(error as Error).message
  }
  async function prompt(t:ThoughtCard,scope:Scope,from:HTMLElement) {
    const view=open('prompt','Prompt Generator',from);if(!view)return
    const {gen,body,status}=view
    let source:ThoughtCard|null=null,template:ThoughtReviewMode='language'
    let chosen=new Set<string>(),busy=false
    const inspect=(x:ThoughtCard|null)=>JSON.stringify(x?.expressions??[])
    const key=(e:ThoughtCard['expressions'][number])=>e.instance_id??e.slot
    function selection() {return source?.expressions.filter(e=>chosen.has(key(e)))??[]}
    function renderPreview() {
      const select=selection()
      const preview=body.querySelector<HTMLElement>('#prompt-output')!
      const value=select.length?thoughtReviewPrompt(template,select.map(e=>`[${expressionLabels[e.slot]}]\n${e.body}`).join('\n\n'),null):''
      preview.textContent=value
      body.querySelector<HTMLButtonElement>('[data-copy]')!.disabled=!value||busy
      body.querySelector<HTMLAnchorElement>('.prompt-external')!.hidden=!value||busy
      body.querySelectorAll<HTMLButtonElement>('[data-template]').forEach(b=>{b.disabled=busy;b.setAttribute('aria-pressed',String(b.dataset.template===template))})
      body.querySelectorAll<HTMLInputElement>('[data-input]').forEach(x=>{x.disabled=busy})
      return value
    }
    function draw() {
      body.setAttribute('aria-busy','false')
      body.innerHTML=`<div class="prompt-templates" aria-label="Prompt template">${THOUGHT_REVIEW_MODES.map(m=>`<button data-template="${m.id}">${m.label}</button>`).join('')}</div>
        <div class="prompt-pair"><section><h3>Expressions <small>${scope==='public'?'Public':'All Thoughts'}</small></h3>
        ${source?.expressions.length?source.expressions.map(e=>`<label class="prompt-item"><input type="checkbox" data-input="${h(key(e))}" ${chosen.has(key(e))?'checked':''}><strong>${expressionLabels[e.slot]}</strong><small>${e.published?'Public':'Private'}</small><span>${h(e.body)}</span></label>`).join(''):'<p>This Thought has no available expressions in this scope.</p>'}</section>
        <section><h3>Prompt preview</h3><pre id="prompt-output" tabindex="0"></pre></section></div>
        <div class="prompt-actions"><a class="prompt-external" href="https://chatgpt.com/" rel="noopener noreferrer" target="_blank">Open ChatGPT ↗</a>
        <button type="button" class="accent" data-copy>Copy Prompt</button></div>`
      renderPreview()
    }
    async function refresh(report:boolean) {
      const current=await repo.auxiliaryThought(t.id,scope)
      if(!valid(gen))return false
      if(inspect(current)===inspect(source)&&source!==null)return true
      source=current;chosen=new Set(current?.expressions.map(key)??[])
      draw()
      if(report)status.textContent='Visible expressions changed. Review the new preview before copying.'
      return false
    }
    try {
      await refresh(false)
      if(!valid(gen))return
      body.onchange=e=>{
        const x=e.target as HTMLInputElement
        if(!x.dataset.input)return
        if(x.checked)chosen.add(x.dataset.input);else chosen.delete(x.dataset.input)
        renderPreview();status.textContent=chosen.size?`${chosen.size} selected.`:'Select at least one expression.'
      }
      body.onclick=async e=>{
        const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button')
        if(!b)return
        if(b.dataset.template&&isThoughtReviewMode(b.dataset.template)){template=b.dataset.template;renderPreview();return}
        if(b.dataset.copy===undefined||busy||!selection().length)return
        busy=true;renderPreview()
        try {
          if(await refresh(true)&&valid(gen)){
            try {
              await navigator.clipboard.writeText(renderPreview())
              if(valid(gen))status.textContent='Prompt copied.'
            }catch {
              if(valid(gen)) {
                body.querySelector<HTMLElement>('pre')?.focus()
                status.textContent='Clipboard unavailable. Select the verified preview and copy it manually.'
              }
            }
          }
        }catch {
          if(valid(gen)){
            source=null;chosen.clear();draw()
            status.textContent='Copy could not be verified. Close and reopen to reload the current expressions.'
          }
        }finally{busy=false;if(valid(gen))renderPreview()}
      }
      let updating=false
      const check=()=>{
        if(document.visibilityState!=='visible'||!valid(gen)||busy||updating)return
        updating=true
        void refresh(true).catch(()=>{if(valid(gen)){source=null;chosen.clear();draw();status.textContent='Current expressions are unavailable.'}}).finally(()=>{updating=false})
      }
      document.addEventListener('visibilitychange',check)
      dispose=()=>document.removeEventListener('visibilitychange',check)
    }catch(error){failed(gen,body,error)}
  }
  async function writing(from:HTMLElement) {
    const view=open('writing','Writing',from);if(!view)return
    const {gen,body}=view
    try {
      const rows=await repo.archive();if(!valid(gen))return
      const now=new Date()
      const all=summarizeWriting(rows.map(t=>({createdAt:t.recorded_at,
        body:t.expressions.find(e=>e.slot==='original')?.body??'',
        versions:Object.fromEntries(t.expressions.filter(e=>e.slot!=='original').map(e=>[e.slot,e.body]))})),now)
      const activity=summarizeThoughtActivity(rows.map(t=>t.recorded_at),now)
      const months=Array.from({length:12},(_,i)=>new Date(now.getFullYear(),now.getMonth()-11+i,1))
      const totals=months.map(m=>rows.filter(t=>{const d=new Date(t.recorded_at);return d.getMonth()===m.getMonth()&&d.getFullYear()===m.getFullYear()}).length)
      const max=Math.max(1,...totals)
      let chosen=localDayKey(now)
      const number=(v:number)=>v.toLocaleString()
      body.innerHTML=`<div class="writing-counts">
        ${[['Thoughts',all.thoughts],['Characters',all.originalCharacters+all.versionCharacters],['Current streak',activity.currentStreak],['Longest streak',activity.longestStreak]].map(([k,v])=>`<div>${k}<strong>${number(Number(v))}${String(k).endsWith('streak')?'<small> days</small>':''}</strong></div>`).join('')}</div>
        <h3>Recording activity <small>Recent year · local dates</small></h3>
        <div class="heat-scroll"><div class="heat-year"><div class="weekdays" aria-hidden="true"><span>Sun</span><span>Tue</span><span>Thu</span><span>Sat</span></div><div class="heat-calendar">
          ${activity.weeks.map(week=>`<div class="heat-week"><small aria-hidden="true">${week.find(d=>d.date.getDate()===1)?.date.toLocaleDateString('en-US',{month:'short'})??''}</small>${week.map(d=>{
            const day=localDayKey(d.date);return `<button data-day="${day}" data-count="${d.count}" class="heat-level-${heatLevel(d.count)}" aria-label="${day}: ${d.count} thoughts" tabindex="-1"></button>`
          }).join('')}</div>`).join('')}</div></div></div>
        <div class="writing-day"><output></output><button data-open-day class="with-glyph">View day in All<i class="glyph glyph-right" aria-hidden="true"></i></button></div>
        <div class="writing-detail"><section><h3>Monthly thoughts <small>${now.getFullYear()}</small></h3><div class="month-bars">${totals.map((v,i)=>`<div aria-label="${months[i].toLocaleDateString('en-US',{year:'numeric',month:'short'})}: ${v} thoughts"><i style="--bar:${v/max*100}%"></i><small>${months[i].getMonth()+1}</small></div>`).join('')}</div></section>
        <section><h3>Expression distribution <small>Characters</small></h3>
        ${[{label:'Original',characters:all.originalCharacters},...all.languages].map(x=>`<div class="writing-dist"><span>${h(x.label)}</span><i style="--share:${x.characters/Math.max(1,all.originalCharacters+all.versionCharacters)*100}%"></i><b>${number(x.characters)}</b></div>`).join('')}</section></div>`
      body.setAttribute('aria-busy','false')
      const cells=Array.from(body.querySelectorAll<HTMLButtonElement>('[data-day]'))
      function select(day:string,focus=false){
        const target=cells.find(b=>b.dataset.day===day);if(!target)return
        chosen=day
        for(const c of cells){c.tabIndex=c===target?0:-1;c.setAttribute('aria-pressed',String(c===target))}
        body.querySelector('output')!.textContent=`${day} · ${target.dataset.count} thoughts`
        if(focus)target.focus()
      }
      select(chosen)
      const scroll=body.querySelector('.heat-scroll')!
      scroll.scrollLeft=scroll.scrollWidth
      body.onclick=e=>{
        const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!b)return
        if(b.dataset.day)select(b.dataset.day)
        else if(b.dataset.openDay!==undefined){
          close();callbacks.jumpDay(chosen)
        }
      }
      body.onkeydown=e=>{
        const delta:Record<string,number>={ArrowUp:-1,ArrowDown:1,ArrowLeft:-7,ArrowRight:7}
        const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-day]')
        if(b&&e.key in delta){e.preventDefault();const next=cells[Math.max(0,Math.min(cells.length-1,cells.indexOf(b)+delta[e.key]))];if(next?.dataset.day)select(next.dataset.day,true)}
      }
    }catch(error){failed(gen,body,error)}
  }
  async function sky(from:HTMLElement) {
    const view=open('sky','Sky',from);if(!view)return
    const {gen,body,status}=view
    try{
      const rows=await repo.archive();if(!valid(gen))return
      body.setAttribute('aria-busy','false')
      dispose=attachSky(body,rows,s=>{status.textContent=s})
    }catch(error){failed(gen,body,error)}
  }
  async function connections(source:ThoughtCard,from:HTMLElement) {
    const view=open('connections','Connections',from);if(!view)return
    const {gen,body,status}=view
    let linked:ThoughtCard[]=[], results:ThoughtCard[]=[], last:FeedPage|null=null, currentQuery='',request=0,busy=false
    body.innerHTML=`<p class="connection-source"><small>From this Thought</small><br>${h(snippet(source))}</p>
       <button class="accent" data-linked-compose>Write a linked Thought</button>
       <h3>Linked Thoughts</h3><div id="linked-items"></div>
       <form id="connection-find"><label>Find a Thought <input type="search" maxlength="200"></label><button>Find</button></form>
       <div id="connection-results" aria-live="polite"></div><button data-more-links hidden>More matches</button>`
    const list=body.querySelector<HTMLElement>('#linked-items')!,result=body.querySelector<HTMLElement>('#connection-results')!,more=body.querySelector<HTMLButtonElement>('[data-more-links]')!
    function draw() {
      list.innerHTML=linked.length?linked.map(t=>`<article class="linked-card"><details><summary>${h(dateOf(t))} · ${h(snippet(t))}</summary>${archiveMarkup(t)}</details><button data-unlink="${h(t.id)}">Unlink</button></article>`).join(''):'<p>No linked Thoughts yet.</p>'
      result.innerHTML=results.length?results.map(t=>`<div class="link-result"><span>${h(snippet(t))}</span><button data-link="${h(t.id)}">Link</button></div>`).join(''):(currentQuery?'<p>No unlinked matches on this page.</p>':'')
      more.hidden=!last?.more
    }
    async function search(append=false) {
      const mine=++request
      const tail=last?.items.at(-1)
      const cursor:Cursor|undefined=append&&last&&tail?{epoch:last.epoch,id:tail.id,recorded_at:tail.recorded_at}:undefined
      let p=await repo.feed({scope:'all',query:currentQuery,day:''},cursor)
      if(p.restart){p=await repo.feed({scope:'all',query:currentQuery,day:''});append=false}
      if(!valid(gen)||mine!==request)return
      last=p
      const allowed=p.items.filter(x=>x.id!==source.id&&!linked.some(l=>l.id===x.id))
      results=append?[...results,...allowed]:allowed
      draw()
    }
    const form=body.querySelector<HTMLFormElement>('form')!
    form.onsubmit=e=>{e.preventDefault();currentQuery=form.querySelector('input')!.value.trim();if(!currentQuery){request++;results=[];last=null;draw();return}void search().catch(error=>{if(valid(gen))status.textContent=(error as Error).message})}
    try{
      linked=await repo.connections(source.id);if(!valid(gen))return
      body.setAttribute('aria-busy','false');draw()
      body.onclick=async e=>{
        const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!b||busy)return
        if(b.dataset.linkedCompose!==undefined){close();callbacks.composeLinked(source,from);return}
        if(b.dataset.moreLinks!==undefined){try{await search(true)}catch(error){if(valid(gen))status.textContent=(error as Error).message}return}
        const id=b.dataset.link??b.dataset.unlink
        if(!id)return
        busy=true;b.disabled=true
        try{
          await repo.changeConnection(source.id,id,b.dataset.link!==undefined)
          linked=await repo.connections(source.id)
          if(!valid(gen))return
          results=results.filter(x=>!linked.some(t=>t.id===x.id));draw()
          status.textContent=b.dataset.link!==undefined?'Thoughts linked.':'Connection removed.'
          form.querySelector('input')?.focus()
        }catch(error){if(valid(gen))status.textContent=(error as Error).message}
        finally{busy=false;b.disabled=false}
      }
    }catch(error){failed(gen,body,error)}
  }
  return {prompt,writing,sky,connections}
}
