const api='/.netlify/functions/factory-',live=location.origin==='https://ecomile.pro'
const savedLink=location.hash.match(/^#access=(cs_(?:test|live)_[a-zA-Z0-9]+)\.([a-f0-9]{64})$/)
const returnedSession=new URLSearchParams(location.search).get('session_id')
let sid=savedLink?.[1]||returnedSession||history.state?.order
let linkToken=savedLink?.[2]||(!returnedSession?history.state?.linkToken:null)||null
// Remove bearer secrets from the address before any analytics can read it.
if(sid)history.replaceState({order:sid,linkToken},'',location.pathname)
function accessHeaders(){return linkToken?{'X-PPS-Access':linkToken}:{}}
let verified=false,seen=false,timer,ready=false
function state(){try{return live&&localStorage.getItem('pps_meta')==='yes'&&!navigator.globalPrivacyControl}catch{return false}}
function track(event,id){
 if(!state())return
 try{
 if(!window.fbq){
  const q=window.fbq=window._fbq=function(){q.callMethod?q.callMethod.apply(q,arguments):q.queue.push(arguments)}
  Object.assign(q,{push:q,queue:[],loaded:true,version:'2.0'})
  const script=document.createElement('script');script.async=true;script.src='https://connect.facebook.net/en_US/fbevents.js';document.head.append(script)
  q('set','autoConfig',false,'1403441134581587');q('init','1403441134581587')
 }
 const eventID=id||crypto.randomUUID(),params={value:15,currency:'EUR',content_ids:['PPS'],content_type:'product'}
 window.fbq(event==='ViewContent_pps_7s'?'trackCustom':'track',event,params,{eventID})
 ;(window.dataLayer||=[]).push({event,event_id:eventID,...params})
 }catch{}
}
async function request(data,route='access'){
 const r=await fetch(api+route,{method:'POST',headers:{'Content-Type':'application/json',...accessHeaders()},body:JSON.stringify({id:sid,language:lang.toLowerCase(),...data}),cache:'no-store',signal:AbortSignal.timeout(24000)})
 if(!r.ok)throw Error('Unavailable')
 return r.json()
}
async function analytics(){
 clearTimeout(timer)
 if(!state())return
 if(!ready){ready=true;track('PageView')}
 if(verified){
  try{const r=await request({action:'purchase',accept:true});if(r.event&&state())track('Purchase',r.event)}catch{}
 }else if(!seen&&!sid){timer=setTimeout(()=>{if(state()){seen=true;track('ViewContent');track('ViewContent_pps_7s')}},7000)}
}
function choice(ok){
 try{localStorage.setItem('pps_meta',ok?'yes':'no')}catch{}
 if(window.fbq)window.fbq('consent',ok&&state()?'grant':'revoke')
 if(!ok)ready=false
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
   track('InitiateCheckout');location.assign(r.url)
  }catch{f.lastElementChild.textContent=problem();b.disabled=false}
 }
}
function privacy(){window.open('/privacy/','_blank','noopener')}
function address(){return api+'download?product=PPS&session_id='+encodeURIComponent(sid)}
async function access(){
 try{
  const r=await fetch(address()+'&verify=1',{cache:'no-store',headers:accessHeaders()});const x=await r.json()
  if(!r.ok||!x.paid||x.live!==live||x.product!=='PPS'||x.value!==15||x.currency!=='EUR')throw Error()
  verified=true;render();analytics();scrollTo(0,0)
 }catch{verified=false;render();modal('PPS','<div class="modal">'+T('Payment not verified. Do not pay again.','Оплата не подтверждена. Не оплачивайте повторно.')+' '+problem()+'<button class="btn" onclick="dialog.close();access()">'+T('Retry','Проверить снова')+'</button></div>')}
}
async function asset(l,type){
 if(!verified)return
 const files=[],a=l+'-'+type;let count=1,hash
 for(let i=0;i<count;i++){
  const r=await fetch(address()+'&asset='+a+'&part='+i,{cache:'no-store',headers:accessHeaders()})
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
async function signup(){
 const f=$('#signup')
 f.onsubmit=async e=>{
  e.preventDefault()
  try{await request({action:'subscribe',accept:f.querySelector('[type=checkbox]').checked,role:f.querySelector('select').selectedIndex});$('.status').textContent=T('Consent saved.','Согласие сохранено.')}
  catch{$('.status').textContent=problem()}
 }
 f.insertAdjacentHTML('beforeend','<button type="button" class="textlink" id="withdraw">'+T('Withdraw consent','Отозвать согласие')+'</button>')
 $('#withdraw').onclick=async()=>{try{await request({action:'withdraw'});f.reset();$('.status').textContent=T('Consent withdrawn.','Согласие отозвано.')}catch{$('.status').textContent=problem()}}
 try{
  const x=await request({action:'access'})
  const u=new URL(x.link)
  const match=u.hash.match(/^#access=(cs_(?:test|live)_[a-zA-Z0-9]+)\.([a-f0-9]{64})$/)
  if(u.origin!==location.origin||!match||match[1]!==sid)throw Error()
  linkToken=match[2]
  history.replaceState({order:sid,linkToken},'',location.pathname)
  const copy=$('#copy-link');if(copy)copy.hidden=false
  const status=$('#delivery-status')
  if(status)status.textContent=x.delivery==='sent'?T('Your access link has been emailed to you. You can copy the link for later.','Ссылка для доступа отправлена на вашу почту. Также можете скопировать ссылку и сохранить её.'):x.delivery==='test'?T('Test mode: no email sent. Copy the access link to test it in another browser.','Тестовый режим: письмо не отправлено. Скопируйте ссылку для проверки в другом браузере.'):T('Save the access link. If the email does not arrive, contact hello@ecomile.pro.','Сохраните ссылку. Если письмо не придёт, напишите на hello@ecomile.pro.')
 }catch{const status=$('#delivery-status');if(status)status.textContent=problem()}
}

async function copyAccess(){
 if(!verified||!sid||!linkToken)return
 const url=location.origin+location.pathname+'#access='+sid+'.'+linkToken
 try{await navigator.clipboard.writeText(url);$('#copy-link').textContent=T('Link copied','Ссылка скопирована')}
 catch{window.prompt(T('Copy your access link','Скопируйте ссылку доступа'),url)}
}
