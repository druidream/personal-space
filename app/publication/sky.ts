import type {ThoughtCard} from './domain.ts'
import {expressionLabels} from './domain.ts'
import {escapeHtml as h} from '../lib/html.ts'

function hash(text:string) {
  let n=2166136261
  for(let i=0;i<text.length;i++) n=Math.imul(n^text.charCodeAt(i),16777619)
  return (n>>>0)/4294967296
}
type Point={x:number;y:number;size:number;hue:number;halo:number;opacity:number}
function points(rows:ThoughtCard[],width:number,height:number):Map<string,Point> {
  const narrow=width<600,dense=rows.length>50
  const columns=Math.max(9,Math.ceil(Math.sqrt(rows.length*width/height)*1.63))
  const lines=Math.max(10,Math.ceil(rows.length*1.9/columns)+2)
  const cells=Array.from({length:columns*lines},(_,i)=>{
    const x=(i%columns+.5)/columns,y=(Math.floor(i/columns)+.5)/lines
    const d=narrow?Math.abs(x-(.76-.52*y)):Math.abs(y-(.77-.55*x))
    return {x,y,rank:hash('field:'+i)*(.44+1.2*d)+d*.5,i}
  }).filter(p=>p.x>.055&&p.x<.945&&p.y>.075&&p.y<.89).sort((a,b)=>a.rank-b.rank)
  const res=new Map<string,Point>()
  const sorted=[...rows].sort((a,b)=>a.id.localeCompare(b.id))
  const gap=dense?Math.min(16,20/Math.sqrt(rows.length/100)):32
  const occupied:Point[]=[]
  for(const [i,row] of sorted.entries()){
    const id=row.id
    let x=hash(id+':x'),y=hash(id+':y')
    let j=0
    for(;j<32;j++){
      x=.06+.88*hash(id+':x:'+j);y=.10+.80*hash(id+':y:'+j)
      if(hash(id+':band')>.30){
        const shift=(hash(id+':wiggle:'+j)-.5)*.4
        if(narrow)x=.75-.5*y+shift
        else y=.76-.52*x+shift
      }
      if(occupied.every(p=>Math.hypot((x-p.x)*width,(y-p.y)*height)>=gap))break
    }
    if(j===32){
      const found=cells.find(p=>occupied.every(q=>Math.hypot((p.x-q.x)*width,(p.y-q.y)*height)>=gap*.72))
      if(found){x=found.x;y=found.y;cells.splice(cells.indexOf(found),1)}
      else{x=.06+.88*hash('overflow-x'+id+i);y=.10+.80*hash('overflow-y'+id+i)}
    }
    const p={x,y,size:(dense?3.3:7)+(dense?4.3:8)*hash(id+':size')**2,
      hue:hash(id+':tint')>.78?15+25*hash(id+':warm'):207+83*hash(id+':cool'),
      halo:(dense?5:10)+(dense?6:11)*hash(id+':halo'),opacity:.72+.28*hash(id+':light')}
    occupied.push(p);res.set(id,p)
  }
  return res
}
function environmentArt() {
  const dust=Array.from({length:235},(_,i)=>{
    const phase='dust:'+i
    const x=1200*hash(phase+':x')
    const y=800*(hash(phase+':field')>.36?.78-.52*x/1200+(hash(phase+':y')-.5)*.37:hash(phase+':y'))
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(.25+.75*hash(phase+':r')).toFixed(2)}" fill="#e2ccff" opacity="${(.16+.29*hash(phase+':a')).toFixed(2)}"/>`
  }).join('')
  return `<svg viewBox="0 0 1200 800" preserveAspectRatio="none" focusable="false" aria-hidden="true">
    <defs><filter id="space-haze"><feGaussianBlur stdDeviation="25"/></filter>
    <linearGradient id="space-cloud"><stop stop-color="#4966de" stop-opacity=".04"/><stop offset=".32" stop-color="#8078fd" stop-opacity=".32"/><stop offset=".64" stop-color="#d186db" stop-opacity=".33"/><stop offset="1" stop-color="#ff8fc4" stop-opacity=".09"/></linearGradient></defs>
    <g fill="none"><path d="M -130 695 C 190 746 370 470 741 414 S 1115 303 1325 108" stroke="url(#space-cloud)" stroke-width="128" filter="url(#space-haze)"/>
    <path d="M -100 733 C 258 751 411 490 789 405 S 1102 290 1280 160" stroke="url(#space-cloud)" stroke-width="29" filter="url(#space-haze)"/>
    <path d="M -105 618 C 307 681 424 401 757 337 S 1120 239 1252 83" stroke="#bcb3ff" stroke-opacity=".13"/>
    <path d="M -80 746 C 267 716 477 467 876 404 S 1135 281 1290 95" stroke="#f8bff0" stroke-opacity=".10"/>
    <path d="M -90 784 C 263 791 441 551 864 456 S 1134 390 1276 201" stroke="#c3b7ff" stroke-opacity=".11"/>
    <path d="M 1165 840 C 869 566 1400 595 1190 167" stroke="#fa83c5" stroke-opacity=".28" stroke-width="13" filter="url(#space-haze)"/></g>
    ${dust}</svg>`
}
type Rect={left:number;top:number;right:number;bottom:number}
type Size={width:number;height:number}
const width=(r:Rect)=>r.right-r.left
const height=(r:Rect)=>r.bottom-r.top
const overlaps=(a:Rect,b:Rect)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom
const contains=(outer:Rect,r:Rect)=>outer.left<=r.left&&outer.right>=r.right&&outer.top<=r.top&&outer.bottom>=r.bottom
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(n,hi))
const inset=(r:Rect,n:number):Rect=>({left:r.left+n,top:r.top+n,right:r.right-n,bottom:r.bottom-n})
const intersection=(a:Rect,b:Rect):Rect=>({
  left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom),
})
const panelRect=(left:number,top:number,w:number,h:number):Rect=>({left,top,right:left+w,bottom:top+h})

