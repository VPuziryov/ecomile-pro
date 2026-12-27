const crypto=require('node:crypto')
const F=require('./factory')
const SOURCE='asia-explorer-hub', PROD_HUB='https://hub.asiaexplorer.org', TEST_HUB='https://deploy-preview-2--asia-explorer-hub.netlify.app'
const PATH='/first-72-hours-in-vietnam/', RETURN='/hub-dp002-complete/'
const META='1362658858277967', GA='G-R97TB07Y1S'
const tags=['utm_source','utm_medium','utm_campaign','utm_id','utm_term','utm_content']
const tagValue=v=>typeof v==='string'&&/^[\p{L}\p{N} ._~+%-]{1,160}$/u.test(v)?v:''
const fbclid=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,400}$/.test(v)?v:''
const fbCookie=v=>typeof v==='string'&&/^fb\.\d\.\d{10,13}\.[A-Za-z0-9_.-]{1,400}$/.test(v)?v:''
const gaClient=v=>typeof v==='string'&&/^\d{1,20}\.\d{1,20}$/.test(v)?v:''
const gaSession=v=>typeof v==='string'&&/^\d{1,20}$/.test(v)?v:''
const hubOrigin=c=>c.live?PROD_HUB:TEST_HUB
const context=e=>{const c=F.context(e);return c&&(c.live||c.hubPreview)?c:null}
const secret=c=>process.env[c.live?'HUB_DP002_WEBHOOK_SECRET':'HUB_DP002_TEST_WEBHOOK_SECRET']
const enabled=c=>!!(c?.enabled&&F.allowed(F.product('DP-002'),c)&&/^whsec_[A-Za-z0-9_]+$/.test(secret(c)||'')&&(!c.live||process.env.FACTORY_HUB_DP002_LIVE_APPROVED==='true'))
const sourceOrder=o=>o?.code==='DP-002'&&o.source===SOURCE
const receiptKey=o=>'receipt/'+o.event_id
async function db(c){return F.store(c,'hub-dp002-v1')}
async function hasReceipt(c,o){
 if(!sourceOrder(o)||!c||(!c.live&&!c.hubPreview))return false
 const r=await (await db(c)).get(receiptKey(o),{type:'json',consistency:'strong'})
 return r?.eventId===o.event_id&&r.lang===o.lang&&r.amount===o.p.amount&&r.currency===o.p.currency&&r.live===c.live
}
function checkoutMetadata(form,e,c){
 const gpc=e.headers['sec-gpc']==='1'||form.get('gpc')==='1'
 const analytics=form.get('analytics')==='1',marketing=form.get('marketing')==='1'&&!gpc
 const m={source:SOURCE,lang:form.get('language'),consent_v:'aeh-v1',analytics:analytics?'1':'0',marketing:marketing?'1':'0'}
 // The test path cannot receive real vendor identifiers or send vendor events.
 if(analytics||marketing)for(const k of tags){const v=tagValue(form.get(k));if(v)m[k]=v}
 if(marketing){const click=fbclid(form.get('fbclid'));if(click)m.fbclid=click;if(c.live){for(const k of ['fbp','fbc']){const v=fbCookie(form.get(k));if(v)m[k]=v}const ua=e.headers['user-agent'];if(typeof ua==='string')m.ua=ua.slice(0,400);const ip=e.headers['x-nf-client-connection-ip'];if(typeof ip==='string'&&require('node:net').isIP(ip))m.ip=ip}}
 if(analytics&&c.live){const id=gaClient(form.get('ga_client_id')),sid=gaSession(form.get('ga_session_id'));if(id)m.ga_client_id=id;if(sid)m.ga_session_id=sid}
 return m
}
function checkoutData(c,form,e){
 const p=F.product('DP-002'),lang=form.get('language'),nonce=form.get('nonce')
 if(!p.languages.includes(lang)||!/^[a-f0-9]{64}$/.test(nonce||'')||form.get('product')!=='DP-002')return null
 const meta={factory_product:'DP-002',delivery_hash:F.digest(nonce),...checkoutMetadata(form,e,c)}
 const data=new URLSearchParams({mode:'payment','line_items[0][price_data][currency]':p.currency,'line_items[0][price_data][unit_amount]':String(p.amount),'line_items[0][price_data][product_data][name]':lang==='ru'?'Первые 72 часа во Вьетнаме — PDF (RU)':p.name+' (EN)','line_items[0][quantity]':'1',locale:lang,billing_address_collection:'required',success_url:c.origin+RETURN+'?lang='+lang+'&session_id={CHECKOUT_SESSION_ID}',cancel_url:hubOrigin(c)+(lang==='ru'?'/ru':'')+PATH+'?cancelled=1','payment_intent_data[metadata][factory_product]':'DP-002','payment_intent_data[metadata][source]':SOURCE,'custom_text[submit][message]':lang==='ru'?'PDF, 26 страниц, одна редакция. Продавец SIA Ecomile. Действуют предусмотренные законом права потребителя.':'PDF, 26 pages, one language edition. Seller: SIA Ecomile. Statutory consumer rights apply.'})
 for(const [k,v] of Object.entries(meta))data.set('metadata['+k+']',v)
 return {data,nonce,lang,key:'hub-dp002-'+F.digest(nonce)}
}
function verifySignature(raw,header,key,now=Date.now()){
 if(!key||typeof header!=='string'||header.length>2048)return false
 const parts=header.split(','), ts=parts.find(x=>x.startsWith('t='))?.slice(2)
 if(!/^\d{10}$/.test(ts||'')||Math.abs(now/1000-Number(ts))>300)return false
 const expected=crypto.createHmac('sha256',key).update(ts+'.').update(raw).digest()
 return parts.filter(x=>x.startsWith('v1=')).some(p=>/^[a-f0-9]{64}$/.test(p.slice(3))&&crypto.timingSafeEqual(expected,Buffer.from(p.slice(3),'hex')))
}
async function record(c,o,created){
 await (await db(c)).setJSON(receiptKey(o),{eventId:o.event_id,lang:o.lang,amount:o.p.amount,currency:o.p.currency,live:c.live,paidAt:created},{onlyIfNew:true})
}
// Purchase is server-only. Strong reads and conditional create prevent concurrent sends.
// A failed/ambiguous delivery keeps the same event/transaction ID; recovery uses a
// conditional expired-claim replacement, never a new purchase ID.
async function once(c,o,vendor,send){
 const store=await db(c),key='event/'+vendor+'/'+o.event_id,now=Date.now()
 const prev=await store.getWithMetadata(key,{type:'json',consistency:'strong'})
 if(prev?.data?.state==='sent')return true
 // Do not automatically replay Meta events beyond the 48-hour deduplication window.
 if(prev?.data?.first&&now-prev.data.first>47*3600000)return false
 if(prev?.data?.state==='sending'&&now-prev.data.at<120000)return false
 const claim={state:'sending',at:now,first:prev?.data?.first||now}
 const r=await store.setJSON(key,claim,prev?{onlyIfMatch:prev.etag}:{onlyIfNew:true})
 if(!r.modified)return false
 try{if(!await send())return false;return (await store.setJSON(key,{state:'sent',at:Date.now(),first:claim.first},{onlyIfMatch:r.etag})).modified}catch{return false}
}
async function emitPurchases(c,o,created){
 if(!c.live)return true // Never send sandbox events to live destinations.
 const m=o.metadata||{},jobs=[]
 if(m.marketing==='1'){
  const token=process.env.HUB_META_CAPI_ACCESS_TOKEN
  if(!token||process.env.HUB_META_PIXEL_ID!==META)return false
  const user_data={};if(o.email)user_data.em=[F.digest(o.email)];if(m.ua)user_data.client_user_agent=m.ua;if(m.ip)user_data.client_ip_address=m.ip
  if(fbCookie(m.fbp))user_data.fbp=m.fbp;if(fbCookie(m.fbc))user_data.fbc=m.fbc;else if(fbclid(m.fbclid))user_data.fbc='fb.1.'+created*1000+'.'+m.fbclid
  const p={event_name:'Purchase',event_id:o.event_id,event_time:created,action_source:'website',event_source_url:PROD_HUB+(o.lang==='ru'?'/ru':'')+PATH,user_data,custom_data:{content_ids:['DP-002'],content_type:'product',value:15,currency:'EUR'}}
  jobs.push(once(c,o,'meta',async()=>{const r=await fetch('https://graph.facebook.com/v24.0/'+META+'/events',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({data:[p]}),signal:AbortSignal.timeout(6000)});return r.ok&&(await r.json()).events_received===1}))
 }
 if(m.analytics==='1'&&gaClient(m.ga_client_id)){
  const token=process.env.HUB_GA4_MP_API_SECRET;if(!token)return false
  const params={transaction_id:o.event_id,currency:'EUR',value:15,items:[{item_id:'DP-002',item_name:'First 72 Hours in Vietnam',item_variant:o.lang,price:15,quantity:1}],page_location:PROD_HUB+(o.lang==='ru'?'/ru':'')+PATH,engagement_time_msec:1}
  if(gaSession(m.ga_session_id))params.session_id=Number(m.ga_session_id)
  for(const k of tags)if(tagValue(m[k]))params[k]=m[k]
  const payload={client_id:m.ga_client_id,consent:{ad_user_data:'DENIED',ad_personalization:'DENIED'},timestamp_micros:created*1000000,events:[{name:'purchase',params}]}
  jobs.push(once(c,o,'ga',async()=>{const r=await fetch('https://www.google-analytics.com/mp/collect?measurement_id='+GA+'&api_secret='+encodeURIComponent(token),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(6000)});return r.ok}))
 }
 return (await Promise.all(jobs)).every(Boolean)
}
module.exports={SOURCE,PROD_HUB,TEST_HUB,PATH,RETURN,GA,META,hubOrigin,context,enabled,secret,sourceOrder,hasReceipt,checkoutData,verifySignature,record,emitPurchases}
