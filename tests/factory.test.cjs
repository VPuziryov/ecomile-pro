const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
const F=require('../netlify/lib/factory'),products=require('../netlify/lib/factory-products.json')
const handler=name=>require('../netlify/functions/factory-'+name).handler
const host='deploy-preview-8--ecomile-pro.netlify.app',origin='https://'+host

Object.assign(process.env,{CONTEXT:'deploy-preview',FACTORY_TEST_ENABLED:'true',FACTORY_STRIPE_TEST_KEY:'sk_test_'+F.random(),FACTORY_TELEGRAM_ENABLED:'false'})
const stores={},db=kind=>{
 const m=stores[kind]??=new Map()
 return {get:async k=>m.get(k),set:async(k,v,o)=>{if(o?.onlyIfNew&&m.has(k))return {modified:false};m.set(k,v);return {modified:true}}}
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
  assert(d.success_url.startsWith(origin+(code==='PPS'?'/ru/pps/':'/before-you-boost/download/')))
  checkoutParams[id]=d
  data=sessions[id]={id,livemode:false,mode:d.mode,status:'open',payment_status:'unpaid',payment_intent:'pi_'+id,amount_total:+d['line_items[0][price_data][unit_amount]'],currency:d['line_items[0][price_data][currency]'],customer_details:{email:'demo@example.invalid'},metadata:{factory_product:code,delivery_hash:d['metadata[delivery_hash]']},url:'https://checkout.stripe.com/'+id}
 }else if(url.includes('/payment_intents/')){
  const id=url.split('/').pop().split('?')[0],s=sessions[id.slice(3)]
  data={id,status:'succeeded',amount_received:s.amount_total,currency:s.currency,livemode:false,latest_charge:{amount_refunded:refund,disputed}}
 }else data=sessions[url.split('/').pop()]
 return {ok:!!data,json:async()=>data}
}
function api(fn,body,cookie='',query=null){
 return handler(fn)({httpMethod:query?'GET':'POST',queryStringParameters:query,headers:{host,origin,cookie,'content-type':'application/json'},body:JSON.stringify(body)})
}
for(const product of ['PPS','DP-001'])test(product+' • isolated checkout, delivery and negative cases',async()=>{
 const input={product,language:'ru',immediate:true}
 for(const change of [{immediate:false},{product:'invalid'}])assert((await api('checkout',{...input,...change})).statusCode>=400)
 const c=await api('checkout',input)
 assert.equal(c.statusCode,200)
 const cookie=c.headers['Set-Cookie'],id=JSON.parse(c.body).url.split('/').pop(),s=sessions[id]
 assert.equal(s.amount_total,product==='PPS'?1500:1990)
 assert.equal(s.currency,product==='PPS'?'eur':'gbp')
 assert.equal(checkoutParams[id].allow_promotion_codes,product==='PPS'?'true':undefined)
 const get=(q={},k=cookie)=>api('download',{},k,{session_id:id,...q})
 assert.equal((await get()).statusCode,403)
 Object.assign(s,{status:'complete',payment_status:'paid'})
 assert.equal((await get({},'')).statusCode,403)
 assert.equal((await get({verify:'1',product:product==='PPS'?'DP-001':'PPS'})).statusCode,403)
 assert.equal((await get({asset:'../files'})).statusCode,400)
 const verify=await get({verify:'1'})
 assert.equal(JSON.parse(verify.body).product,product)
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
 const env={...process.env}
 try{
  Object.assign(process.env,{CONTEXT:'production',FACTORY_TELEGRAM_ENABLED:'true',FACTORY_STRIPE_LIVE_WEBHOOK_SECRET:secret,TELEGRAM_BOT_TOKEN:'test',TELEGRAM_CHAT_ID:'test'})
  notify.notify=async(_,kind,id,code,amount)=>notify.sendOnce(db('alerts'),id+'/'+kind,code+':'+amount,async(_,options)=>{
   sent.push(JSON.parse(options.body).text);return {ok:true,json:async()=>({ok:true,result:{message_id:1}})}
  })
  delete require.cache[require.resolve('../netlify/functions/factory-payment-alert')]
  for(const [code,p] of Object.entries(products)){
   const s={id:'cs_live_'+F.random(),livemode:true,mode:'payment',metadata:{factory_product:code},amount_total:p.amount,currency:p.currency,payment_status:'paid',status:'complete'}
   const event=()=>JSON.stringify({livemode:true,type:'checkout.session.completed',data:{object:s}})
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
  assert.deepEqual(sent,['DP-001:1990','PPS:1500','PPS:0'])
 }finally{notify.notify=orig;process.env=env}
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
 assert.equal(c.dataLayer.length,4)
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
test('PPS Purchase only after verified paid order, no duplicate; stable event and parameters',async()=>{
 const b=browser({url:'https://ecomile.pro/ru/pps/?session_id=cs_live_test'}),c=b.ctx
 let requests=0;const event='a'.repeat(64)
 c.request=async data=>{assert.equal(data.action,'purchase');requests++;return {event,value:15}}
 await c.analytics();assert.equal(requests,0)
 vm.runInContext('verified=true',c)
 await Promise.all([c.analytics(),c.analytics()]);await c.analytics()
 assert.equal(requests,1)
 const p=b.events().filter(x=>x[1]==='Purchase');assert.equal(p.length,1);assert.equal(p[0][3].eventID,event)
 assert.equal(p[0][2].currency,'EUR');assert.equal(p[0][2].value,15);assert.equal(b.events().filter(x=>x[1]==='ViewContent').length,0)
})
test('PPS checkout redirects even if Pixel never loads',async()=>{
 const b=browser({blocked:true}),c=b.ctx
 const button={},form={querySelector:s=>s==='button'?button:{checked:true},lastElementChild:{}}
 c.$=()=>form;c.modal=()=>{};c.T=(en)=>en
 c.request=async()=>({url:'https://checkout.stripe.com/test'})
 c.checkout()
 const result=form.onsubmit({preventDefault(){},target:form})
 await new Promise(resolve=>setImmediate(resolve))
 assert([...b.timers.values()].some(t=>t.delay===250))
 b.fire(250);await result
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

test('PPS server Purchase marker is live-only and atomic for a verified order',async()=>{
 const original={context:F.context,order:F.order,store:F.store},marks=new Map()
 const sid='cs_live_test',event='b'.repeat(64)
 try{
  F.context=()=>({valid:true,live:true,origin:'https://ecomile.pro'})
  F.order=async(_,id)=>id===sid?{code:'PPS',event_id:event,amount:1500}:null
  F.store=async()=>({set:async(k,v,o)=>{assert(o.onlyIfNew);if(marks.has(k))return {modified:false};marks.set(k,v);return {modified:true}}})
  const call=(id=sid,accept=true)=>handler('access')({httpMethod:'POST',headers:{origin:'https://ecomile.pro','content-type':'application/json'},body:JSON.stringify({id,action:'purchase',accept})})
  assert.equal((await call('invalid')).statusCode,403);assert.equal((await call(sid,false)).statusCode,403)
  const results=await Promise.all([call(),call()])
  assert.equal(results.filter(r=>JSON.parse(r.body).event===event).length,1)
  assert.equal(results.filter(r=>JSON.parse(r.body).event===null).length,1)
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
test('PROMO PPS: paid conversion reports actual value; free order has no Purchase',async()=>{
 for(const value of [1,0]){
  const b=browser({url:'https://ecomile.pro/ru/pps/?session_id=cs_live_test'}),c=b.ctx
  c.request=async()=>({event:value?'c'.repeat(64):null,value})
  vm.runInContext('verified=true',c)
  await Promise.all([c.analytics(),c.analytics()]);await c.analytics()
  const p=b.events().filter(x=>x[1]==='Purchase');assert.equal(p.length,value?1:0)
  if(value){assert.equal(p[0][2].value,value);assert.equal(c.dataLayer.find(x=>x.event==='Purchase').value,value)}
 }
 const original={context:F.context,order:F.order,store:F.store}
 try{
  F.context=()=>({valid:true,live:true,origin:'https://ecomile.pro'})
  F.order=async()=>({code:'PPS',event_id:'d'.repeat(64),amount:0})
  F.store=async()=>{throw Error('free order must not create paid marker')}
  const r=await handler('access')({httpMethod:'POST',headers:{origin:'https://ecomile.pro','content-type':'application/json'},body:JSON.stringify({id:'cs_live_free',action:'purchase',accept:true})})
  assert.deepEqual(JSON.parse(r.body),{event:null,value:0})
 }finally{Object.assign(F,original)}
})