/** Coordinates share the viewport space used by getBoundingClientRect(). */
export function placeSkyReader(star:Rect,bounds:Rect,preferred:Size,controls:Rect[]):Rect|null {
  if(width(bounds)<=0||height(bounds)<=0||preferred.width<=0||preferred.height<=0)return null
  const anchor=inset(star,-10)
  const blocked=[anchor,...controls.map(r=>inset(r,-6))]
  function diagonals(w:number,h:number):Rect[] {
    return [
      panelRect(anchor.right,anchor.bottom,w,h),panelRect(anchor.left-w,anchor.bottom,w,h),
      panelRect(anchor.right,anchor.top-h,w,h),panelRect(anchor.left-w,anchor.top-h,w,h),
    ]
  }
  const bestDiagonal=diagonals(preferred.width,preferred.height)
    .find(r=>contains(bounds,r)&&!blocked.some(b=>overlaps(r,b)))
  if(bestDiagonal)return bestDiagonal

  // Any largest obstacle-free rectangle can extend to a viewport or obstacle
  // edge. Within each space, keep as much of the panel as possible and slide
  // it only as far from an anchored position as needed.
  const cuts=blocked.filter(b=>overlaps(b,bounds)).map(b=>intersection(b,bounds))
  const xs=[...new Set([bounds.left,bounds.right,...cuts.flatMap(b=>[b.left,b.right])])].sort((a,b)=>a-b)
  const ys=[...new Set([bounds.top,bounds.bottom,...cuts.flatMap(b=>[b.top,b.bottom])])].sort((a,b)=>a-b)
  let best:Rect|null=null,bestArea=0,bestDistance=Infinity,bestOrder=Infinity
  for(let a=0;a<xs.length-1;a++)for(let b=a+1;b<xs.length;b++){
    for(let c=0;c<ys.length-1;c++)for(let d=c+1;d<ys.length;d++){
      const area={left:xs[a],right:xs[b],top:ys[c],bottom:ys[d]}
      if(cuts.some(r=>overlaps(area,r)))continue
      const w=Math.min(width(area),preferred.width),h=Math.min(height(area),preferred.height)
      if(w*h<bestArea)continue
      for(const [order,ideal] of diagonals(w,h).entries()){
        const x=clamp(ideal.left,area.left,area.right-w),y=clamp(ideal.top,area.top,area.bottom-h)
        const distance=(x-ideal.left)**2+(y-ideal.top)**2
        if(w*h>bestArea||distance<bestDistance||distance===bestDistance&&order<bestOrder){
          best=panelRect(x,y,w,h);bestArea=w*h;bestDistance=distance;bestOrder=order
        }
      }
    }
  }
  return best
}

