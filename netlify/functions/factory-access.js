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
  // Legacy browser clients must never emit a second Purchase. New orders use the signed webhook.
  return F.json(200,{event:null,value:o.amount/100})
 }catch{return F.fail(503)}
}
