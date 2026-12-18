import type {Session} from '@supabase/supabase-js'
import {hasEnv,readEnv} from '../env.ts'
import {getSupabase} from '../services/supabase.ts'
import {mountNocturne} from './nocturne.ts'

export function startProduct(root:HTMLElement) {
  if(!hasEnv()){root.textContent='Space is not configured.';return}
  const {supabaseUrl, supabaseAnonKey}=readEnv()
  const client=getSupabase()
  const apiRoot=supabaseUrl.replace(/\/$/,'')
  let token:string|null=null, viewOwner:boolean|undefined, stop:(()=>void)|undefined, generation=0
  let applying=false, leaving=false
  const exitIntent='space-signout-pending'
  function finishSignOut() {
    if(leaving)return
    leaving=true
    sessionStorage.setItem(exitIntent,'1')
    token=null;generation++
    stop?.();stop=undefined;viewOwner=undefined
    root.textContent='Signing out…'
    void (async()=>{
      try {
        const {error}=await client.auth.signOut({scope:'local'})
        if(error)throw error
        sessionStorage.removeItem(exitIntent)
        if(location.hash)history.replaceState(null,'',location.pathname+location.search)
        mount(false)
      } catch {
        const retry=document.createElement('button')
        retry.textContent='Retry sign-out'
        retry.onclick=finishSignOut
        root.replaceChildren('Sign-out has not finished. Private content stays hidden. ',retry)
      }finally{leaving=false}
    })()
  }
  const signIn=document.createElement('dialog')
  signIn.className='confirm'
  signIn.setAttribute('aria-labelledby','owner-title')
  signIn.innerHTML=`<form><h2 id="owner-title">Sign in to Space</h2><p>Owner access only.</p>
    <label>Email <input name="email" type="email" autocomplete="username" required></label>
    <label>Password <input name="password" type="password" autocomplete="current-password" required></label>
    <p role="alert"></p><div><button type="button" data-cancel>Cancel</button><button class="accent" type="submit">Sign in</button></div></form>`
  document.body.append(signIn)
  const form=signIn.querySelector('form')!
  const password=form.querySelector<HTMLInputElement>('[name=password]')!
  const submit=form.querySelector<HTMLButtonElement>('[type=submit]')!
  const message=form.querySelector('p[role=alert]')!
  form.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick=()=>signIn.close()
  signIn.addEventListener('close',()=>{password.value='';message.textContent=''})
  function showSignIn(){if(!signIn.open)signIn.showModal()}
  form.onsubmit=async e=>{
    e.preventDefault()
    if(applying)return
    applying=true;submit.disabled=true;message.textContent=''
    try{
      const data=new FormData(form)
      const {data:result,error}=await client.auth.signInWithPassword({email:String(data.get('email')??'').trim(),password:password.value})
      if(error||!result.session)throw new Error('Sign-in failed. Check the owner account and try again.')
      if(!await reconcile(result.session)){await client.auth.signOut({scope:'local'});throw new Error('This account is not the Space owner.')}
      if(signIn.open)signIn.close()
    }catch(error) {message.textContent=(error as Error).message}
    finally{applying=false;submit.disabled=false;password.value=''}
  }
  function mount(owner:boolean, force=false) {
    if(owner===viewOwner&&!force)return
    stop?.()
    viewOwner=owner
    const child=document.createElement('div');root.replaceChildren(child)
    const path=location.hash
    const params=new URLSearchParams(path.split('?')[1]??'')
    stop=mountNocturne(child,{owner,apiRoot,apiKey:supabaseAnonKey,token:async()=>owner?token:null,
      day:params.get('d')??'',onSignIn:showSignIn,onSignOut:finishSignOut,
    })
    if(owner&&(/^#\/writing\/?$/.test(path)||/^#\/sky\/?$/.test(path))){
      child.querySelector<HTMLButtonElement>(path.startsWith('#/writing')?'[data-aux=writing]':'[data-aux=sky]')?.click()
    }
    if(!owner&&(/^#\/sign-in(?:\?|$)/.test(path)||/^#\/(writing|sky)\/?$/.test(path)))showSignIn()
  }
  async function reconcile(session:Session|null) {
    if(leaving||sessionStorage.getItem(exitIntent))return false
    const ticket=++generation
    if(!session){token=null;mount(false);return false}
    try{
      const r=await fetch(apiRoot+'/rest/v1/rpc/is_space_owner',{method:'POST',cache:'no-store',
        headers:{apikey:supabaseAnonKey,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:'{}'})
      const owner=r.ok&&(await r.json())===true
      if(ticket!==generation)return viewOwner===true
      token=owner?session.access_token:null
      mount(owner)
      return owner
    }catch{
      if(ticket===generation){token=null;mount(false)}
      return false
    }
  }
  root.textContent='Opening Space…'
  client.auth.onAuthStateChange((event, session)=>{
    if(leaving||sessionStorage.getItem(exitIntent))return
    if(!session){token=null;generation++;mount(false)}
    else if(!(event==='SIGNED_IN'&&applying))queueMicrotask(()=>void reconcile(session))
  })
  if(sessionStorage.getItem(exitIntent))finishSignOut()
}
