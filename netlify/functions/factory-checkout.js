const crypto=require('node:crypto');
const products={'DP-001':{name:'Before You Boost',amount:1990,currency:'gbp',slug:'before-you-boost'}};
exports.handler=async e=>{
 const headers={'Cache-Control':'no-store','Content-Type':'application/json'};
 const fail=(statusCode,error)=>({statusCode,headers,body:JSON.stringify({error})});
 if(e.httpMethod!=='POST')return fail(405,'POST required');
 const key=process.env.FACTORY_STRIPE_TEST_KEY;
 const origin=process.env.FACTORY_TEST_ORIGIN;
 if(!key?.startsWith('sk_test_')||!origin||process.env.FACTORY_TEST_ENABLED!=='true')return fail(503,'Test checkout disabled');
 if(e.headers.origin!==origin)return fail(403,'Invalid origin');
 try{
 const {product}=JSON.parse(e.body||'{}');const p=Object.hasOwn(products,product)&&products[product];if(!p)return fail(400,'Unknown product');
 const token=crypto.randomBytes(32).toString('hex');
 const hash=crypto.createHash('sha256').update(token).digest('hex');
 const data=new URLSearchParams({mode:'payment','payment_method_types[0]':'card','line_items[0][price_data][currency]':p.currency,'line_items[0][price_data][unit_amount]':String(p.amount),'line_items[0][price_data][product_data][name]':p.name,'line_items[0][quantity]':'1','metadata[factory_product]':product,'metadata[delivery_hash]':hash,success_url:origin+'/factory-test/?session_id={CHECKOUT_SESSION_ID}',cancel_url:origin+'/'+p.slug+'/'});
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/x-www-form-urlencoded'},body:data});const s=await r.json();if(!r.ok||!s.url||s.livemode!==false)return fail(502,'Checkout unavailable');
 return {statusCode:200,headers:{...headers,'Set-Cookie':'factory_delivery='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400'},body:JSON.stringify({url:s.url})};
 }catch{return fail(500,'Checkout unavailable')}
};