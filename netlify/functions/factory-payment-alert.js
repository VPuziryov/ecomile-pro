const crypto=require('node:crypto');
const {notify}=require('../lib/factory-notify');
exports.handler=async e=>{
 const reply=(statusCode,body)=>({statusCode,body,headers:{'Cache-Control':'no-store'}});
 if(e.httpMethod!=='POST')return reply(405,'POST required');
 const secret=process.env.FACTORY_STRIPE_LIVE_WEBHOOK_SECRET;
 if(!secret||process.env.FACTORY_TELEGRAM_ENABLED!=='true')return reply(503,'Disabled');
 const raw=Buffer.from(e.body||'',e.isBase64Encoded?'base64':'utf8');
 const sig=e.headers['stripe-signature']||'';
 const parts=sig.split(',');const t=parts.find(x=>x.startsWith('t='))?.slice(2);
 if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return reply(400,'Invalid signature');
 const expected=crypto.createHmac('sha256',secret).update(t+'.').update(raw).digest();
 if(!parts.filter(x=>x.startsWith('v1=')).some(x=>{const h=x.slice(3);return /^[a-f0-9]{64}$/.test(h)&&crypto.timingSafeEqual(Buffer.from(h,'hex'),expected)}))return reply(400,'Invalid signature');
 try{
 const event=JSON.parse(raw.toString('utf8')),s=event.data?.object;
 if(event.livemode!==true||event.type!=='checkout.session.completed'||s?.livemode!==true||s.mode!=='payment'||s.status!=='complete'||s.payment_status!=='paid'||!/^cs_live_[a-zA-Z0-9]+$/.test(s.id||'')||!/^DP-\d{3}$/.test(s.metadata?.factory_product||'')||!Number.isSafeInteger(s.amount_total)||s.amount_total<=0||! /^[a-z]{3}$/.test(s.currency||''))return reply(200,'Ignored');
 await notify('PAYMENT SUCCESS',s.metadata.factory_product,s.id,s.amount_total,s.currency);
 return reply(200,'Processed');
 }catch{return reply(400,'Invalid event')}
};
