const crypto = require('node:crypto');
const labels = {
  paid: 'Оплата подтверждена',
  pdf: 'PDF подготовлен к отправке браузеру',
  html: 'HTML подготовлен к отправке браузеру',
  error: 'Ошибка выдачи файла после оплаты'
};

async function sendOnce(store, key, text, send = fetch) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return 'unconfigured';
  // A single atomic claim across concurrent Netlify instances. Never replay
  // an ambiguous send: Telegram has no sendMessage idempotency key.
  const claim = await store.set(key, 'sending', {onlyIfNew:true});
  if (!claim.modified) {
    const state = await store.get(key);
    return state === 'sent' ? 'duplicate' : 'pending';
  }
  try {
    const response = await send('https://api.telegram.org/bot'+token+'/sendMessage', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({chat_id:chat,text}), signal:AbortSignal.timeout(3500)
    });
    const data = await response.json();
    if (data.ok === false && data.error_code >= 400 && data.error_code < 500) {
      // Telegram explicitly rejected the request. Stripe may safely retry.
      await store.delete(key);
      return 'rejected';
    }
    if (!response.ok || !data.ok || !data.result?.message_id) throw Error();
    await store.set(key,'sent');
    return 'sent';
  } catch {
    console.error('[factory] Check Telegram before retrying',key);
    return 'uncertain';
  }
}

async function notify(e, kind, id, code='DP-001', amount, language) {
  if (process.env.FACTORY_TELEGRAM_ENABLED !== 'true' || e.headers.host !== 'ecomile.pro') return 'disabled';
  if(code==='PPS'&&(kind!=='paid'||!Number.isSafeInteger(amount)||amount<=0))return 'ignored';
  if (!Object.hasOwn(labels,kind)) return 'invalid';
  const order = crypto.createHash('sha256').update(id).digest('hex');
  try {
    const {connectLambda,getStore} = await import('@netlify/blobs');
    connectLambda(e);
    const store = getStore({name:'ecomile-factory-alerts',consistency:'strong'});
    const p=require('./factory').product(code);
    if(!p||!Number.isSafeInteger(amount)||amount<0||amount>p.amount)return 'invalid';
    const text = code==='PPS'?['ECOMILE · PPS · '+p.name,labels.paid,'Язык: '+(language==='ru'?'RU':'EN'),(amount/100).toFixed(2)+' '+p.currency.toUpperCase(),'Заказ: '+id].join('\n'):['ECOMILE · '+code+' · '+p.name,amount===0&&kind==='paid'?'Заказ подтверждён (скидка 100%)':labels[kind],(amount/100).toFixed(2)+' '+p.currency.toUpperCase()+' · '+order.slice(0,12)].join('\n');
    return await sendOnce(store,order+'/'+kind,text);
  } catch {
    console.error('[factory] Alert storage unavailable',kind,order.slice(0,12));
    return 'unavailable';
  }
}
module.exports = {notify,sendOnce};

