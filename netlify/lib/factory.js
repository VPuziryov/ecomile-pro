const crypto=require('node:crypto')
const products=require('./factory-products.json')
const product=code=>typeof code==='string' && Object.hasOwn(products,code) ? products[code]:null
const digest=x=>crypto.createHash('sha256').update(x).digest('hex')
const random=()=>crypto.randomBytes(32).toString('hex')
const cookie=t=>'factory_delivery='+t+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400'
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}
const json=(statusCode,data,extra={})=>({statusCode,headers:{...headers,'Content-Type':'application/json',...extra},body:JSON.stringify(data)})
const fail=(n=403)=>json(n,{error:'Unavailable'})
const allowed=(p,c)=>p&&(!c.live||!p.release||process.env[p.release]==='true')
function context(e){
 const env=process.env, host=(e.headers.host||'').toLowerCase(), origin='https://'+host
 const live=host==='ecomile.pro'&&(!env.CONTEXT||env.CONTEXT==='production')
 const preview=(host==='deploy-preview-8--ecomile-pro.netlify.app'||origin===env.FACTORY_PPS_PREVIEW_ORIGIN&&/^deploy-preview-\d+--ecomile-pro\.netlify\.app$/.test(host))&&(!env.CONTEXT||env.CONTEXT==='deploy-preview')
 const legacy=host==='dp-001-landing--ecomile-pro.netlify.app'&&env.FACTORY_TEST_ORIGIN===origin
 if(!live&&!preview&&!legacy)return null
 const key=live?env.FACTORY_STRIPE_LIVE_KEY:env.FACTORY_STRIPE_TEST_KEY
 const valid=(live?/^(sk|rk)_live_/:/^(sk|rk)_test_/).test(key||'')
 const enabled=valid&&(live?env.FACTORY_LIVE_ENABLED:env.FACTORY_TEST_ENABLED)==='true'
 const token=(e.headers.cookie||'').match(/(?:^|;\s*)factory_delivery=([a-f0-9]{64})(?:;|$)/)?.[1]
 return {e,live,preview,origin,key,valid,enabled,token,scope:live?'live':'test'}
}
async function store(c,kind='digital-products'){
 const {connectLambda,getStore}=await import('@netlify/blobs')
 connectLambda(c.e)
 return getStore({name:'ecomile-'+kind+'-'+c.scope,consistency:'strong'})
}
async function stripe(c,path,body){
 const r=await fetch('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+c.key,...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{})},body,signal:AbortSignal.timeout(9000)})
 if(!r.ok)throw Error('Stripe unavailable')
 return r.json()
}
// PROMO v1.0: Stripe is the sole source of subtotal, discount and final charged amount.
function matches(s,live){
 const code=s?.metadata?.factory_product,p=product(code)
 if(!p||s.livemode!==live||s.mode!=='payment'||s.status!=='complete'||s.currency!==p.currency)return false
 if(code!=='PPS')return s.payment_status==='paid'&&s.amount_total===p.amount
 const amount=s.amount_total
 if(!Number.isSafeInteger(amount)||amount<0||amount>p.amount)return false
 // Preserve existing full-price orders. Discounted orders must reconcile exactly.
 if(amount<p.amount&&(s.amount_subtotal!==p.amount||s.total_details?.amount_discount!==p.amount-amount||s.total_details?.amount_tax!==0||s.total_details?.amount_shipping!==0))return false
 return amount===0?['paid','no_payment_required'].includes(s.payment_status)&&!s.payment_intent:s.payment_status==='paid'
}
async function order(c,id,requireToken=true){
 if(!c||!c.valid||(!c.live&&!c.enabled)||!(c.live?/^cs_live_[a-zA-Z0-9]+$/:/^cs_test_[a-zA-Z0-9]+$/).test(id)||requireToken&&!c.token)return null
 const s=await stripe(c,'checkout/sessions/'+id)
 if(s.id!==id||!matches(s,c.live)||s.amount_total>0&&typeof s.payment_intent!=='string')return null
 const code=s.metadata.factory_product,p=product(code)
 if(!allowed(p,c))return null
 const email=(s.customer_details?.email||s.customer_email||'').trim().toLowerCase()
 if(requireToken&&s.metadata.delivery_hash!==digest(c.token)){
  if(code==='PPS')return null
  const db=await module.exports.store(c,'factory-access')
  const grant=JSON.parse(await db.get('grant/'+digest(c.token))||'null')
  if(!grant||grant.id!==id||grant.exp<=Date.now())return null
 }
 // A fully discounted Checkout session has no PaymentIntent. Never skip this check for nonzero orders.
 const amount=s.amount_total
 if(amount>0){
  const pi=await stripe(c,'payment_intents/'+encodeURIComponent(s.payment_intent)+'?expand%5B%5D=latest_charge')
  if(pi.id!==s.payment_intent||pi.amount_received!==amount||pi.currency!==p.currency||pi.livemode!==c.live||pi.status!=='succeeded'||pi.latest_charge?.amount_refunded!==0||pi.latest_charge?.disputed!==false||code==='PPS'&&s.metadata.pps_tracking==='v1'&&pi.metadata?.factory_product!=='PPS')return null
 }
 return {p,id,code,email,amount,lang:s.metadata.lang==='ru'?'ru':'en',event_id:digest('factory-purchase:'+id),metadata:s.metadata}
}
async function file(db,f,live){
 const raw=await db.get(f.file,{type:'arrayBuffer'})
 if(!raw)return null
 const buf=Buffer.from(raw)
 if((live||f.sha)&&buf.length!==f.size||f.sha&&digest(buf)!==f.sha)return null
 if(f.name.endsWith('.pdf')&&buf.toString('ascii',0,5)!=='%PDF-')return null
 return buf
}
module.exports={product,digest,random,cookie,headers,json,fail,context,store,stripe,matches,allowed,order,file}

module.exports.asset=async(c,code,f)=>{
 if(!c.live&&code==='PPS')return require('./preview')(f)
 return file(await module.exports.store(c),f,c.live)
}
