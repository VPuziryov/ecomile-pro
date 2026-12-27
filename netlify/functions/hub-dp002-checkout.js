const F=require('../lib/factory'),H=require('../lib/hub-dp002')
exports.handler=async e=>{
 const c=H.context(e)
 if(!c)return F.fail()
 if(e.httpMethod==='GET')return F.json(200,{enabled:H.enabled(c),live:c.live,test:!c.live})
 if(e.httpMethod!=='POST'||e.headers.origin!==H.hubOrigin(c)||!/^application\/x-www-form-urlencoded(?:;|$)/i.test(e.headers['content-type']||''))return F.fail()
 const unavailable=lang=>({statusCode:303,headers:{...F.headers,Location:H.hubOrigin(c)+(lang==='ru'?'/ru':'')+H.PATH+'?checkout=unavailable'},body:''})
 if(!H.enabled(c))return unavailable(new URLSearchParams(e.body||'').get('language'))
 try{
  if(e.isBase64Encoded||typeof e.body!=='string'||e.body.length>12000)return F.fail(400)
  const form=new URLSearchParams(e.body),a=H.checkoutData(c,form,e)
  if(!a)return F.fail(400)
  if(!await F.asset(c,'DP-002',F.product('DP-002').files[a.lang]))return unavailable(a.lang)
  const s=await F.stripe(c,'checkout/sessions',a.data,a.key)
  if(!s.url||new URL(s.url).origin!=='https://checkout.stripe.com'||s.livemode!==c.live)return F.fail(502)
  return {statusCode:303,headers:{...F.headers,Location:s.url,'Set-Cookie':F.cookie(a.nonce)},body:''}
 }catch{return unavailable(new URLSearchParams(e.body||'').get('language'))}
}
