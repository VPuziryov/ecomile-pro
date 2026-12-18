const F=require('../lib/factory')
const ttl=900000
const consent={
 en:'I agree to receive marketing emails from DiveAds, including advertising tips and service offers.',
 ru:'Я согласен получать маркетинговые письма DiveAds, включая советы по рекламе и предложения услуг.'
}
exports.handler=async e=>{
 const c=F.context(e)
 if(!c||!c.valid||!c.live&&!c.enabled||e.headers.origin!==c.origin||e.httpMethod!=='POST'||!/^application\/json/i.test(e.headers['content-type']||''))return F.fail()
 try{
  const {action,id,email,token,role,accept,language}=JSON.parse(e.body)
  const lang=language==='ru'?'ru':'en',db=await F.store(c,'factory-access')
  const now=Date.now(),date=new Date(now).toISOString()
  if(action==='request'){
   if(!c.live||!process.env.FACTORY_MAIL_KEY)return F.fail(503)
   const addr=String(email).trim().toLowerCase()
   if(!/^\S+@\S+\.\S+$/.test(addr)||addr.length>254)return F.fail(400)
   const key=F.digest(addr),ok=F.json(202,{accepted:true})
   const limit=await db.set('requests/'+key+'/'+Math.floor(now/300000),'1',{onlyIfNew:true})
   if(!limit.modified)return ok
   const ref=await db.get('buyer/PPS/'+key)
   if(!ref)return ok
   const secret=F.random()
   await db.set('mail/'+F.digest(secret),JSON.stringify({id:ref,exp:now+ttl}))
   const link=c.origin+'/'+lang+'/pps/#restore='+secret
   const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.FACTORY_MAIL_KEY,'Content-Type':'application/json'},body:JSON.stringify({sender:{email:'hello@ecomile.pro',name:'DiveAds'},to:[{email:addr}],subject:lang==='ru'?'Доступ к PPS':'PPS access',textContent:(lang==='ru'?'Одноразовая ссылка действует 15 минут. ':'This one-time link expires in 15 minutes. ')+link})})
   if(!r.ok)console.error('PPS transactional delivery failed')
   return ok
  }
  if(action==='restore'){
   if(!/^[a-f0-9]{64}$/.test(token))return F.fail()
   const key=F.digest(token)
   const mail=JSON.parse(await db.get('mail/'+key)||'null')
   const ref=mail?.id||await db.get('recovery/'+key)
   if(!ref||mail&&mail.exp<=now)return F.fail()
   const order=await F.order(c,ref,false)
   if(!order||order.code!=='PPS'||!mail&&(!order.email||order.email!==String(email).trim().toLowerCase()))return F.fail()
   if(mail&&!(await db.set('used/'+key,date,{onlyIfNew:true})).modified)return F.fail()
   const grant=F.random()
   await db.set('grant/'+F.digest(grant),JSON.stringify({id:ref,exp:now+86400000}))
   return F.json(200,{id:ref},{'Set-Cookie':F.cookie(grant)})
  }
  const o=await F.order(c,id)
  if(!o||o.code!=='PPS'||!o.email)return F.fail()
  const key=F.digest(o.email),order=F.digest(id)
  if(action==='access'){
   await db.set('buyer/PPS/'+key,id)
   const recovery=F.digest('pps-code-v1:'+id+':'+c.key)
   await db.set('recovery/'+F.digest(recovery),id)
   return F.json(200,{recovery,email:o.email})
  }
  if(action==='purchase'){
   if(accept!==true||!c.live)return F.fail()
   const mark=await db.set('purchase/'+order,date,{onlyIfNew:true})
   return F.json(200,{event:mark.modified?o.event_id:null})
  }
  if(!['subscribe','withdraw'].includes(action))return F.fail(400)
  const yes=action==='subscribe'
  if(yes&&(accept!==true||String(email).trim().toLowerCase()!==o.email||!Number.isInteger(role)||role<0||role>5))return F.fail(400)
  const record=JSON.stringify({order,product:o.code,source:'pps-access',date,language:lang,email:o.email,consent:yes,version:'pps-2026-12-18',text:yes?consent[lang]:null,role:yes?[null,'centre-school','liveaboard','instructor','organiser','other'][role]:null})
  await db.set('history/'+key+'/'+now+'-'+F.random(),record)
  await db.set('marketing/'+key,record)
  return F.json(200,{saved:true})
 }catch{return F.fail(503)}
}
