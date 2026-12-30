const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
const F=require('../netlify/lib/factory'),products=require('../netlify/lib/factory-products.json')
const handler=name=>require('../netlify/functions/factory-'+name).handler
const host='deploy-preview-8--ecomile-pro.netlify.app',origin='https://'+host

Object.assign(process.env,{CONTEXT:'deploy-preview',FACTORY_TEST_ENABLED:'true',FACTORY_STRIPE_TEST_KEY:'sk_test_'+F.random(),FACTORY_TELEGRAM_ENABLED:'false'})
const stores={},db=kind=>{
 const m=stores[kind]??=new Map(),etags=stores[kind+'-etags']??=new Map()
 const set=async(k,v,o)=>{if(o?.onlyIfNew&&m.has(k)||o?.onlyIfMatch&&o.onlyIfMatch!==etags.get(k))return {modified:false};const etag=F.random();m.set(k,v);etags.set(k,etag);return {modified:true,etag}}
 return {get:async k=>m.get(k),getWithMetadata:async k=>m.has(k)?{data:m.get(k),etag:etags.get(k)}:null,set,setJSON:set,delete:async k=>m.delete(k)}
}
F.store=async(c,kind='assets')=>db(kind)
const sessions={},files={},checkoutParams={},root=process.env.LOCAL_PPS_INPUT
for(const p of Object.values(products))for(const f of Object.values(p.files)){
 const real=f.sha&&root
 const b=real?fs.readFileSync(root+'/'+f.file):Buffer.concat([Buffer.from(f.name.endsWith('pdf')?'%PDF-':'<!doctype html>'),Buffer.alloc(f.sha?6500000:105217,55)])
 if(f.sha&&!real){f.sha=F.digest(b);f.size=b.length}
 files[f.file]=b;db('assets').set(f.file,b)
}
let refund=0,disputed=false
global.fetch=async (url,opt)=>{
 assert(url.startsWith('https://api.stripe.com/v1/'))
 assert(opt.headers.Authorization.startsWith('Bearer sk_test_'))
 let data
 if(opt.body){
  const d=Object.fromEntries(opt.body),id='cs_test_'+F.random()
  const code=d['metadata[factory_product]']
  assert.equal(d['payment_intent_data[metadata][factory_product]'],code)
  assert(d.success_url.startsWith(origin+(code==='PPS'?'/pps/delivery/':'/before-you-boost/download/')))
  checkoutParams[id]=d
  data=sessions[id]={id,livemode:false,mode:d.mode,status:'open',payment_status:'unpaid',payment_intent:'pi_'+id,amount_total:+d['line_items[0][price_data][unit_amount]'],currency:d['line_items[0][price_data][currency]'],customer_details:{email:'demo@example.invalid'},metadata:Object.fromEntries(Object.entries(d).filter(([k])=>k.startsWith('metadata[')).map(([k,v])=>[k.slice(9,-1),v])),url:'https://checkout.stripe.com/'+id}
 }else if(url.includes('/payment_intents/')){
  const id=url.split('/').pop().split('?')[0],s=sessions[id.slice(3)]
  data={id,status:'succeeded',metadata:{factory_product:s.metadata.factory_product},amount_received:s.amount_total,currency:s.currency,livemode:false,latest_charge:{amount_refunded:refund,disputed}}
 }else data=sessions[url.split('/').pop()]
 return {ok:!!data,json:async()=>data}
}
function api(fn,body,cookie='',query=null){
 return handler(fn)({httpMethod:query?'GET':'POST',queryStringParameters:query,headers:{host,origin,cookie,'content-type':'application/json'},body:JSON.stringify(body)})
}
for(const product of ['PPS','DP-001'])test(product+' • isolated checkout, delivery and negative cases',async()=>{
 const input={product,language:'ru',...(product==='DP-001'?{immediate:true}:{})}
 for(const change of [...(product==='DP-001'?[{immediate:false}]:[]),{product:'invalid'}])assert((await api('checkout',{...input,...change})).statusCode>=400)
 const c=await api('checkout',input)
 assert.equal(c.statusCode,200)
 const cookie=c.headers['Set-Cookie'],id=JSON.parse(c.body).url.split('/').pop(),s=sessions[id]
 assert.equal(s.amount_total,product==='PPS'?1500:1990)
 assert.equal(s.currency,product==='PPS'?'eur':'gbp')
 assert.equal(checkoutParams[id].allow_promotion_codes,product==='PPS'?'true':undefined)
 if(product==='PPS'){
  assert.equal(checkoutParams[id].locale,'ru')
  assert.equal(checkoutParams[id]['metadata[immediate_delivery]'],undefined)
  assert.match(checkoutParams[id]['custom_text[submit][message]'],/сами по себе не означают отказ/)
  assert.equal(checkoutParams[id]['metadata[pps_meta]'],'0')
 }else assert.equal(checkoutParams[id]['metadata[immediate_delivery]'],'accepted-v1')
 const get=(q={},k=cookie)=>api('download',{},k,{session_id:id,...q})
 assert.equal((await get()).statusCode,403)
 Object.assign(s,{status:'complete',payment_status:'paid'})
 assert.equal((await get({},'')).statusCode,403)
 assert.equal((await get({verify:'1',product:product==='PPS'?'DP-001':'PPS'})).statusCode,403)
 assert.equal((await get({asset:'../files'})).statusCode,400)
 const verify=await get({verify:'1'})
 assert.equal(JSON.parse(verify.body).product,product)
 if(product==='PPS')assert.equal(JSON.parse(verify.body).language,'ru')
 for(const k of ['currency','amount_total','livemode','mode']){
  let prev=s[k];s[k]='invalid';assert.equal((await get({verify:'1'})).statusCode,403);s[k]=prev
 }
 refund=1;assert.equal((await get()).statusCode,403);refund=0;disputed=true;assert.equal((await get()).statusCode,403);disputed=false
 if(product==='DP-001'){
  const pdf=await get();assert.equal(pdf.statusCode,200);assert.equal(Buffer.from(pdf.body,'base64').length,105222);return
 }
 for(const [asset,f] of Object.entries(products.PPS.files)){
  const sample=await get({asset,part:'0'})
  assert.equal(sample.statusCode,200)
  assert.equal(sample.headers['Content-Type'],asset.endsWith('-html')?'application/octet-stream':'application/pdf')
  assert.match(sample.headers['Cache-Control'],/no-transform/)
  assert.equal(F.digest(Buffer.from(sample.body,'base64')),sample.headers['X-Digest'])
  assert(Buffer.from(sample.body,'base64').length<2000)
  assert.equal((await F.asset({live:true},'PPS',f)).length,files[f.file].length)
  const original=F.asset
  F.asset=(c,code,f)=>original({...c,live:true},code,f)
  const parts=[]
  for(let i=0;i<3;i++){const r=await get({asset,part:String(i)});assert.equal(r.statusCode,200);assert(r.body.length<4200000);parts.push(Buffer.from(r.body,'base64'))}
  F.asset=original
  assert.deepEqual(Buffer.concat(parts),files[f.file])
  assert.equal((await get({asset,part:'3'})).statusCode,416)
 }
 const post=(action,fields={},key=cookie)=>api('access',{id,action,...fields},key)
 assert.equal((await post('restore',{token:'old'})).statusCode,400)
 assert.equal((await post('subscribe',{role:1,accept:true})).statusCode,400)
 assert.equal((await post('purchase',{accept:true})).statusCode,403)
})
test('untrusted hosts and payment hooks',async()=>{
 assert.equal(F.context({headers:{host:'ecomile.pro'}}),null)
 assert.equal(F.context({headers:{host:'example.invalid'}}),null)
 assert.equal((await api('payment-alert',{})).statusCode,503)
})
test('webhook signature, product matching and replay-safe Telegram delivery (no network)',async()=>{
 const notify=require('../netlify/lib/factory-notify')
 const orig=notify.notify,sent=[],secret=F.random()
 const env={...process.env},originalOrder=F.order
 try{
  Object.assign(process.env,{CONTEXT:'production',FACTORY_TELEGRAM_ENABLED:'true',FACTORY_STRIPE_LIVE_WEBHOOK_SECRET:secret,FACTORY_STRIPE_LIVE_KEY:'sk_live_mock',TELEGRAM_BOT_TOKEN:'test',TELEGRAM_CHAT_ID:'test'})
  notify.notify=async(_,kind,id,code,amount)=>notify.sendOnce(db('alerts'),id+'/'+kind,code+':'+amount,async(_,options)=>{
   sent.push(JSON.parse(options.body).text);return {ok:true,json:async()=>({ok:true,result:{message_id:1}})}
  })
  delete require.cache[require.resolve('../netlify/functions/factory-payment-alert')]
  for(const [code,p] of Object.entries(products)){
   const s={id:'cs_live_'+F.random(),livemode:true,mode:'payment',metadata:{factory_product:code},amount_total:p.amount,currency:p.currency,payment_status:'paid',status:'complete'}
   F.order=async(_,id,token)=>{assert.equal(token,false);return id===s.id?{code,amount:s.amount_total,id,lang:'ru',metadata:s.metadata,event_id:F.digest(id)}:null}
   const event=()=>JSON.stringify({created:Math.floor(Date.now()/1000),livemode:true,type:'checkout.session.completed',data:{object:s}})
   const call=(valid=true,t=Math.floor(Date.now()/1000))=>{
    const v=crypto.createHmac('sha256',valid?secret:'wrong').update(t+'.'+event()).digest('hex')
    return handler('payment-alert')({httpMethod:'POST',headers:{host:'ecomile.pro','stripe-signature':'t='+t+',v1='+v},body:event()})
   }
   assert.equal((await call(false)).statusCode,400);assert.equal((await call(true,1)).statusCode,400)
   s.amount_total++;assert.equal((await call()).body,'Ignored');s.amount_total--
   assert.equal((await call()).statusCode,200);assert.equal((await call()).statusCode,200)
  }
  const s={id:'cs_live_'+F.random(),livemode:true,mode:'payment',metadata:{factory_product:'PPS'},amount_subtotal:1500,amount_total:0,total_details:{amount_discount:1500,amount_tax:0,amount_shipping:0},currency:'eur',payment_status:'no_payment_required',status:'complete',payment_intent:null}
  const raw=JSON.stringify({livemode:true,type:'checkout.session.completed',data:{object:s}}),t=Math.floor(Date.now()/1000),v=crypto.createHmac('sha256',secret).update(t+'.'+raw).digest('hex')
  const call=()=>handler('payment-alert')({httpMethod:'POST',headers:{host:'ecomile.pro','stripe-signature':'t='+t+',v1='+v},body:raw})
  assert.equal((await call()).statusCode,200);assert.equal((await call()).statusCode,200)
  assert.deepEqual(sent,['DP-001:1990','PPS:1500'])
 }finally{notify.notify=orig;F.order=originalOrder;process.env=env}
})
const vm=require('node:vm')
const shared=fs.readFileSync(__dirname+'/../assets/js/pixel.js','utf8')
const access=fs.readFileSync(__dirname+'/../pps/access.js','utf8')
function browser({url='https://ecomile.pro/en/pps/',gpc=false,preference,blocked=false}={}){
 const events=[],timers=new Map(),storage=new Map(),scripts=[],redirects=[]
 if(preference)storage.set('pps_meta',preference)
 let seq=0
 const ctx={location:new URL(url),history:{replaceState(){}},URLSearchParams,URL,crypto,lang:'EN',
 navigator:{globalPrivacyControl:gpc},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},$:()=>null,
 clearTimeout:k=>timers.delete(k),setTimeout:(fn,delay)=>{const id=++seq;timers.set(id,{fn,delay});return id},
 document:{body:{dataset:{}},createElement:()=>({remove(){}}),head:{append(script){
  scripts.push(script.src);if(blocked)return
  if(script.src.includes('/gtag/js'))return
  vm.runInContext(shared,ctx);script.onload()
 }},getElementsByTagName:()=>[{parentNode:{insertBefore(script){scripts.push(script.src)}}}]}}
 ctx.window=ctx;ctx.location.assign=url=>redirects.push(url)
 vm.createContext(ctx);vm.runInContext(access,ctx)
 const getEvents=()=>Array.from(ctx.fbq?.queue||[],x=>Array.from(x)).filter(x=>x[0]==='track'||x[0]==='trackCustom')
 const fire=delay=>{for(const [id,t] of timers)if(t.delay===delay){timers.delete(id);t.fn()}}
 return {ctx,events:getEvents,timers,storage,scripts,fire,redirects}
}
test('PPS defaults to shared Pixel, immediate PageView/ViewContent, one custom dwell event',async()=>{
 const b=browser(),c=b.ctx
 await c.analytics();await c.analytics()
 assert.deepEqual(b.events().map(a=>a.slice(0,2)),[['track','PageView'],['track','ViewContent']])
 assert.equal(b.scripts.filter(x=>x.includes('/assets/js/pixel.js')).length,1)
 assert.equal(b.scripts.filter(x=>x.includes('fbevents.js')).length,1)
 assert.equal(Array.from(c.fbq.queue).filter(a=>a[0]==='init').length,1)
 assert.equal(Array.from(c.fbq.queue).find(a=>a[0]==='init')[1],'1403441134581587')
 assert.equal([...b.timers.values()].filter(x=>x.delay===7000).length,1)
 b.fire(7000);await c.analytics();b.fire(7000)
 assert.deepEqual(b.events().map(a=>a.slice(0,2)),[['track','PageView'],['track','ViewContent'],['trackCustom','ViewContent_pps_7s']])
 await c.track('InitiateCheckout')
 for(const e of b.events()){assert.equal(e[2].value,15);assert.equal(e[2].currency,'EUR');assert.equal(e[2].content_ids[0],'PPS');assert(e[3].eventID)}
 assert.equal(c.dataLayer.filter(x=>x.event).length,4)
 assert(c.dataLayer.some(x=>x[0]==='event'&&x[1]==='page_view'))
 assert(c.dataLayer.some(x=>x[0]==='event'&&x[1]==='view_item'))
 assert.equal(b.events().at(-1)[1],'InitiateCheckout')
})
test('PPS preview, stored refusal and GPC never initialize Pixel; revocation cancels dwell',async()=>{
 for(const args of [{url:origin+'/ru/pps/'},{gpc:true},{preference:'no'}]){
  const b=browser(args);await b.ctx.analytics();await b.ctx.track('InitiateCheckout')
  assert.equal(b.scripts.length,0);assert.equal(b.timers.size,0)
 }
 const b=browser();await b.ctx.analytics();b.ctx.choice(false);b.fire(7000)
 assert.equal(b.events().length,2);assert.equal(b.timers.size,0)
 assert.equal(await b.ctx.track('Purchase','id'),false)
 b.ctx.choice(true);await b.ctx.analytics();b.fire(7000);await new Promise(resolve=>setImmediate(resolve))
 assert.equal(b.events().filter(x=>x[1]==='PageView').length,1)
 assert.equal(b.events().filter(x=>x[1]==='ViewContent_pps_7s').length,1)
})
test('PPS paid return does not load browser analytics or issue Purchase',async()=>{
 const b=browser({url:'https://ecomile.pro/ru/pps/?session_id=cs_live_test'}),c=b.ctx
 c.request=async()=>{throw Error('private page must not submit conversion')}
 vm.runInContext('verified=true',c)
 await Promise.all([c.analytics(),c.analytics()])
 assert.equal(b.events().length,0);assert.equal(b.scripts.length,0)
 assert.equal(await c.track('Purchase','id'),false)
})
test('PPS checkout links directly to Stripe even if trackers never load',async()=>{
 const b=browser({blocked:true}),c=b.ctx
 c.request=async data=>{assert.equal(data.product,'PPS');assert.equal(data.immediate,undefined);return {url:'https://checkout.stripe.com/test'}}
 c.alert=()=>{throw Error('unexpected error')}
 const result=c.checkout()
 await new Promise(resolve=>setImmediate(resolve))
 assert([...b.timers.values()].some(t=>t.delay===250))
 b.fire(250);b.fire(500)
 await new Promise(resolve=>setImmediate(resolve))
 b.fire(500);await result
 assert.deepEqual(b.redirects,['https://checkout.stripe.com/test'])
 b.fire(1500)
})
test('shared Ecomile factory routes DP-001 standard and custom events; regular Ecomile remains unchanged',()=>{
 for(const factory of [true,false]){
  const c={document:{body:{dataset:{page:'ecomile-home'}},createElement:()=>({}),getElementsByTagName:()=>[{parentNode:{insertBefore(){}}}],addEventListener(){}},setTimeout:fn=>{c.dwell=fn}}
  c.window=c;if(factory)c.ecomileFactoryTrackingAllowed=()=>true
  vm.runInNewContext(shared,c)
  if(factory){c.ecomileFactoryTrack('ViewContent_dp001_7s',{currency:'GBP'},'dp');c.ecomileFactoryTrack('Purchase',{currency:'GBP'},'dp2')}
  else c.dwell()
  const q=Array.from(c.fbq.queue,x=>Array.from(x))
  assert(q.some(x=>x[0]==='trackCustom'&&x[1]===(factory?'ViewContent_dp001_7s':'ViewContent_Ecomile_Home_7s')))
  assert(q.some(x=>x[0]==='track'&&x[1]===(factory?'Purchase':'PageView')))
 }
})

