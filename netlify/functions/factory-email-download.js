const crypto=require('node:crypto');
exports.handler=async e=>{
 const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
 const fail=(statusCode,body)=>({statusCode,headers,body});
 const key=process.env.FACTORY_STRIPE_TEST_KEY, secret=process.env.FACTORY_STRIPE_WEBHOOK_SECRET;
 if(e.httpMethod!=='GET')return fail(405,'GET required');
 if(process.env.FACTORY_TEST_ENABLED!=='true'||!key?.startsWith('sk_test_')||!secret?.startsWith('whsec_'))return fail(503,'Disabled');
 const {session_id:id,expires,token}=e.queryStringParameters||{};
 if(!/^cs_test_[a-zA-Z0-9]+$/.test(id||'')||!/^\d{10}$/.test(expires||'')||Number(expires)<Date.now()/1000||! /^[a-f0-9]{64}$/.test(token||''))return fail(403,'Invalid or expired link');
 const expected=crypto.createHmac('sha256',secret).update('factory-email-v1:'+id+':'+expires).digest();
 if(!crypto.timingSafeEqual(expected,Buffer.from(token,'hex')))return fail(403,'Invalid link');
 try{
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+key}});
 if(!r.ok)return fail(503,'Verification unavailable');
 const s=await r.json();
 if(s.livemode!==false||s.mode!=='payment'||s.status!=='complete'||s.payment_status!=='paid'||s.metadata?.factory_product!=='DP-001'||s.amount_total!==1990||s.currency!=='gbp'||s.customer_details?.email?.toLowerCase()!=='puziryov.easyads@gmail.com'||!/^pi_[a-zA-Z0-9]+$/.test(s.payment_intent||''))return fail(403,'Payment not verified');
 const pr=await fetch('https://api.stripe.com/v1/payment_intents/'+encodeURIComponent(s.payment_intent)+'?expand%5B%5D=latest_charge',{headers:{Authorization:'Bearer '+key}});
 if(!pr.ok)return fail(503,'Verification unavailable');
 const pi=await pr.json();
 if(pi.status!=='succeeded'||pi.latest_charge?.amount_refunded!==0||pi.latest_charge?.disputed!==false)return fail(403,'Payment unavailable');
 const {getStore,connectLambda}=await import('@netlify/blobs');connectLambda(e);
 const raw=await getStore({name:'ecomile-digital-products-test'}).get('DP-001.pdf',{type:'arrayBuffer'});
 if(!raw||Buffer.from(raw).subarray(0,5).toString()!=='%PDF-')return fail(503,'File unavailable');
 return {statusCode:200,headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Before_You_Boost_EasyAds.pdf"'},isBase64Encoded:true,body:Buffer.from(raw).toString('base64')};
 }catch{return fail(500,'Delivery unavailable')}
};
