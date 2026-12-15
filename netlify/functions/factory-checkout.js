const crypto=require('node:crypto');
const products={'DP-001':{name:'Before You Boost',amount:1990,currency:'gbp',slug:'before-you-boost'}};
exports.handler=async e=>{
 const headers={'Cache-Control':'no-store','Content-Type':'application/json'};
 const fail=(statusCode,error)=>({statusCode,headers,body:JSON.stringify({error})});
 if(e.httpMethod!=='POST')return fail(405,'POST required');
 const host=(e.headers.host||'').toLowerCase();
 const live=host==='ecomile.pro';
 const key=live?process.env.FACTORY_STRIPE_LIVE_KEY:process.env.FACTORY_STRIPE_TEST_KEY;
 const enabled=live?process.env.FACTORY_LIVE_ENABLED==='true':process.env.FACTORY_TEST_ENABLED==='true';
 if(!enabled||!(live?/^(sk|rk)_live_/:/^sk_test_/).test(key||''))return fail(503,'Service disabled');
 const origin=live?'https://ecomile.pro':process.env.FACTORY_TEST_ORIGIN;
 if(!origin)return fail(503,'Origin missing');
 if(e.headers.origin!==origin)return fail(403,'Invalid origin');
 try{
 const {product}=JSON.parse(e.body||'{}');const p=Object.hasOwn(products,product)&&products[product];if(!p)return fail(400,'Unknown product');
 const token=crypto.randomBytes(32).toString('hex');
 const hash=crypto.createHash('sha256').update(token).digest('hex');
 const data=new URLSearchParams({mode:'payment','payment_method_types[0]':'card','line_items[0][price_data][currency]':p.currency,'line_items[0][price_data][unit_amount]':String(p.amount),'line_items[0][price_data][product_data][name]':p.name,'line_items[0][quantity]':'1','metadata[factory_product]':product,'metadata[delivery_hash]':hash,success_url:origin+(live?'/before-you-boost/download/':'/factory-test/')+'?session_id={CHECKOUT_SESSION_ID}',cancel_url:origin+'/'+p.slug+'/'});
 if(live){data.set('billing_address_collection','required');data.set('customer_creation','always');data.set('consent_collection[terms_of_service]','required');data.set('custom_text[terms_of_service_acceptance][message]','I agree to the terms and request immediate delivery of the PDF. I acknowledge that my cancellation right ends when delivery begins, where applicable.');}
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/x-www-form-urlencoded'},body:data});const s=await r.json();if(!r.ok||!s.url||s.livemode!==live)return fail(502,'Checkout unavailable');
 return {statusCode:200,headers:{...headers,'Set-Cookie':'factory_delivery='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400'},body:JSON.stringify({url:s.url})};
 }catch{return fail(500,'Checkout unavailable')}
};