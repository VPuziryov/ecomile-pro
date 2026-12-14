const crypto = require('node:crypto');
exports.handler = async e => {
 const reply = (statusCode, body) => ({statusCode,headers:{'Cache-Control':'no-store','Content-Type':'text/plain'},body});
 if(e.httpMethod !== 'POST') return reply(405,'POST required');
 const secret=process.env.FACTORY_STRIPE_WEBHOOK_SECRET;
 const key=process.env.FACTORY_STRIPE_TEST_KEY;
 if(process.env.FACTORY_TEST_ENABLED!=='true'||!secret?.startsWith('whsec_')||!key?.startsWith('sk_test_')) return reply(503,'Disabled');
 try {
 const raw=Buffer.from(e.body||'',e.isBase64Encoded?'base64':'utf8');
 const sig=Object.entries(e.headers||{}).find(([k])=>k.toLowerCase()==='stripe-signature')?.[1]||'';
 const parts=sig.split(',').map(x=>x.trim().split('='));
 const t=parts.find(x=>x[0]==='t')?.[1];
 if(!/^\d+$/.test(t||'')||Math.abs(Date.now()/1000-Number(t))>300) return reply(400,'Invalid signature');
 const expected=crypto.createHmac('sha256',secret).update(t+'.').update(raw).digest();
 if(!parts.some(([k,v])=>k==='v1'&&/^[a-f0-9]{64}$/i.test(v||'')&&crypto.timingSafeEqual(expected,Buffer.from(v,'hex')))) return reply(400,'Invalid signature');
 const event=JSON.parse(raw.toString('utf8'));
 if(event.livemode!==false) return reply(400,'Test only');
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)) return reply(200,'Ignored');
 const id=event.data?.object?.id;
 if(!/^cs_test_[a-zA-Z0-9]+$/.test(id||'')) return reply(400,'Invalid session');
 const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+key}});
 if(!r.ok) return reply(502,'Verification unavailable');
 const s=await r.json();
 if(s.metadata?.factory_product!=='DP-001') return reply(200,'Unrelated checkout');
 if(s.livemode!==false||s.mode!=='payment'||s.amount_total!==1990||s.currency!=='gbp') return reply(400,'Invalid order');
 if(s.status!=='complete'||s.payment_status!=='paid') return reply(200,'Awaiting payment');
 if(!/^pi_[a-zA-Z0-9]+$/.test(s.payment_intent||'')) return reply(400,'Invalid payment');
 const pr=await fetch('https://api.stripe.com/v1/payment_intents/'+encodeURIComponent(s.payment_intent)+'?expand%5B%5D=latest_charge',{headers:{Authorization:'Bearer '+key}});
 if(!pr.ok) return reply(502,'Verification unavailable');
 const pi=await pr.json();
 if(pi.status!=='succeeded'||pi.latest_charge?.amount_refunded!==0||pi.latest_charge?.disputed!==false) return reply(200,'Payment unavailable');
 if(s.customer_details?.email?.toLowerCase()!=='puziryov.easyads@gmail.com') return reply(200,'Test recipient excluded');
 const origin=process.env.FACTORY_TEST_ORIGIN;
 if(origin!=='https://dp-001-landing--ecomile-pro.netlify.app')return reply(503,'Invalid test origin');
 const expires=String(Math.floor(Date.now()/1000)+7*86400);
 const token=crypto.createHmac('sha256',secret).update('factory-email-v1:'+id+':'+expires).digest('hex');
 const link=origin+'/.netlify/functions/factory-email-download?'+new URLSearchParams({session_id:id,expires,token});
 const {getStore,connectLambda}=await import('@netlify/blobs');connectLambda(e);
 const store=getStore({name:'ecomile-factory-orders-test'});
 await store.setJSON(id,{product:'DP-001',amount:1990,currency:'gbp',status:'verified',email:'puziryov.easyads@gmail.com'});
 // No outbound email until the delivery policy and durable send deduplication are verified.
 return reply(200,'Verified test order; email link prepared; sending disabled');
 }catch{return reply(500,'Verification unavailable')}
};
