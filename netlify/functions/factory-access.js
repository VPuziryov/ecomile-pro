const F=require('../lib/factory')

// Only the existing consent-gated purchase event needs an idempotency record.
// Stripe is the source of order and buyer data; no subscription or recovery flow.
exports.handler=async e=>{
 const c=F.context(e)
 if(!c||!c.valid||!c.live&&!c.enabled||e.headers.origin!==c.origin||e.httpMethod!=='POST'||!/^application\/json/i.test(e.headers['content-type']||''))return F.fail()
 try{
  const {action,id,accept}=JSON.parse(e.body)
  if(action!=='purchase')return F.fail(400)
  const o=await F.order(c,id)
  if(!o||o.code!=='PPS'||accept!==true||!c.live)return F.fail()
  if(o.amount===0)return F.json(200,{event:null,value:0})
  if(!Number.isSafeInteger(o.amount)||o.amount<=0)return F.fail()
  const db=await F.store(c,'factory-access')
  const mark=await db.set('purchase/'+F.digest(id),new Date().toISOString(),{onlyIfNew:true})
  return F.json(200,{event:mark.modified?o.event_id:null,value:o.amount/100})
 }catch{return F.fail(503)}
}