test('Legacy PPS browser conversion endpoint never supplies a Purchase ID',async()=>{
 const original={context:F.context,order:F.order,store:F.store}
 try{
  F.context=()=>({valid:true,live:true,origin:'https://ecomile.pro'})
  F.order=async(_,id)=>id==='cs_live_test'?{code:'PPS',event_id:'b'.repeat(64),amount:1500}:null
  F.store=async()=>{throw Error('no browser claim')}
  const call=(id='cs_live_test',accept=true)=>handler('access')({httpMethod:'POST',headers:{origin:'https://ecomile.pro','content-type':'application/json'},body:JSON.stringify({id,action:'purchase',accept})})
  assert.equal((await call('invalid')).statusCode,403);assert.equal((await call('cs_live_test',false)).statusCode,403)
  for(const r of await Promise.all([call(),call()]))assert.deepEqual(JSON.parse(r.body),{event:null,value:15})
 }finally{Object.assign(F,original)}
})
test('actual DP-001 shop still sends immediate events and its original custom event',async()=>{
 const timers=[],nodes={},c={URL,URLSearchParams,crypto,location:new URL('https://ecomile.pro/before-you-boost/'),navigator:{},localStorage:{getItem:()=>null,setItem(){}},
  setTimeout:(fn,delay)=>{timers.push({fn,delay});return timers.length},clearTimeout(){},addEventListener(){},fetch:async()=>({json:async()=>({enabled:true,live:true})}),
  document:{getElementById:id=>id==='download'?null:nodes[id]??=( {classList:{toggle(){}}}),querySelectorAll:()=>[],body:{dataset:{}},createElement:()=>({}),getElementsByTagName:()=>[{parentNode:{insertBefore(){}}}],head:{append(s){vm.runInContext(shared,c);s.onload()}}}}
 c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/../before-you-boost/shop.js','utf8'),c)
 await new Promise(resolve=>setImmediate(resolve))
 const q=()=>Array.from(c.fbq.queue,x=>Array.from(x)).filter(x=>x[0]==='track'||x[0]==='trackCustom')
 assert.deepEqual(q().map(x=>x[1]),['PageView','ViewContent'])
 timers.find(t=>t.delay===7000).fn();await new Promise(resolve=>setImmediate(resolve))
 const last=q().at(-1);assert.equal(last[0],'trackCustom');assert.equal(last[1],'ViewContent_dp001_7s');assert.equal(last[2].currency,'GBP');assert.equal(last[2].value,19.90)
})

