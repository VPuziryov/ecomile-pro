const F=require('../lib/factory')
exports.handler=async e=>{
 const c=F.context(e)
 if(!c)return F.fail()
 if(e.httpMethod==='GET')return F.json(200,{live:c.live,enabled:c.enabled&&!!F.allowed(F.product(e.queryStringParameters?.product||'DP-001'),c)})
 if(e.httpMethod!=='POST')return F.fail(405)
 if(!c.enabled)return F.fail(503)
 if(e.headers.origin!==c.origin)return F.fail()
 try{
  const {product:code,immediate,language}=JSON.parse(e.body||'{}'),p=F.product(code)
  if(!c.live&&!c.preview&&code!=='DP-001')return F.fail()
  const vn=code==='DP-002'
  if((!vn&&immediate!==true)||!F.allowed(p,c))return F.fail(400)
  if(vn&&!p.languages.includes(language))return F.fail(400)
  const lang=p.languages?.includes(language)?language:'en'
  const path=vn?'/'+p.slug+'/':p.languages?'/'+lang+'/'+p.slug+'/':'/'+p.slug+'/'
  if(vn){ if(!await F.asset(c,code,p.files[lang]))return F.fail(503) }
  else if(!(await Promise.all(Object.values(p.files).map(f=>F.asset(c,code,f)))).every(Boolean))return F.fail(503)
  const token=c.token||F.random()
  const data=new URLSearchParams({
    mode:'payment','payment_method_types[0]':'card','line_items[0][price_data][currency]':p.currency,
    'line_items[0][price_data][unit_amount]':String(p.amount),'line_items[0][price_data][product_data][name]':p.name,
    'line_items[0][quantity]':'1','metadata[factory_product]':code,'payment_intent_data[metadata][factory_product]':code,
    'metadata[delivery_hash]':F.digest(token),'metadata[lang]':lang,
    billing_address_collection:'required',
    success_url:c.origin+(p.success||path)+'?session_id={CHECKOUT_SESSION_ID}',cancel_url:c.origin+path+'?cancelled=1',
    ...(!vn ? {
      'metadata[immediate_delivery]':'accepted-v1','metadata[accepted_at]':new Date().toISOString(),
      'custom_text[submit][message]':p.name+'. '+(lang==='ru'?'Вы запросили немедленную выдачу и подтвердили утрату права на отказ с началом предоставления контента.':'You requested immediate delivery and acknowledged the loss of cancellation rights once supply starts.')+' hello@ecomile.pro'
    } : {})
  })
  if(vn){
   data.set('locale',lang)
   data.set('line_items[0][price_data][product_data][name]',lang==='ru'?'Первые 72 часа во Вьетнаме — PDF (RU)':p.name+' (EN)')
   data.set('cancel_url',c.origin+path+'?cancelled=1&lang='+lang)
   data.set('success_url',c.origin+p.success+'?lang='+lang+'&session_id={CHECKOUT_SESSION_ID}')
  }
  const s=await F.stripe(c,'checkout/sessions',data)
  if(!s.url||new URL(s.url).origin!=='https://checkout.stripe.com'||s.livemode!==c.live)return F.fail(502)
  return F.json(200,{url:s.url},{'Set-Cookie':F.cookie(token)})
 }catch{return F.fail(503)}
}
