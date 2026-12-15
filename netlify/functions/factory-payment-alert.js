const crypto=require('node:crypto');
const {notify}=require('../lib/factory-notify');
exports.handler=async e=>{
 const reply=(statusCode,body)=>({statusCode,body,headers:{'Cache-Control':'no-store'}});
 if(e.httpMethod!=='POST')return reply(405,'POST required');
 if(e.headers.host==='ecomile.pro' && e.headers['x-dp-test'] &&
    Date.now()<1797336109000 && crypto.createHash('sha256').update(e.headers['x-dp-test']).digest('hex')==='c6c93063cc9379411e905de40960003b44a509fb15d649220532ac66ebf432af'){
   try{
     if(process.env.FACTORY_TELEGRAM_ENABLED!=='true')return reply(503,'flag off');
     const {getStore,connectLambda}=await import('@netlify/blobs');
     connectLambda(e);
     const store=getStore({name:'ecomile-factory-alerts'});
     const token=process.env.TELEGRAM_BOT_TOKEN;
     if(!token||!process.env.TELEGRAM_CHAT_ID)return reply(503,'configuration missing');
     const bot=await (await fetch('https://api.telegram.org/bot'+token+'/getMe')).json();
     if(bot.result?.username?.toLowerCase()!=='leadalertecomilebot')return reply(409,'bot mismatch');
     const result=await require('../lib/factory-notify').sendOnce(store,'qa/telegram-dp001-20261215','ТЕСТ · ECOMILE · DP-001\nПроверка уведомлений Before You Boost. Оплаты не было.');
     return reply(200,result);
   }catch(err){return reply(503,'check failed '+String(err.name).replace(/[^a-zA-Z]/g,'')+' '+(Number(err.status)||0))}
 }
 const secret=process.env.FACTORY_STRIPE_LIVE_WEBHOOK_SECRET;
 if(e.headers.host!=='ecomile.pro'||!secret||process.env.FACTORY_TELEGRAM_ENABLED!=='true')return reply(503,'Disabled');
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
    s.metadata?.factory_product!=='DP-001' || s.amount_total!==1990 ||
    s.currency!=='gbp') return reply(200,'Ignored');
 const result=await notify(e,'paid',s.id);
 return ['sent','duplicate'].includes(result) ? reply(200,'Processed') : reply(503,'Notification pending');
};
