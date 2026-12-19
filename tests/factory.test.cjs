const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
const F=require('../netlify/lib/factory'),products=require('../netlify/lib/factory-products.json')
const handler=name=>require('../netlify/functions/factory-'+name).handler
const host='deploy-preview-8--ecomile-pro.netlify.app',origin='https://'+host

Object.assign(process.env,{CONTEXT:'deploy-preview',FACTORY_TEST_ENABLED:'true',FACTORY_STRIPE_TEST_KEY:'sk_test_'+F.random(),FACTORY_TELEGRAM_ENABLED:'false'})
const stores={},db=kind=>{
 const m=stores[kind]??=new Map()
 return {get:async k=>m.get(k),delete:async k=>m.delete(k),set:async(k,v,o)=>{if(o?.onlyIfNew&&m.has(k))return {modified:false};m.set(k,v);return {modified:true}}}
}
F.store=async(c,kind='assets')=>db(kind)
const sessions={},files={},root=process.env.LOCAL_PPS_INPUT
for(const p of Object.values(products))for(const f of Object.values(p.files)){
 const real=f.sha&&root
 const b=real?fs.readFileSync(root+'/'+f.file):Buffer.concat([Buffer.from(f.name.endsWith('pdf')?'%PDF-':'<!doctype html>'),Buffer.alloc(f.sha?6500000:105217,55)])
 if(f.sha&&!real){f.sha=F.digest(b);f.size=b.length}
 files[f.file]=b;db('assets').set(f.file,b)
}
let refund=0,disputed=false
const mailed=[]
global.fetch=async (url,opt)=>{
 if(url==='https://api.brevo.com/v3/smtp/email'){
  assert.equal(opt.headers['api-key'],'sandbox-mail-key')
  mailed.push(JSON.parse(opt.body))
  return {ok:true,json:async()=>({messageId:'mock'})}
 }
 assert(url.startsWith('https://api.stripe.com/v1/'))
 assert(opt.headers.Authorization.startsWith('Bearer sk_test_'))
 let data
 if(opt.body){
  const d=Object.fromEntries(opt.body),id='cs_test_'+F.random()
  const code=d['metadata[factory_product]']
  assert.equal(d['payment_intent_data[metadata][factory_product]'],code)
  assert(d.success_url.startsWith(origin+(code==='PPS'?'/ru/pps/':'/before-you-boost/download/')))
  data=sessions[id]={id,livemode:false,mode:d.mode,status:'open',payment_status:'unpaid',payment_intent:'pi_'+id,amount_total:+d['line_items[0][price_data][unit_amount]'],currency:d['line_items[0][price_data][currency]'],customer_details:{email:'demo@example.invalid'},metadata:{factory_product:code,delivery_hash:d['metadata[delivery_hash]'],lang:d['metadata[lang]']},url:'https://checkout.stripe.com/'+id}
 }else if(url.includes('/payment_intents/')){
  const id=url.split('/').pop().split('?')[0],s=sessions[id.slice(3)]
  data={id,status:'succeeded',amount_received:s.amount_total,currency:s.currency,livemode:false,latest_charge:{amount_refunded:refund,disputed}}
 }else data=sessions[url.split('/').pop()]
 return {ok:!!data,json:async()=>data}
}
function api(fn,body,cookie='',query=null,linkToken=''){
 return handler(fn)({httpMethod:query?'GET':'POST',queryStringParameters:query,headers:{host,origin,cookie,'x-pps-access':linkToken,'content-type':'application/json'},body:JSON.stringify(body)})
}
for(const product of ['PPS','DP-001'])test(product+' • isolated checkout, delivery and negative cases',async()=>{
 const input={product,language:'ru',immediate:true}
 for(const change of [{immediate:false},{product:'invalid'}])assert((await api('checkout',{...input,...change})).statusCode>=400)
 const c=await api('checkout',input)
 assert.equal(c.statusCode,200)
 const cookie=c.headers['Set-Cookie'],id=JSON.parse(c.body).url.split('/').pop(),s=sessions[id]
 assert.equal(s.amount_total,product==='PPS'?1500:1990)
 assert.equal(s.currency,product==='PPS'?'eur':'gbp')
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
 const email=s.customer_details.email
 Object.assign(process.env,{FACTORY_MAIL_TEST_KEY:'sandbox-mail-key',FACTORY_MAIL_TEST_TO:email})
 const first=JSON.parse((await post('access')).body)
 assert.equal(first.delivery,'sent')
 assert.equal(mailed.length,1)
 assert.equal(mailed[0].to[0].email,email)
 assert(mailed[0].textContent.includes(first.link))
 const token=new URL(first.link).hash.split('.').pop()
 assert.equal((await api('download',{},'',{session_id:id,verify:'1'},token)).statusCode,200)
 assert.equal((await api('download',{},'',{session_id:id,verify:'1'},F.random())).statusCode,403)
 for(const asset of Object.keys(products.PPS.files))assert.equal((await api('download',{},'',{session_id:id,asset,part:'0'},token)).statusCode,200)
 refund=1;assert.equal((await api('download',{},'',{session_id:id,verify:'1'},token)).statusCode,403);refund=0
 const again=JSON.parse((await api('access',{id,action:'access'},'',null,token)).body)
 assert.equal(again.link,first.link);assert.equal(mailed.length,1)
 assert.equal((await post('restore',{token,email},'')).statusCode,403)
 assert.equal((await post('subscribe',{role:1})).statusCode,400)
 assert.equal((await post('subscribe',{role:1,accept:true})).statusCode,200)
 assert.equal((await post('withdraw')).statusCode,200)
 assert.equal(JSON.parse(await db('factory-access').get('marketing/'+F.digest(email))).consent,false)
 assert.equal((await post('purchase',{accept:true})).statusCode,403)
})
test('untrusted hosts and payment hooks',async()=>{
 assert.equal(F.context({headers:{host:'ecomile.pro'}}),null)
 assert.equal(F.context({headers:{host:'example.invalid'}}),null)
 assert.equal((await api('payment-alert',{})).statusCode,503)
})
test('webhook signature, product matching and replay-safe Telegram delivery (no network)',async()=>{
 const notify=require('../netlify/lib/factory-notify')
 const orig=notify.notify,sent=[],secret=F.random(),originalOrder=F.order
 const mail=require('../netlify/lib/factory-mail'),originalSend=mail.send,webhookMail=[]
 const env={...process.env}
 try{
  Object.assign(process.env,{CONTEXT:'production',FACTORY_TELEGRAM_ENABLED:'true',FACTORY_STRIPE_LIVE_WEBHOOK_SECRET:secret,TELEGRAM_BOT_TOKEN:'test',TELEGRAM_CHAT_ID:'test'})
  notify.notify=async(_,kind,id,code)=>notify.sendOnce(db('alerts'),id+'/'+kind,code,async(_,options)=>{
   sent.push(JSON.parse(options.body).text);return {ok:true,json:async()=>({ok:true,result:{message_id:1}})}
  })
  F.order=async(_,id)=>({id,code:'PPS'})
  mail.send=async(_,o)=>{webhookMail.push(o.id);return 'sent'}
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
  assert.deepEqual(sent,['DP-001','PPS']);assert.equal(webhookMail.length,2)
 }finally{notify.notify=orig;F.order=originalOrder;mail.send=originalSend;process.env=env}
})
test('browser events respect GPC, consent, revocation and 7000ms threshold',async()=>{
 const vm=require('node:vm')
 const events=[],timers=new Map(),storage=new Map()
 const ctx={window:{fbq:(...args)=>events.push(args)},location:new URL('https://ecomile.pro/en/pps/'),history:{},URLSearchParams,crypto,
 navigator:{globalPrivacyControl:true},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},$:()=>null,
 clearTimeout:k=>timers.delete(k),setTimeout:(fn,delay)=>{timers.set(delay,fn);return delay}}
 vm.runInNewContext(fs.readFileSync(__dirname+'/../pps/access.js','utf8'),ctx)
 await ctx.analytics();assert.equal(events.length,0)
 ctx.choice(true);assert(!timers.size)
 ctx.navigator.globalPrivacyControl=false;ctx.choice(true)
 assert(timers.has(7000));assert(!events.some(a=>a[1]==='ViewContent'))
 ctx.choice(false);assert(!timers.size)
 ctx.choice(true);timers.get(7000)();await ctx.analytics()
 assert.equal(events.filter(a=>a[1]==='ViewContent').length,1)
 ctx.track('InitiateCheckout');assert.equal(events.at(-1)[1],'InitiateCheckout')
 let first=true
 ctx.request=async()=>({event:first?(first=false,'uid'):null})
 vm.runInNewContext('verified=true',ctx)
 await ctx.analytics();await ctx.analytics()
 assert.equal(events.filter(a=>a[1]==='Purchase').length,1)
})
