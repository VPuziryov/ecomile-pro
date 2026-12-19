const crypto=require('node:crypto');
const {notify}=require('../lib/factory-notify');
const F=require('../lib/factory');
const mail=require('../lib/factory-mail');
exports.handler=async e=>{
 const reply=(statusCode,body)=>({statusCode,body,headers:{'Cache-Control':'no-store'}});
 if(e.httpMethod!=='POST')return reply(405,'POST required');
 const secret=process.env.FACTORY_STRIPE_LIVE_WEBHOOK_SECRET;
 if((process.env.CONTEXT&&process.env.CONTEXT!=='production')||e.headers.host!=='ecomile.pro'||!secret)return reply(503,'Disabled');
 const raw=Buffer.from(e.body||'',e.isBase64Encoded?'base64':'utf8');
 const sig=e.headers['stripe-signature']||'';
 const parts=sig.split(',');const t=parts.find(x=>x.startsWith('t='))?.slice(2);
 if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return reply(400,'Invalid signature');
 const expected=crypto.createHmac('sha256',secret).update(t+'.').update(raw).digest();
 if(!parts.filter(x=>x.startsWith('v1=')).some(x=>{const h=x.slice(3);return /^[a-f0-9]{64}$/.test(h)&&crypto.timingSafeEqual(Buffer.from(h,'hex'),expected)}))return reply(400,'Invalid signature');
 let event;
 try {event=JSON.parse(raw.toString('utf8'))} catch {return reply(400,'Invalid event')}
 const s=event?.data?.object;
 if(event?.livemode!==true || event.type!=='checkout.session.completed' ||
    s?.livemode!==true || s.mode!=='payment' || s.status!=='complete' ||
    s.payment_status!=='paid' || !/^cs_live_[a-zA-Z0-9]+$/.test(s.id||'') ||
    !require('../lib/factory').matches(s,true)) return reply(200,'Ignored');
 const code=s.metadata.factory_product;
 if(code==='PPS'){
  try{
   const c=F.context(e),o=await F.order(c,s.id,false);
   if(!o||o.code!=='PPS'||await mail.send(c,o)!=='sent')return reply(503,'Delivery pending');
  }catch{return reply(503,'Delivery pending');}
 }
 if(process.env.FACTORY_TELEGRAM_ENABLED!=='true')return code==='PPS'?reply(200,'Processed'):reply(503,'Disabled');
 const result=await notify(e,'paid',s.id,code);
 return ['sent','duplicate'].includes(result) ? reply(200,'Processed') : reply(503,'Notification pending');
};

