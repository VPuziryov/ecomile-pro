import {getStore} from '@netlify/blobs'
import {createHash,timingSafeEqual} from 'node:crypto'
import {valid} from '../../di-qa/schema.mjs'
const digest=x=>createHash('sha256').update(x).digest()
export async function handle(req,store,password){
 const url=new URL(req.url),id=url.searchParams.get('image')
 const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}})
 if(req.method==='GET'&&id){
  if(!/^[a-f0-9]{64}$/.test(id))return reply(null,404)
  const data=await store.get('photos/'+id,{type:'arrayBuffer'})
  return data?new Response(data,{headers:{'Content-Type':new Uint8Array(data)[0]===255?'image/jpeg':'image/webp','Cache-Control':'public,max-age=86400','X-Content-Type-Options':'nosniff'}}):reply(null,404)
 }
 if(req.method==='GET'){
  const record=await store.getWithMetadata('profile',{type:'json'})
  if(record?.data?.profiles)return reply({data:{profiles:Object.fromEntries(record.data.enabled.map(k=>[k,record.data.profiles[k]])),enabled:record.data.enabled}})
  return reply(record)
 }
 if(req.method!=='POST'||req.headers.get('origin')!==url.origin)return reply(null,403)
 if(!password||password.length<16||!timingSafeEqual(digest(req.headers.get('authorization')||''),digest('Bearer '+password)))return reply(null,401)
 if(url.searchParams.has('login'))return reply(await store.getWithMetadata('profile',{type:'json'}))
 const bytes=Buffer.from(await req.arrayBuffer())
 if(url.searchParams.has('upload')){
  if(bytes.length>1500000||(!(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)&&(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,15)!=='WEBPVP8')))return reply(null,400)
  const hash=digest(bytes).toString('hex')
  await store.set('photos/'+hash,new Uint8Array(bytes))
  return reply(hash)
 }
 if(bytes.length>750000)return reply(null,413)
 let body
 try{body=JSON.parse(bytes)}catch{return reply(null,400)}
 const d=body?.data
 if(d?.profiles){
 const known=k=>['en','ru','vn'].includes(k)
 if(!Array.isArray(d.enabled)||!d.enabled.length||d.enabled.length>3||!d.enabled.every(k=>known(k)&&valid(d.profiles[k]))||!Object.keys(d.profiles).every(known))return reply(null,400)
 }else if(!valid(d))return reply(null,400)
 const result=await store.setJSON('profile',body.data,body.etag?{onlyIfMatch:body.etag}:{onlyIfNew:true})
 return result.modified?reply(result.etag):reply(null,409)
}
const inPreview=req=>new URL(req.url).hostname.endsWith('--ecomile-pro.netlify.app') && process.env.CONTEXT!=='production'
const allowed=req=>createHash('sha256').update(req.headers.get('authorization')||'').digest('hex')==='516b1e61d387eb7525a2b85d7cfee811139d03a4b6daa9d3ecde2a8e18619732';
export default req=>{
 if(!inPreview(req))return new Response(null,{status:404})
 const testKey=req.headers.get('authorization')?.slice(7)||''
 if(req.method!=='GET'&&!allowed(req))return Response.json(null,{status:401})
 return handle(req,getStore({name:'di-qa-'+createHash('sha256').update(new URL(req.url).hostname).digest('hex').slice(0,20),consistency:'strong'}),testKey)
}
export const config={rateLimit:{windowSize:60,windowLimit:90,aggregateBy:['ip']}}
