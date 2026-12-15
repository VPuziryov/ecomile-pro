const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const alerts=require('../netlify/lib/factory-notify');
Object.assign(process.env,{FACTORY_TELEGRAM_ENABLED:'true',TELEGRAM_CHAT_ID:'test',TELEGRAM_BOT_TOKEN:'test',FACTORY_STRIPE_LIVE_WEBHOOK_SECRET:'fixture'});
const store=()=>{
 const data=new Map();
 return {async set(k,v,options){if(options?.onlyIfNew&&data.has(k))return {modified:false};data.set(k,v);return {modified:true}},
 async get(k){return data.get(k)},async delete(k){data.delete(k)}};
};
const success=async()=>({ok:true,json:async()=>({ok:true,result:{message_id:123}})});
test('concurrent retries and separate types',async()=>{
 const db=store();let calls=0;
 const attempt=k=>alerts.sendOnce(db,k,'test',async()=>{calls++;return success()});
 await Promise.all(Array.from({length:20},()=>attempt('a/paid')));
 assert.equal(await attempt('a/paid'),'duplicate');
 await attempt('a/pdf');await attempt('a/error');await attempt('b/paid');
 assert.equal(calls,4);
});
test('explicit rejection permits retry',async()=>{
 const db=store();
 assert.equal(await alerts.sendOnce(db,'a','t',async()=>({ok:false,json:async()=>({ok:false,error_code:429})})),'rejected');
 assert.equal(await alerts.sendOnce(db,'a','t',success),'sent');
});
test('timeout cannot cause duplicate',async()=>{
 const db=store();
 assert.equal(await alerts.sendOnce(db,'a','t',async()=>{throw Error()}),'uncertain');
 assert.equal(await alerts.sendOnce(db,'a','t',success),'pending');
});
test('Stripe raw signature, live filtering, retry semantics',async()=>{
 let sends=0;
 alerts.notify=async()=>++sends===1?'unavailable':'sent';
 const {handler}=require('../netlify/functions/factory-payment-alert');
 const call=async(extra={},age=0,key='fixture')=>{
 const body=JSON.stringify({type:'checkout.session.completed',livemode:true,data:{object:{mode:'payment',id:'cs_live_fake',status:'complete',payment_status:'paid',livemode:true,metadata:{factory_product:'DP-001'},amount_total:1990,currency:'gbp',...extra}}});
 const t=Math.floor(Date.now()/1000)-age;
 const h=crypto.createHmac('sha256',key).update(t+'.'+body).digest('hex');
 return (await handler({httpMethod:'POST',headers:{host:'ecomile.pro','stripe-signature':'t='+t+',v1='+h},isBase64Encoded:true,body:Buffer.from(body).toString('base64')})).statusCode;
 };
 assert.equal(await call({},400),400);assert.equal(await call({},0,'bad'),400);
 for(const extra of [{payment_status:'unpaid'},{livemode:false},{amount_total:1},{currency:'eur'},{metadata:{factory_product:'DP-002'}}])assert.equal(await call(extra),200);
 assert.equal(sends,0);assert.equal(await call(),503);assert.equal(await call(),200);
});