export function attachSky(host:HTMLElement, rows:ThoughtCard[], announce:(text:string)=>void) {
  host.innerHTML=`<div class="sky-canvas" aria-label="Star field">
    <div class="sky-air" aria-hidden="true">${environmentArt()}</div><div class="sky-stars"></div>
    ${rows.length?'':'<p class="sky-empty">No thoughts yet.</p>'}</div>
    <div class="sky-zoom"><button data-sky="out" aria-label="Zoom out">−</button><button data-sky="home" aria-label="Reset view">◎</button><button data-sky="in" aria-label="Zoom in">+</button></div>
    <aside class="sky-reading" hidden aria-label="Selected Thought"></aside>`
  const map=host.querySelector<HTMLElement>('.sky-canvas')!, stars=host.querySelector<HTMLElement>('.sky-stars')!
  const reader=host.querySelector<HTMLElement>('.sky-reading')!
  const controls=[host.querySelector('.sky-zoom'),host.closest('.aux-sky')?.querySelector('.aux-close')]
    .filter((node):node is Element=>!!node)
  const viewport=window.visualViewport
  const byId=new Map(rows.map(t=>[t.id,t]))
  const buttons=rows.map((t,i)=>{
    const b=document.createElement('button');b.type='button';b.className='sky-node';b.dataset.star=t.id;b.tabIndex=i===0?0:-1
    b.setAttribute('aria-pressed','false')
    const lead=t.expressions[0]?.body.replace(/\s+/g,' ').slice(0,76)??''
    b.setAttribute('aria-label',`Thought ${i+1}: ${new Date(t.recorded_at).toLocaleDateString()}, ${lead}`)
    b.append(document.createElement('i'));stars.append(b);return b
  })
  let coords=new Map<string,Point>(),zoom=1,dx=0,dy=0,selected='',current=0
  let drag:{x:number;y:number;dx:number;dy:number;moved:boolean}|null=null
  let suppressClick=false
  function place() {
    for(const b of buttons){
      const p=coords.get(b.dataset.star??'');if(!p)continue
      const x=(p.x-.5)*zoom+.5+dx,y=(p.y-.5)*zoom+.5+dy
      b.style.left=`${x*100}%`;b.style.top=`${y*100}%`
      b.setAttribute('aria-pressed',String(b.dataset.star===selected))
      b.style.setProperty('--target',`${rows.length>50?Math.min(39,13*zoom):40}px`)
    }
    requestPlacement()
  }
  let frame=0
  function requestPlacement() {
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;positionReader()})
  }
  function positionReader() {
    if(reader.hidden)return
    const core=buttons.find(b=>b.dataset.star===selected)?.querySelector('i')
    if(!core)return
    const hostRect=host.getBoundingClientRect()
    const visible=panelRect(viewport?.offsetLeft??0,viewport?.offsetTop??0,
      viewport?.width??document.documentElement.clientWidth,viewport?.height??document.documentElement.clientHeight)
    const mapBounds=intersection(map.getBoundingClientRect(),visible)
    const bounds=inset(mapBounds,8),star=core.getBoundingClientRect()
    const previousScroll=reader.scrollTop
    reader.style.removeProperty('--sky-room-width')
    reader.style.removeProperty('--sky-room-height')
    const preferred=reader.getBoundingClientRect()
    const at=overlaps(star,mapBounds)?placeSkyReader(star,bounds,{width:preferred.width,height:preferred.height},
      controls.map(el=>el.getBoundingClientRect())):null
    reader.style.visibility=at?'':'hidden'
    if(!at)return // Panning out of view must not pin an unrelated card to the screen.
    reader.style.left=`${at.left-hostRect.left-host.clientLeft+host.scrollLeft}px`
    reader.style.top=`${at.top-hostRect.top-host.clientTop+host.scrollTop}px`
    reader.style.setProperty('--sky-room-width',`${width(at)}px`)
    reader.style.setProperty('--sky-room-height',`${height(at)}px`)
    reader.scrollTop=previousScroll
  }
  const placementObserver=new ResizeObserver(requestPlacement)
  placementObserver.observe(reader)
  controls.forEach(el=>placementObserver.observe(el))
  window.addEventListener('resize',requestPlacement)
  const onScroll=(event:Event)=>{
    if(!(event.target instanceof Node)||!reader.contains(event.target))requestPlacement()
  }
  window.addEventListener('scroll',onScroll,true)
  viewport?.addEventListener('resize',requestPlacement)
  viewport?.addEventListener('scroll',requestPlacement)
  const observer=new ResizeObserver(()=>{
    coords=points(rows,map.clientWidth||1000,map.clientHeight||650)
    for(const b of buttons) {
      const p=coords.get(b.dataset.star??'');if(!p)continue
      b.style.setProperty('--core',`${p.size}px`)
      b.style.setProperty('--halo',`${p.halo}px`)
      b.style.setProperty('--light',`hsl(${p.hue} 90% 81% / ${p.opacity})`)
    }
    place()
  })
  observer.observe(map)
  function choose(id:string) {
    const t=byId.get(id);if(!t)return
    selected=id;reader.hidden=false
    reader.innerHTML=`<div class="sky-read-head"><time>${h(new Date(t.recorded_at).toLocaleString())}</time><button type="button" data-sky="fold">Close reading</button></div>
       <div class="sky-read-body">${t.expressions.map(e=>`<section><span class="language">${expressionLabels[e.slot]}</span><p>${h(e.body)}</p></section>`).join('')}</div>`
    place();positionReader();reader.querySelector('button')?.focus({preventScroll:true})
    announce('Reading one private Thought.')
  }
  host.onclick=e=>{
    const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button')
    if(!b)return
    if(b.dataset.star){if(suppressClick){suppressClick=false;return}choose(b.dataset.star);return}
    switch(b.dataset.sky){
      case 'fold': reader.hidden=true;buttons.find(x=>x.dataset.star===selected)?.focus({preventScroll:true});return
      case 'home': zoom=1;dx=dy=0;break
      case 'in': zoom=Math.min(4,zoom*1.35);break
      case 'out': zoom=Math.max(.65,zoom/1.35);break
      default:return
    }
    place();announce(`Sky zoom ${Math.round(zoom*100)} percent.`)
  }
  map.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)||!buttons.length)return
    e.preventDefault()
    const source=(e.target as HTMLElement).closest<HTMLButtonElement>('.sky-node')
    const index=source?buttons.indexOf(source):current
    buttons[current].tabIndex=-1
    current=(index+(e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length
    const target=buttons[current],p=coords.get(target.dataset.star??'')
    if(p&&((p.x-.5)*zoom+.5+dx<.07||(p.x-.5)*zoom+.5+dx>.93||(p.y-.5)*zoom+.5+dy<.08||(p.y-.5)*zoom+.5+dy>.90)){
      dx=(.5-p.x)*zoom;dy=(.5-p.y)*zoom;place()
    }
    target.tabIndex=0;target.focus({preventScroll:true})
  }
  map.onpointerdown=e=>{if(e.button!==0)return;suppressClick=false;drag={x:e.clientX,y:e.clientY,dx,dy,moved:false}}
  map.onpointermove=e=>{
    if(!drag||!e.buttons)return
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
    drag.moved=true
    if(!map.hasPointerCapture(e.pointerId))map.setPointerCapture(e.pointerId)
    dx=Math.max(-1.6,Math.min(1.6,drag.dx+(e.clientX-drag.x)/map.clientWidth))
    dy=Math.max(-1.6,Math.min(1.6,drag.dy+(e.clientY-drag.y)/map.clientHeight))
    place()
  }
  map.onpointerup=()=>{suppressClick=Boolean(drag?.moved);drag=null}
  map.onpointercancel=()=>{drag=null}
  return ()=>{
    observer.disconnect();placementObserver.disconnect()
    if(frame)cancelAnimationFrame(frame)
    window.removeEventListener('resize',requestPlacement)
    window.removeEventListener('scroll',onScroll,true)
    viewport?.removeEventListener('resize',requestPlacement)
    viewport?.removeEventListener('scroll',requestPlacement)
  }
}
