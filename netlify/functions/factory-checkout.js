const F=require('../lib/factory')
const tracking=require('../lib/pps-tracking')
exports.handler=async e=>{
 const c=F.context(e)
 if(!c)return F.fail()
 if(e.httpMethod==='GET'){
  const code=e.queryStringParameters?.product||'DP-001'
  return F.json(200,{live:c.live,enabled:c.enabled&&!!F.allowed(F.product(code),c),...(code==='PPS'&&c.live?{analytics:tracking.config()}:{})})
 }
 if(e.httpMethod!=='POST')return F.fail(405)
 if(!c.enabled){console.warn('[factory-checkout] disabled', {live:c.live,valid:c.valid});return F.fail(503)}
 if(e.headers.origin!==c.origin)return F.fail()
 try{
  if((e.body||'').length>12000)return F.fail(400)
  const input=JSON.parse(e.body||'{}'),{product:code,immediate,language}=input,p=F.product(code)
  if(!c.live&&!c.preview&&code!=='DP-001')return F.fail()
  if((code!=='PPS'&&immediate!==true)||!F.allowed(p,c))return F.fail(400)
  const lang=p.languages?.includes(language)?language:'en'
  const path=p.languages?'/'+lang+'/'+p.slug+'/':'/'+p.slug+'/'
  if(!(await Promise.all(Object.values(p.files).map(f=>F.asset(c,code,f)))).every(Boolean)){console.warn('[factory-checkout] asset verification failed',code);return F.fail(503)}
  const token=c.token||F.random()
  const data=new URLSearchParams({
    mode:'payment','payment_method_types[0]':'card','line_items[0][price_data][currency]':p.currency,
    'line_items[0][price_data][unit_amount]':String(p.amount),'line_items[0][price_data][product_data][name]':p.name,
    'line_items[0][quantity]':'1','metadata[factory_product]':code,'payment_intent_data[metadata][factory_product]':code,
    'metadata[delivery_hash]':F.digest(token),'metadata[lang]':lang,'metadata[immediate_delivery]':'accepted-v1',
    'metadata[accepted_at]':new Date().toISOString(),billing_address_collection:'required',
    success_url:c.origin+(p.success||path)+'?session_id={CHECKOUT_SESSION_ID}',cancel_url:c.origin+path+'?cancelled=1',
    'custom_text[submit][message]':p.name+'. '+(lang==='ru'?'Вы запросили немедленную выдачу и подтвердили утрату права на отказ с началом предоставления контента.':'You requested immediate delivery and acknowledged the loss of cancellation rights once supply starts.')+' hello@ecomile.pro'
  })
  if(code==='PPS'){
   data.delete('metadata[immediate_delivery]');data.delete('metadata[accepted_at]')
   data.set('locale',lang);data.set('allow_promotion_codes','true')
   data.set('success_url',c.origin+'/pps/delivery/?lang='+lang+'&session_id={CHECKOUT_SESSION_ID}')
   data.set('custom_text[submit][message]',lang==='ru'?'PPS v1.0 · €15 разово за RU/EN, PDF и HTML. Выдача после подтверждения оплаты. Продавец SIA Ecomile, 44103125688; Kalnciema iela 123B, Rīga, LV-1046. Законные права потребителя сохраняются. Оплата или скачивание сами по себе не означают отказ от права. [Условия продажи](https://ecomile.pro/pps/terms/?lang=ru) · hello@ecomile.pro':'PPS v1.0 · €15 once for EN/RU, PDF and HTML. Delivery after confirmation. Seller SIA Ecomile, 44103125688; Kalnciema iela 123B, Rīga, LV-1046. Statutory consumer rights apply. No waiver is implied merely by payment or download. [Terms of sale](https://ecomile.pro/pps/terms/) · hello@ecomile.pro')
   for(const [k,v] of Object.entries(tracking.metadata(c,input)))data.set('metadata['+k+']',v)
  }
  const s=await F.stripe(c,'checkout/sessions',data)
  if(!s.url||new URL(s.url).origin!=='https://checkout.stripe.com'||s.livemode!==c.live)return F.fail(502)
  return F.json(200,{url:s.url},{'Set-Cookie':F.cookie(token)})
 }catch(err){console.error('[factory-checkout] failure',err?.name,err?.message==='Stripe unavailable'?'Stripe unavailable':'internal error');return F.fail(503)}
}
