const F=require('../lib/factory')
const {notify}=require('../lib/factory-notify')
exports.handler=async e=>{
 if(e.httpMethod!=='GET')return F.fail(405)
 const c=F.context(e),q=e.queryStringParameters||{}
 let o
 try{
  o=await F.order(c,q.session_id)
  if(!o||q.product&&o.code!==q.product)return F.fail()
  const {code,id,p,event_id,amount}=o
  if(q.verify==='1')return F.json(200,{paid:true,product:code,value:amount/100,currency:p.currency.toUpperCase(),live:c.live,language:o.lang,event_id})
  const asset=q.asset||p.default
  if(!asset||!Object.hasOwn(p.files,asset))return F.fail(400)
  const f=p.files[asset],buf=await F.asset(c,code,f)
  if(!buf)throw Error()
  const chunk=3000000,count=Math.ceil(buf.length/chunk),part=Number(q.part||0)
  if(!Number.isInteger(part)||part<0||part>=count||count>1&&q.part===undefined)return F.fail(416)
  const pdf=f.name.endsWith('.pdf')
  if(code!=='PPS'&&c.live&&part===count-1)await notify(e,pdf?'pdf':'html',id,code,amount)
  return {statusCode:200,headers:{...F.headers,...(code==='PPS'?{'Cache-Control':'private, no-store, no-transform'}:{}),'Content-Type':count>1||code==='PPS'&&!pdf?'application/octet-stream':pdf?'application/pdf':'text/html; charset=utf-8','Content-Disposition':'attachment; filename="'+f.name+'"','X-Parts':String(count),'X-Digest':F.digest(buf)},isBase64Encoded:true,body:buf.subarray(part*chunk,(part+1)*chunk).toString('base64')}
 }catch{if(c?.live&&o){if(o.code==='PPS')console.error('[pps] Delivery error',F.digest(o.id).slice(0,12));else await notify(e,'error',o.id,o.code,o.amount);}return F.fail(503)}
}
