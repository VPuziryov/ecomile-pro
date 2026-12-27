const F=require('../lib/factory')
const {notify}=require('../lib/factory-notify')
exports.handler=async e=>{
 if(e.httpMethod!=='GET')return F.fail(405)
 const c=F.context(e),q=e.queryStringParameters||{}
 let o
 try{
  o=await F.order(c,q.session_id)
  if(!o||q.product&&o.code!==q.product)return F.fail()
  const {code,id,p,event_id}=o
  if(o.source==='asia-explorer-hub'&&!await require('../lib/hub-dp002').hasReceipt(c,o))return F.fail(409)
  if(q.verify==='1')return F.json(200,{paid:true,product:code,...(code==='DP-002'?{lang:o.lang,source:o.source}:{}),value:p.amount/100,currency:p.currency.toUpperCase(),live:c.live,event_id})
  if(code==='DP-002'&&q.asset&&q.asset!==o.lang)return F.fail()
  const asset=code==='DP-002'?o.lang:q.asset||p.default
  if(!asset||!Object.hasOwn(p.files,asset))return F.fail(400)
  const f=p.files[asset],buf=await F.asset(c,code,f)
  if(!buf)throw Error()
  const chunk=3000000,count=Math.ceil(buf.length/chunk),part=Number(q.part||0)
  if(!Number.isInteger(part)||part<0||part>=count||count>1&&q.part===undefined)return F.fail(416)
  const pdf=f.name.endsWith('.pdf')
  if(c.live&&part===count-1)await notify(e,pdf?'pdf':'html',id,code)
  return {statusCode:200,headers:{...F.headers,...(code==='PPS'||code==='DP-002'?{'Cache-Control':'private, no-store, no-transform'}:{}),'Content-Type':count>1||code==='PPS'&&!pdf?'application/octet-stream':pdf?'application/pdf':'text/html; charset=utf-8','Content-Disposition':'attachment; filename="'+f.name+'"','X-Parts':String(count),'X-Digest':F.digest(buf)},isBase64Encoded:true,body:buf.subarray(part*chunk,(part+1)*chunk).toString('base64')}
 }catch{if(c?.live&&o)await notify(e,'error',o.id,o.code);return F.fail(503)}
}

