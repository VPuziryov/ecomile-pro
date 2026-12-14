const crypto=require('node:crypto');
exports.handler=async e=>{
 const out=(statusCode,body)=>({statusCode,headers:{'Cache-Control':'no-store','Content-Type':'text/plain'},body});
 if(e.httpMethod!=='POST')return out(405,'POST required');
 const secret=process.env.FACTORY_UPLOAD_SECRET;
 if(process.env.FACTORY_TEST_ENABLED!=='true'||!secret||secret.length<32)return out(503,'Upload disabled');
 if(e.headers.origin!==process.env.FACTORY_TEST_ORIGIN)return out(403,'Invalid origin');
 const digest=x=>crypto.createHash('sha256').update(x).digest();
 if(!crypto.timingSafeEqual(digest(e.headers.authorization||''),digest('Bearer '+secret)))return out(403,'Forbidden');
 try{
 const b=Buffer.from(e.body||'',e.isBase64Encoded?'base64':'utf8');
 if(b.length>4000000||b.length<100||b.subarray(0,5).toString()!=='%PDF-')return out(400,'Invalid PDF');
 const {getStore,connectLambda}=await import('@netlify/blobs');connectLambda(e);
 const store=getStore({name:'ecomile-digital-products-test',consistency:'strong'});
 await store.set('DP-001.pdf',b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 return out(200,'Stored DP-001.pdf ('+b.length+' bytes)');
 }catch(err){console.error('Factory storage failure', {name:err?.name,code:err?.code,status:err?.status||err?.statusCode});return out(500,'Storage failed: '+(err?.name||'UnknownError'))}
};