const F=require('../lib/factory')
const mail=require('../lib/factory-mail')
const consent={
 en:'I agree to receive marketing emails from DiveAds, including advertising tips and service offers.',
 ru:'Я согласен получать маркетинговые письма DiveAds, включая советы по рекламе и предложения услуг.'
}
exports.handler=async e=>{
 const c=F.context(e)
 if(!c||!c.valid||!c.live&&!c.enabled||e.headers.origin!==c.origin||e.httpMethod!=='POST'||!/^application\/json/i.test(e.headers['content-type']||''))return F.fail()
 try{
  const {action,id,role,accept,language}=JSON.parse(e.body)
  const lang=language==='ru'?'ru':'en',db=await F.store(c,'factory-access')
  const now=Date.now(),date=new Date(now).toISOString()
  const o=await F.order(c,id)
  if(!o||o.code!=='PPS'||!o.email)return F.fail()
  const key=F.digest(o.email),order=F.digest(id)
  if(action==='access'){
   await db.set('buyer/PPS/'+key,id)
   const link=mail.link(c,o,o.accessToken)
   const delivery=await mail.send(c,o).catch(()=> 'pending')
   return F.json(200,{link,delivery})
  }
  if(action==='purchase'){
   if(accept!==true||!c.live)return F.fail()
   const mark=await db.set('purchase/'+order,date,{onlyIfNew:true})
   return F.json(200,{event:mark.modified?o.event_id:null})
  }
  if(!['subscribe','withdraw'].includes(action))return F.fail(400)
  const yes=action==='subscribe'
  if(yes&&(accept!==true||!Number.isInteger(role)||role<0||role>5))return F.fail(400)
  const record=JSON.stringify({order,product:o.code,source:'pps-access',date,language:lang,email:o.email,consent:yes,version:'pps-2026-12-18',text:yes?consent[lang]:null,role:yes?[null,'centre-school','liveaboard','instructor','organiser','other'][role]:null})
  await db.set('history/'+key+'/'+now+'-'+F.random(),record)
  await db.set('marketing/'+key,record)
  return F.json(200,{saved:true})
 }catch{return F.fail(503)}
}