test('PROMO PPS: verified partial and fully discounted orders, correct values and protected delivery',async()=>{
 for(const amount of [100,0]){
  const result=await api('checkout',{product:'PPS',language:'ru',immediate:true})
  const id=JSON.parse(result.body).url.split('/').pop(),cookie=result.headers['Set-Cookie'],s=sessions[id]
  const get=(q={},k=cookie)=>api('download',{},k,{session_id:id,...q})
  Object.assign(s,{status:'complete',payment_status:amount?'paid':'no_payment_required',amount_subtotal:1500,amount_total:amount,total_details:{amount_discount:1500-amount,amount_shipping:0,amount_tax:0},payment_intent:amount?'pi_'+id:null})
  assert.equal((await get({verify:'1'})).statusCode,200)
  assert.equal(JSON.parse((await get({verify:'1'})).body).value,amount/100)
  assert.equal((await get({},'')).statusCode,403)
  for(const asset of Object.keys(products.PPS.files))assert.equal((await get({asset,part:'0'})).statusCode,200)
  s.total_details.amount_discount--;assert.equal((await get({verify:'1'})).statusCode,403);s.total_details.amount_discount++
  s.amount_subtotal=1499;assert.equal((await get({verify:'1'})).statusCode,403);s.amount_subtotal=1500
  s.payment_status='unpaid';assert.equal((await get({verify:'1'})).statusCode,403);s.payment_status=amount?'paid':'no_payment_required'
  if(amount){s.payment_status='no_payment_required';assert.equal((await get({verify:'1'})).statusCode,403);s.payment_status='paid';refund=1;assert.equal((await get({verify:'1'})).statusCode,403);refund=0}
  else {s.payment_intent='pi_'+id;assert.equal((await get({verify:'1'})).statusCode,403);s.payment_intent=null}
 }
 const result=await api('checkout',{product:'DP-001',language:'en',immediate:true})
 const id=JSON.parse(result.body).url.split('/').pop()
 Object.assign(sessions[id],{status:'complete',payment_status:'paid',amount_total:100,amount_subtotal:1990,total_details:{amount_discount:1890,amount_tax:0,amount_shipping:0}})
 assert.equal((await api('download',{},result.headers['Set-Cookie'],{session_id:id,verify:'1'})).statusCode,403)
})
test('PPS CAPI and GA4 use verified positive value, stable IDs, consent, retry and dedup',async()=>{
 const T=require('../netlify/lib/pps-tracking'),env={...process.env},sent=[]
 try{
  Object.assign(process.env,{FACTORY_META_CAPI_ACCESS_TOKEN:'mock-secret',FACTORY_GA4_MP_API_SECRET:'mock-secret'})
  const c={live:true,origin:'https://ecomile.pro',e:{headers:{'user-agent':'Mock UA'}}}
  const fields={allowed:true,explicit:true,fbp:'fb.1.1798650000000.123',fbc:'fb.1.1798650000000.ABCD',ga_client_id:'12345.67890',ga_session_id:'1798650000',utm_campaign:'qa-campaign'}
  const metadata=T.metadata(c,{tracking:fields})
  assert.equal(metadata.pps_meta,'1');assert.equal(metadata.pps_ga,'1');assert.equal(metadata.utm_campaign,'qa-campaign')
  for(const denied of [{...fields,allowed:false},{...fields,gpc:true}]){
   const m=T.metadata(c,{tracking:denied});assert.equal(m.pps_meta,'0');assert.equal(m.ga_client_id,undefined);assert.equal(m.fbp,undefined)
  }
  assert.equal(T.metadata({...c,e:{headers:{'sec-gpc':'1'}}},{tracking:fields}).pps_meta,'0')
  assert.equal(T.metadata({...c,live:false},{tracking:fields}).pps_meta,'0')
  const fake=async(url,opt)=>{sent.push({url,body:JSON.parse(opt.body)});return {ok:true,json:async()=>({events_received:1})}}
  const created=Math.floor(Date.now()/1000)
  for(const amount of [100,1500]){
   const o={code:'PPS',amount,lang:'ru',metadata,email:'test@example.invalid',event_id:F.random()}
   assert.equal(await T.emit(c,o,created,fake),true);assert.equal(await T.emit(c,o,created,fake),true)
   const [meta,ga]=sent.slice(-2)
   assert.match(meta.url,/1403441134581587\/events$/)
   const event=meta.body.data[0];assert.equal(event.event_name,'Purchase');assert.equal(event.event_id,o.event_id);assert.equal(event.custom_data.value,amount/100)
   assert.deepEqual(event.user_data.em,[F.digest(o.email)])
   assert.match(ga.url,/measurement_id=G-KXMPX6F89B/)
   const e=ga.body.events[0];assert.equal(e.name,'purchase');assert.equal(e.params.transaction_id,o.event_id);assert.equal(e.params.value,amount/100);assert.equal(e.params.currency,'EUR')
   assert.equal(e.params.utm_campaign,'qa-campaign');assert.equal(e.params.session_id,1798650000);assert(!JSON.stringify(ga.body).includes(o.email))
  }
  assert.equal(sent.length,4)
  for(const o of [{amount:0,metadata},{amount:100,metadata:{pps_tracking:'v1',pps_meta:'0',pps_ga:'0'}},{amount:100,metadata:{}}])assert.equal(await T.emit(c,{...o,code:'PPS',lang:'en',event_id:F.random()},created,fake),true)
  assert.equal(sent.length,4)
  const o={code:'PPS',amount:1500,lang:'en',metadata,email:'test@example.invalid',event_id:F.random()}
  const outcomes=await Promise.all([T.emit(c,o,created,fake),T.emit(c,o,created,fake)])
  assert(outcomes.includes(true));assert.equal(sent.length,6)
  assert.equal(await T.emit(c,o,created,fake),true);assert.equal(sent.length,6)
 }finally{process.env=env}
})
test('PPS conversion vendor retries with stable identifier after failed attempt',async()=>{
 const {once}=require('../netlify/lib/pps-tracking'),d=db('retry');let n=0,now=1000000
 assert.equal(await once(d,'key',async()=>{n++;return false},()=>now),false)
 assert.equal(await once(d,'key',async()=>{n++;return true},()=>now),false)
 now+=120001
 assert.equal(await once(d,'key',async()=>{n++;return true},()=>now),true)
 assert.equal(await once(d,'key',async()=>{n++;return true},()=>now),true)
 assert.equal(n,2)
})
test('PPS Telegram ignores free orders, assets and errors without contacting Telegram',async()=>{
 const notify=require('../netlify/lib/factory-notify'),old=process.env.FACTORY_TELEGRAM_ENABLED
 try{process.env.FACTORY_TELEGRAM_ENABLED='true';const e={headers:{host:'ecomile.pro'}};for(const [kind,amount] of [['paid',0],['pdf',1500],['html',1500],['error',1500]])assert.equal(await notify.notify(e,kind,'cs_live_test','PPS',amount,'ru'),'ignored')}finally{process.env.FACTORY_TELEGRAM_ENABLED=old}
})

test('PPS conversion claims prevent duplicate sends even on stale storage reads',async()=>{
 const {once}=require('../netlify/lib/pps-tracking'),d=db('stale-claims');let n=0
 const send=async()=>{n++;return true}
 const missing={...d,getWithMetadata:async()=>null}
 assert.equal(await once(missing,'key',send),true)
 assert.equal(await once(missing,'key',send),false)
 assert.equal(n,1)
 const prior=await d.getWithMetadata('key')
 const stale={...d,getWithMetadata:async()=>({...prior,data:{state:'sending',first:1,at:1},etag:'obsolete-etag'})}
 assert.equal(await once(stale,'key',send,()=>200000),false)
 assert.equal(n,1)
})
