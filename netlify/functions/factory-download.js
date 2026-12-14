const crypto=require('node:crypto');
const products={'DP-001':{amount:1990,currency:'gbp',file:'DP-001.pdf',name:'Before_You_Boost_EasyAds.pdf'}};
exports.handler=async e=>{
 const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
 const fail=(statusCode,body)=>({statusCode,headers,body});
 if(e.httpMethod!=='GET')return fail(405,'GET required');
 const key=process.env.FACTORY_STRIPE_TEST_KEY;
 if(!key?.startsWith('sk_test_')||process.env.FACTORY_TEST_ENABLED!=='true')return fail(503,'Test delivery disabled');
 const id=e.queryStringParameters?.session_id||'';
 const token=(e.headers.cookie||'').match(/(?:^|;\s*)factory_delivery=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!/^cs_test_[a-zA-Z0-9]+$/.test(id)||!token)return fail(403,'Invalid delivery request');
 try{
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+key}});if(!r.ok)return fail(403,'Payment not verified');
 const s=await r.json();const code=s.metadata?.factory_product;const p=Object.hasOwn(products,code)&&products[code];
 if(!p||s.livemode!==false||s.mode!=='payment'||s.status!=='complete'||s.payment_status!=='paid'||s.amount_total!==p.amount||s.currency!==p.currency||!s.payment_intent||s.metadata.delivery_hash!==crypto.createHash('sha256').update(token).digest('hex'))return fail(403,'Payment not verified');
 const pr=await fetch('https://api.stripe.com/v1/payment_intents/'+encodeURIComponent(s.payment_intent)+'?expand%5B%5D=latest_charge',{headers:{Authorization:'Bearer '+key}});if(!pr.ok)return fail(403,'Payment not verified');const pi=await pr.json();if(pi.status!=='succeeded'||!pi.latest_charge||pi.latest_charge.amount_refunded!==0||pi.latest_charge.disputed!==false)return fail(403,'Payment unavailable');
 const {getStore,connectLambda}=await import('@netlify/blobs');connectLambda(e);const store=getStore({name:'ecomile-digital-products-test',consistency:'strong'});const raw=await store.get(p.file,{type:'arrayBuffer'});const file=raw?Buffer.from(raw).toString('base64'):null;if(!file||!Buffer.from(file,'base64').subarray(0,5).equals(Buffer.from('%PDF-')))return fail(503,'File not configured');
 return {statusCode:200,headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+p.name+'"'},isBase64Encoded:true,body:file};
 }catch{return fail(500,'Delivery unavailable')}
};