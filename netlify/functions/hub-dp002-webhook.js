const F=require('../lib/factory'),H=require('../lib/hub-dp002')
exports.handler=async e=>{
 const c=H.context(e)
 if(!c||!H.enabled(c)||e.httpMethod!=='POST')return F.fail(503)
 try{
  const raw=e.isBase64Encoded?Buffer.from(e.body||'','base64'):Buffer.from(e.body||'','utf8')
  if(raw.length>1024*1024||!H.verifySignature(raw,e.headers['stripe-signature'],H.secret(c)))return F.fail(400)
  const evt=JSON.parse(raw.toString('utf8')),s=evt.data?.object
  if(evt.livemode!==c.live)return F.fail(400)
  if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(evt.type)||s?.metadata?.source!==H.SOURCE)return F.json(200,{ignored:true})
  if(s.payment_status!=='paid')return F.json(200,{pending:true})
  const o=await F.order(c,s.id,false)
  if(!H.sourceOrder(o))return F.fail(409)
  const created=Number(evt.created)
  if(!Number.isSafeInteger(created)||created<=0||created>Math.floor(Date.now()/1000)+300)return F.fail(400)
  await H.record(c,o,created)
  if(!await H.emitPurchases(c,o,created))return F.fail(503)
  return F.json(200,{verified:true})
 }catch{return F.fail(503)}
}
