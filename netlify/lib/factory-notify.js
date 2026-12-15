const crypto=require('node:crypto');
async function notify(event, product, session, amount, currency){
  if(process.env.FACTORY_TELEGRAM_ENABLED!=='true')return;
  const token=process.env.TELEGRAM_BOT_TOKEN, chat=process.env.TELEGRAM_CHAT_ID;
  if(!token||!chat){console.warn('[factory] Telegram configuration missing');return;}
  const order=crypto.createHash('sha256').update(session).digest('hex').slice(0,12);
  const text='ECOMILE DIGITAL ASSET FACTORY\n'+event+'\n'+product+' | '+(amount/100).toFixed(2)+' '+currency.toUpperCase()+'\nOrder: '+order;
  try{
    const r=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,text}),signal:AbortSignal.timeout(1500)});
    if(!r.ok)console.warn('[factory] Telegram HTTP',r.status);
  }catch{console.warn('[factory] Telegram unavailable');}
}
module.exports={notify};
