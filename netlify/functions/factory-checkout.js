const crypto=require('node:crypto');
const products={'DP-001':{name:'Before You Boost — digital PDF',amount:1990,currency:'gbp',slug:'before-you-boost'}};
exports.handler=async e=>{
 const headers={'Cache-Control':'no-store','Content-Type':'application/json'};
 const fail=(statusCode,error)=>({statusCode,headers,body:JSON.stringify({error})});

 const host=(e.headers.host||'').toLowerCase();
 const live=host==='ecomile.pro';
 if(!live&&(host!=='dp-001-landing--ecomile-pro.netlify.app'||process.env.FACTORY_TEST_ORIGIN!=='https://'+host))return fail(403,'Unknown site');
 const key=live?process.env.FACTORY_STRIPE_LIVE_KEY:process.env.FACTORY_STRIPE_TEST_KEY;
 const enabled=live?process.env.FACTORY_LIVE_ENABLED==='true':process.env.FACTORY_TEST_ENABLED==='true';
 if(live&&!enabled&&e.httpMethod==='GET'&&e.queryStringParameters?.readiness==='dp001'){
   const reply=checks=>({statusCode:200,headers,body:JSON.stringify(checks)});
   if(!/^(sk|rk)_live_/.test(key||''))return reply({ready:false});
   const read=async resource=>{
     try {
       const r=await fetch('https://api.stripe.com/v1/'+resource,{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(6000)});
       const status=r.status;
       await r.body?.cancel();
       return status;
     }catch{return 0}
   };
   const [sessions,intents]=await Promise.all([read('checkout/sessions?limit=1'),read('payment_intents?limit=1&expand%5B%5D=data.latest_charge')]);
   let pdf=false;
   try{
     const {getStore,connectLambda}=await import('@netlify/blobs');
     connectLambda(e);
     const raw=await getStore({name:'ecomile-digital-products-live'}).get('DP-001.pdf',{type:'arrayBuffer'});
     pdf=raw?.byteLength===105222&&Buffer.from(raw).subarray(0,5).toString()==='%PDF-';
   }catch{}
   return reply({sessions,intents,pdf});
 }
 if(e.httpMethod==='GET')return {statusCode:200,headers,body:JSON.stringify({live,enabled:enabled&&!!key})};
 if(e.httpMethod!=='POST')return fail(405,'POST required');
 if(!enabled||!(live?/^(sk|rk)_live_/:/^sk_test_/).test(key||''))return fail(503,'Service disabled');
 const origin=live?'https://ecomile.pro':process.env.FACTORY_TEST_ORIGIN;
 if(!origin)return fail(503,'Origin missing');
 if(e.headers.origin!==origin)return fail(403,'Invalid origin');
 try{
 const {product,immediate}=JSON.parse(e.body||'{}');const p=Object.hasOwn(products,product)&&products[product];if(immediate!==true)return fail(400,'Confirm immediate delivery');if(!p)return fail(400,'Unknown product');
 const token=(e.headers.cookie||'').match(/(?:^|;\s*)factory_delivery=([a-f0-9]{64})(?:;|$)/)?.[1]||crypto.randomBytes(32).toString('hex');
 const hash=crypto.createHash('sha256').update(token).digest('hex');
 const data=new URLSearchParams({mode:'payment','payment_method_types[0]':'card','line_items[0][price_data][currency]':p.currency,'line_items[0][price_data][unit_amount]':String(p.amount),'line_items[0][price_data][product_data][name]':p.name,'line_items[0][quantity]':'1','metadata[factory_product]':product,'metadata[delivery_hash]':hash,success_url:origin+'/before-you-boost/download/'+'?session_id={CHECKOUT_SESSION_ID}',cancel_url:origin+'/'+p.slug+'/?cancelled=1'});
 data.set('billing_address_collection','required');
 data.set('metadata[immediate_delivery]','accepted-v1');
 data.set('custom_text[submit][message]','Before You Boost — digital PDF only. You requested immediate delivery and acknowledged the loss of cancellation rights once supply starts. Support: hello@ecomile.pro');
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/x-www-form-urlencoded'},body:data});const s=await r.json();if(!r.ok||!s.url||s.livemode!==live)return fail(502,'Checkout unavailable');
 return {statusCode:200,headers:{...headers,'Set-Cookie':'factory_delivery='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400'},body:JSON.stringify({url:s.url})};
 }catch{return fail(500,'Checkout unavailable')}
};
