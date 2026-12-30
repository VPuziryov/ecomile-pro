const api='/.netlify/functions/factory-',live=location.origin==='https://ecomile.pro'
let sid=new URLSearchParams(location.search).get('session_id')||history.state?.order
if(sid)history.replaceState({order:sid},'',location.pathname)
let verified=false,seen=false,timer,purchaseBusy=false,purchaseDone=false,orderValue=null
const sent=new Set()
function state(){try{return live&&localStorage.getItem('pps_meta')!=='no'&&!navigator.globalPrivacyControl}catch{return false}}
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
 if(!state())return false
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
async function analytics(){
 if(!state()){clearTimeout(timer);timer=undefined;return}
 const page=once('PageView')
 if(!sid){
  const view=once('ViewContent')
  if(!seen&&!timer)timer=setTimeout(()=>{
   timer=undefined
   if(state()&&!sid){seen=true;once('ViewContent_pps_7s')}
  },7000)
  await Promise.all([page,view])
 }else if(verified&&!purchaseBusy&&!purchaseDone){
  purchaseBusy=true
  try{
   if(await loadPixel()&&state()){
    const r=await request({action:'purchase',accept:true})
    if(r.event===null)purchaseDone=true
    else if(validValue(r.value)&&r.value>0&&/^[a-f0-9]{64}$/.test(r.event||''))purchaseDone=await track('Purchase',r.event,r.value)
   }
  }catch{}finally{purchaseBusy=false}
 }
}
function choice(ok){
 try{localStorage.setItem('pps_meta',ok?'yes':'no')}catch{}
 if(window.fbq)window.fbq('consent',ok&&state()?'grant':'revoke')
 $('#prefs')?.remove();analytics()
}
function prefs(){
 $('#prefs')?.remove()
 document.body.insertAdjacentHTML('beforeend','<aside id="prefs" class="access" style="position:fixed;bottom:10px;left:4%;max-width:min(420px,92%);z-index:10;box-shadow:0 6px 40px #001c3040">'+T('Allow Meta Pixel to measure visits and purchases?','Разрешить Meta Pixel измерять посещения и покупки?')+' <a class="textlink" href="/privacy/">Privacy</a><div class="row"><button class="btn" onclick="choice(false)">'+T('Decline','Отказаться')+'</button><button class="btn" onclick="choice(true)">'+T('Allow','Разрешить')+'</button></div></aside>')
}
function legal(){return T('Digital content for personal business use. Both editions, online HTML and downloadable PDF. One payment of €15. Delivery after confirmation. Statutory remedies for faulty content remain available.','Цифровые материалы для собственного использования. Обе версии онлайн и в PDF за €15 разово. Выдача после подтверждения оплаты. Законные права в случае недостатков контента сохраняются.')+'<br>SIA Ecomile · 44103125688 · Kalnciema iela 123B, Rīga, LV-1046, Latvia · <a href="mailto:hello@ecomile.pro">hello@ecomile.pro</a> · <a href="/privacy/" target="_blank" rel="noopener">Privacy</a>'}
const problem=()=>T('Unavailable. Please try again or contact hello@ecomile.pro.','Сервис недоступен. Повторите попытку или напишите на hello@ecomile.pro.')
function checkout(){
 modal(T('Order summary','Ваш заказ'),`<form id="pay" class="modal form"><h3>Permanent Presence System · €15</h3><small>${legal()}</small>${live?'':T('Test mode · sample files only','Тестовый режим · только образцы файлов')}<label class="consent"><input type="checkbox" required>${T('I accept the terms, request immediate delivery and acknowledge that my right of withdrawal ends when supply starts.','Принимаю условия, прошу немедленно предоставить материалы и подтверждаю утрату права на отказ с началом предоставления контента.')}</label><button class="cta">${live?'Stripe · €15':'Stripe TEST · €15'}</button><div role="status"></div></form>`)
 $('#pay').onsubmit=async e=>{
  e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true
  try{
   const r=await request({product:'PPS',immediate:f.querySelector('[type=checkbox]').checked},'checkout')
   if(new URL(r.url).origin!=='https://checkout.stripe.com')throw Error()
   // Analytics must not hold up Stripe, including when a blocker stalls the script.
   let deadline
   try{await Promise.race([track('InitiateCheckout'),new Promise(resolve=>{deadline=setTimeout(resolve,250)})])}finally{clearTimeout(deadline)}
   location.assign(r.url)
  }catch{f.lastElementChild.textContent=problem();b.disabled=false}
 }
}
function privacy(){window.open('/privacy/','_blank','noopener')}
function validValue(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=15&&Math.abs(v*100-Math.round(v*100))<1e-8}
function address(){return api+'download?product=PPS&session_id='+encodeURIComponent(sid)}
async function access(){
 try{
  const r=await fetch(address()+'&verify=1',{cache:'no-store'});const x=await r.json()
  if(!r.ok||!x.paid||x.live!==live||x.product!=='PPS'||!validValue(x.value)||x.currency!=='EUR')throw Error()
  orderValue=x.value;verified=true;render();analytics();scrollTo(0,0)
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
