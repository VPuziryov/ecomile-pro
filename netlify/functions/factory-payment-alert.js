const crypto=require('node:crypto');
const F=require('../lib/factory');
const {notify}=require('../lib/factory-notify');
const {emit}=require('../lib/pps-tracking');
exports.handler=async e=>{
 const reply=(statusCode,body)=>({statusCode,body,headers:{'Cache-Control':'no-store'}});
 if(e.httpMethod!=='POST')return reply(405,'POST required');
 const secret=process.env.FACTORY_STRIPE_LIVE_WEBHOOK_SECRET;
 if((process.env.CONTEXT&&process.env.CONTEXT!=='production')||e.headers.host!=='ecomile.pro'||!secret)return reply(503,'Disabled');
 const raw=Buffer.from(e.body||'',e.isBase64Encoded?'base64':'utf8');
 if(raw.length>1024*1024)return reply(400,'Invalid event');
 const sig=e.headers['stripe-signature']||'';
 const parts=sig.split(',');const t=parts.find(x=>x.startsWith('t='))?.slice(2);
 if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return reply(400,'Invalid signature');
 const expected=crypto.createHmac('sha256',secret).update(t+'.').update(raw).digest();
 if(!parts.filter(x=>x.startsWith('v1=')).some(x=>{const h=x.slice(3);return /^[a-f0-9]{64}$/.test(h)&&crypto.timingSafeEqual(Buffer.from(h,'hex'),expected)}))return reply(400,'Invalid signature');
 let event;
 try{event=JSON.parse(raw.toString('utf8'))}catch{return reply(400,'Invalid event')}
 const s=event?.data?.object;
 if(event?.livemode!==true||event.type!=='checkout.session.completed'||
    s?.livemode!==true||s.mode!=='payment'||s.status!=='complete'||
    !/^cs_live_[a-zA-Z0-9]+$/.test(s.id||'')||!F.matches(s,true))return reply(200,'Ignored');
 // Keep the DP-001 production notification path unchanged.
 if(s.metadata.factory_product!=='PPS'){
  if(process.env.FACTORY_TELEGRAM_ENABLED!=='true')return reply(503,'Disabled');
  const result=await notify(e,'paid',s.id,s.metadata.factory_product,s.amount_total);
  return ['sent','duplicate'].includes(result)?reply(200,'Processed'):reply(503,'Notification pending');
 }
 if(s.amount_total===0)return reply(200,'Free order');
 const c=F.context(e);
 if(!c?.live||!c.valid)return reply(503,'Payment verification unavailable');
 if(!Number.isSafeInteger(event.created)||event.created<=0||event.created>Math.floor(Date.now()/1000)+300)return reply(400,'Invalid timestamp');
 try{
  // Retrieve the Stripe order and PaymentIntent independently of the event payload.
  const o=await F.order(c,s.id,false);
  if(!o||o.code!=='PPS'||o.amount!==s.amount_total)return reply(409,'Order not verified');
  const [telegram,analytics]=await Promise.allSettled([
   notify(e,'paid',o.id,o.code,o.amount,o.lang),
   emit(c,o,event.created)
  ]);
  const tgOK=telegram.status==='fulfilled'&&['sent','duplicate','pending','uncertain','disabled'].includes(telegram.value);
  const aOK=analytics.status==='fulfilled'&&analytics.value===true;
  if(!tgOK||!aOK){console.error('[pps] Paid notification/conversion pending',o.event_id.slice(0,12),tgOK,aOK);return reply(503,'Processing pending')}
  return reply(200,'Processed');
 }catch{console.error('[pps] Payment verification unavailable');return reply(503,'Processing pending')}
};
