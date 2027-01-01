const api='/.netlify/functions/factory-',live=location.origin==='https://ecomile.pro'
const query=new URLSearchParams(location.search)
let sid=query.get('session_id')||history.state?.order
const privatePage=!!sid||location.pathname==='/pps/delivery/'
let initialLang=location.pathname.startsWith('/ru/')?'ru':location.pathname.startsWith('/en/')?'en':((query.get('lang')||history.state?.language)==='ru'?'ru':'en')
if(sid)history.replaceState({order:sid,language:initialLang},'','/pps/delivery/')
if(privatePage){const robot=document.querySelector?.('meta[name=robots]');if(robot)robot.content='noindex,nofollow';document.querySelectorAll?.('link[rel=canonical],link[rel=alternate]').forEach(x=>x.remove())}
let verified=false,seen=false,timer,orderValue=null,checkoutBusy=false
const sent=new Set()
let geoConsentRequired=null
function storedChoice(){try{const v=localStorage.getItem('pps_meta');return v==='yes'||v==='no'?v:null}catch{return null}}
function state(){try{if(!live||privatePage||navigator.globalPrivacyControl)return false;const c=storedChoice();if(c)return c==='yes';return geoConsentRequired===false}catch{return false}}
const EU_UK=new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE GB UK'.split(' '))
async function resolveGeo(){
 if(storedChoice()||geoConsentRequired!==null)return
 try{
  const r=await fetch('/.netlify/functions/factory-geo',{cache:'no-store',signal:AbortSignal.timeout(3000)})
  const x=await r.json()
  const cc=String(x.country||'').toUpperCase();geoConsentRequired=!cc||EU_UK.has(cc)
 }catch{geoConsentRequired=true}
 if(geoConsentRequired&&!storedChoice()&&typeof prefs==='function')prefs()
}
window.ecomileFactoryTrackingAllowed=state
let pixelReady
function loadPixel(){
 if(!state())return Promise.resolve(false)
 if(typeof window.ecomileFactoryTrack==='function')return Promise.resolve(true)
 if(!pixelReady){
  const pending=new Promise(resolve=>{
   const script=document.createElement('script')
   script.src='/assets/js/pixel.js?v=factory2'
   let timeout
   const finish=ok=>{clearTimeout(timeout);if(!ok)script.remove();resolve(ok)}
   script.onload=()=>finish(typeof window.ecomileFactoryTrack==='function')
   script.onerror=()=>finish(false)
   timeout=setTimeout(()=>finish(false),1500)
   document.head.append(script)
  })
  pixelReady=pending
  pending.then(ok=>{if(!ok&&pixelReady===pending)pixelReady=undefined},()=>{if(pixelReady===pending)pixelReady=undefined})
 }
 return pixelReady
}
async function track(event,id,value=15){
 if(!state()||event==='Purchase')return false
 try{
  if(!await loadPixel())return false
  if(!state())return false
  const eventID=id||crypto.randomUUID(),params={value,currency:'EUR',content_ids:['PPS'],content_type:'product'}
  return window.ecomileFactoryTrack(event,params,eventID)
 }catch{return false}
}
async function once(event){
 if(sent.has(event))return
 sent.add(event)
 if(!await track(event))sent.delete(event)
}
async function request(data,route='access'){
 const r=await fetch(api+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:sid,language:lang.toLowerCase(),...data}),cache:'no-store',signal:AbortSignal.timeout(24000)})
 if(!r.ok)throw Error('Unavailable')
 return r.json()
}
const utmKeys=['utm_source','utm_medium','utm_campaign','utm_id','utm_term','utm_content','fbclid']
function attribution(){
 if(!state())return {}
 let a={}
 try{a=JSON.parse(sessionStorage.getItem('pps_attribution')||'{}')||{};for(const k of utmKeys){const v=query.get(k);if(v&&/^[\p{L}\p{N} ._~+%-]{1,160}$/u.test(v))a[k]=v}sessionStorage.setItem('pps_attribution',JSON.stringify(a))}catch{}
 return a
}
let gaPromise,gaMeasurement,gaSent=new Set()
function gaEvent(name){
 if(!state()||!gaMeasurement||!window.gtag||gaSent.has(name))return
 gaSent.add(name)
 const item={item_id:'PPS',item_name:'Permanent Presence System v1.0',item_variant:lang.toLowerCase(),price:15,quantity:1}
 const tags=attribution(),page=new URL(location.origin+location.pathname),params={send_to:gaMeasurement}
 for(const k of utmKeys)if(k!=='fbclid'&&tags[k]){params[k]=tags[k];page.searchParams.set(k,tags[k])}
 params.page_location=page.href
 if(name!=='page_view')Object.assign(params,{currency:'EUR',value:15,items:[item]})
 window.gtag('event',name,params)
}
async function loadGA(){
 if(!state())return false
 if(gaPromise)return gaPromise
 gaPromise=(async()=>{
  try{
   const id='G-KXMPX6F89B'
   if(!state())return false
   gaMeasurement=id
   window.dataLayer=window.dataLayer||[]
   window.gtag=window.gtag||function(){window.dataLayer.push(arguments)}
   window.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})
   window.gtag('js',new Date())
   window.gtag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,ignore_referrer:false})
   const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id)
   document.head.append(script)
   return true
  }catch{return false}
 })()
 return gaPromise
}
async function analytics(){
 await resolveGeo()
 if(!state()){clearTimeout(timer);timer=undefined;return}
 attribution()
 const google=loadGA().then(ok=>{if(ok){gaEvent('page_view');gaEvent('view_item')}})
 const page=once('PageView'),view=once('ViewContent')
 if(!seen&&!timer)timer=setTimeout(()=>{timer=undefined;if(state()){seen=true;once('ViewContent_pps_7s')}},7000)
 await Promise.all([page,view,google])
}
function bounded(p,ms){let id;return Promise.race([p,new Promise(resolve=>{id=setTimeout(()=>resolve(null),ms)})]).finally(()=>clearTimeout(id))}
function gaField(key){return new Promise(resolve=>{if(!gaMeasurement||!window.gtag)return resolve('');window.gtag('get',gaMeasurement,key,resolve)})}
function readCookie(name){try{return document.cookie.split('; ').find(x=>x.startsWith(name+'='))?.slice(name.length+1)||''}catch{return ''}}
async function trackingContext(){
 if(!state())return {allowed:false,gpc:!!navigator.globalPrivacyControl}
 const explicit=(()=>{try{return localStorage.getItem('pps_meta')==='yes'}catch{return false}})()
 const a=attribution()
 let ids
 try{if(await bounded(loadGA(),250)){gaEvent('begin_checkout');ids=await bounded(Promise.all([gaField('client_id'),gaField('session_id')]),500)}}catch{}
 if(!state())return {allowed:false,gpc:!!navigator.globalPrivacyControl}
 return {...a,allowed:true,explicit,gpc:false,fbp:readCookie('_fbp'),fbc:readCookie('_fbc'),ga_client_id:ids?.[0],ga_session_id:String(ids?.[1]||'')}
}
function choice(ok){
 try{localStorage.setItem('pps_meta',ok?'yes':'no')}catch{}
 if(window.fbq)window.fbq('consent',ok&&state()?'grant':'revoke')
 if(window.gtag)window.gtag('consent','update',{analytics_storage:ok&&state()?'granted':'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})
 if(!ok)try{sessionStorage.removeItem('pps_attribution')}catch{}
 $('#prefs')?.remove();analytics()
}
function prefs(){
 $('#prefs')?.remove()
 document.body.insertAdjacentHTML('beforeend','<aside id="prefs" class="access" style="position:fixed;bottom:10px;left:4%;max-width:min(420px,92%);z-index:10;box-shadow:0 6px 40px #001c3040">'+T('Allow Meta Pixel and Google Analytics to measure visits and purchases?','Разрешить Meta Pixel и Google Analytics измерять посещения и покупки?')+' <a class="textlink" href="/privacy/">Privacy</a><div class="row"><button class="btn" onclick="choice(false)">'+T('Decline','Отказаться')+'</button><button class="btn" onclick="choice(true)">'+T('Allow','Разрешить')+'</button></div></aside>')
}
const problem=()=>T('Unavailable. Please try again or contact hello@ecomile.pro.','Сервис недоступен. Повторите попытку или напишите на hello@ecomile.pro.')
async function checkout(){
 if(checkoutBusy||privatePage)return
 checkoutBusy=true
 const buttons=Array.from(document.querySelectorAll?.('button.cta')||[])
 buttons.forEach(b=>b.disabled=true)
 try{
  const intent=bounded(track('InitiateCheckout'),250)
  const tracking=await trackingContext()
  const r=await request({product:'PPS',tracking},'checkout')
  if(new URL(r.url).origin!=='https://checkout.stripe.com')throw Error()
  await intent
  location.assign(r.url)
 }catch{alert(problem());buttons.forEach(b=>b.disabled=false);checkoutBusy=false}
}
function privacy(){window.open('/privacy/','_blank','noopener')}
function validValue(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=15&&Math.abs(v*100-Math.round(v*100))<1e-8}
function address(){return api+'download?product=PPS&session_id='+encodeURIComponent(sid)}
async function access(){
 try{
  const r=await fetch(address()+'&verify=1',{cache:'no-store'});const x=await r.json()
  if(!r.ok||!x.paid||x.live!==live||x.product!=='PPS'||!validValue(x.value)||x.currency!=='EUR')throw Error()
  if(!['en','ru'].includes(x.language))throw Error()
  lang=x.language.toUpperCase();history.replaceState({order:sid,language:x.language},'','/pps/delivery/');orderValue=x.value;verified=true;render();scrollTo(0,0)
 }catch{verified=false;render();modal('PPS','<div class="modal">'+T('Payment not verified. Do not pay again.','Оплата не подтверждена. Не оплачивайте повторно.')+' '+problem()+'<button class="btn" onclick="dialog.close();access()">'+T('Retry','Проверить снова')+'</button></div>')}
}
async function asset(l,type){
 if(!verified)return
 const files=[],a=l+'-'+type;let count=1,hash
 for(let i=0;i<count;i++){
  const r=await fetch(address()+'&asset='+a+'&part='+i,{cache:'no-store'})
  if(!r.ok)throw Error()
  count=Number(r.headers.get('X-Parts'));hash=r.headers.get('X-Digest')
  if(!(count>=1&&count<=10))throw Error()
  files.push(await r.arrayBuffer())
 }
 const blob=new Blob(files,{type:type==='pdf'?'application/pdf':'text/html;charset=utf-8'})
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))
 if(Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')!==hash)throw Error()
 return URL.createObjectURL(blob)
}
async function savePDF(l){
 try{let a=document.createElement('a');a.href=await asset(l,'pdf');a.download='PPS-v1.0-'+l+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}catch{alert(problem())}
}
async function readBook(l){
 try{let u=await asset(l,'html');modal('PPS v1.0 · '+l,'<iframe sandbox="allow-popups allow-popups-to-escape-sandbox" title="PPS '+l+'" src="'+u+'"></iframe>',true);dialog.addEventListener('close',()=>URL.revokeObjectURL(u),{once:true})}catch{alert(problem())}
}
