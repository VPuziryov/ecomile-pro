const F=require('./factory')

// The URL fragment keeps the capability out of normal HTTP request URLs.
function link(c,o,token){
 if(!/^[a-f0-9]{64}$/.test(token||'')||F.digest(token)!==o.deliveryHash)throw Error('Missing access')
 return c.origin+'/'+o.lang+'/pps/#access='+o.id+'.'+token
}

async function send(c,o){
 if(o.code!=='PPS'||!o.email)return 'unavailable'
 // Only a specifically allowlisted sandbox recipient may receive a test email.
 const test=!c.live
 const key=test?process.env.FACTORY_MAIL_TEST_KEY:process.env.FACTORY_MAIL_KEY
 if(test&&(!key||o.email!==process.env.FACTORY_MAIL_TEST_TO?.trim().toLowerCase()))return 'test'
 if(!key)return 'unconfigured'
 const db=await F.store(c,'factory-access')
 const token=o.accessToken||await db.get('delivery/'+o.deliveryHash)
 const url=link(c,o,token)
 const claim='mail-sent/'+F.digest(o.id)
 const state=await db.set(claim,'sending',{onlyIfNew:true})
 if(!state.modified)return await db.get(claim)==='sent'?'sent':'pending'
 const ru=o.lang==='ru'
 try{
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{
   method:'POST',headers:{'api-key':key,'Content-Type':'application/json'},
   body:JSON.stringify({sender:{email:'vitaly@puziryov.com',name:'DiveAds'},replyTo:{email:'hello@ecomile.pro',name:'DiveAds'},to:[{email:o.email}],
    subject:(test?'[TEST] ':'')+(ru?'Ваше руководство PPS':'Your PPS guide'),
    textContent:(ru?'Спасибо за покупку! Сохраните ссылку для чтения и скачивания обеих версий PPS.\n\n':'Thank you for your purchase! Save this link to read and download both editions of PPS.\n\n')+url+'\n\n'+(ru?'Вопросы: ':'Questions: ')+'hello@ecomile.pro',
    tags:['pps-transactional']}),
   signal:AbortSignal.timeout(6000)
  })
  if(!r.ok){
   if(r.status>=400&&r.status<500)await db.delete(claim)
   return 'pending'
  }
  await db.set(claim,'sent')
  return 'sent'
 }catch{return 'pending'}
}
module.exports={link,send}
