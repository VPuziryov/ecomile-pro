const F=require('../lib/factory')
const owner=require('../lib/vietnam-owner')
const files=F.product('DP-002').files
const chunk=2500000
const hashes={"ru": ["230d811ebd51b64c3890028242331f2dbb616547e298f63b64952f841b8ac906", "252efb92f3124282a7b34c5c3578c231597ec4d2362ed87a321378c53f349c2c", "449bb996c5aa6c6d5a751845e21c4825bd38e525e249eb9a60257689070a37ce", "6e4511c1056ed07dfac32bb79412076de1aeb278daf5fa85c6f7f32c179bbdf3", "6b52d0fc67d4e81f8587ab9832f5758023021d4ed37f311f7534120c4394a619", "679c8b0bd9a4bf463e66e5b75ebd34a04582cb43b24d5c8e6bc38abe04687365"], "en": ["982f59c39df68a769d9436aad3f989bb9708a59bcd62ebd15fe47c52526faecf", "48f7bece494e7642ce6411dca8c55afa262efd411aea462dcd13b4314e229e50", "1cd2afd47b6e1eb061d7679fc2f5c680d01e27346d6c9ff1a986a68542375780", "2a1af8c100994a2f47ce30f34d62b9b751ccb665e971334f9a886d4255c06d5f", "07f586df037610613669b5909f776553e7f905b39c1d3e765ca9ab7b12a4b365"]}
exports.handler=async e=>{
 const c=F.context(e)
 if(!owner(c))return F.fail()
 if(e.httpMethod==='GET')return {statusCode:200,headers:{...F.headers,'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'DENY'},body:page}
 if(e.httpMethod!=='POST'||e.headers.origin!==c.origin)return F.fail()
 const {lang,part}=e.queryStringParameters||{}
 if(!Object.hasOwn(files,lang))return F.fail(400)
 const f=files[lang],keys=hashes[lang].map((_,i)=>'dp002-import/'+f.sha+'/'+i)
 try{
  const tmp=await F.store(c)
  if(part!=='finish'){
   const i=Number(part)
   if(!Number.isInteger(i)||i<0||i>=keys.length||!e.isBase64Encoded)return F.fail(400)
   const buf=Buffer.from(e.body,'base64')
   if(F.digest(buf)!==hashes[lang][i])return F.fail(422)
   await tmp.set(keys[i],buf)
   return F.json(200,{part:i})
  }
  const get=async(db,key)=>Buffer.from(await db.get(key,{type:'arrayBuffer',consistency:'strong'}))
  const buf=Buffer.concat(await Promise.all(keys.map(k=>get(tmp,k))))
  if(buf.length!==f.size||F.digest(buf)!==f.sha)return F.fail(422)
  const db=await F.store({...c,scope:'live'})
  await db.set(f.file,buf,{onlyIfNew:true})
  const copy=await get(db,f.file)
  if(copy.length!==f.size||F.digest(copy)!==f.sha)return F.fail(409)
  await Promise.allSettled(keys.map(k=>tmp.delete(k)))
  return F.json(200,{file:f.file,size:copy.length,sha:F.digest(copy)})
 }catch{return F.fail(503)}
}
const page=`<!doctype html><meta charset="utf-8"><title>DP-002 · Netlify Blobs</title>
<style>body{max-width:760px;margin:6vh auto;padding:20px;font:18px/1.6 system-ui;color:#103548}pre{white-space:pre-wrap;overflow-wrap:anywhere}input{font-size:18px}</style>
<h1>DP-002 · Загрузка оригиналов</h1>
<p>Выберите оба утверждённых PDF одновременно. Загрузка начнётся автоматически после проверки SHA-256.</p>
<input type=file multiple accept=".pdf"><pre></pre>
<script>
const input=document.querySelector('input'),statusBox=document.querySelector('pre'),files=${JSON.stringify(files)}
input.onchange=async()=>{
 input.disabled=true
 try{
  const batch={}
  for(const file of input.files){
   const hex=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')
   const lang=Object.keys(files).find(k=>files[k].sha===hex)
   if(!lang)throw Error('Файл не совпадает с FINAL: '+file.name)
   batch[lang]=file
  }
  if(Object.keys(batch).length!==2)throw Error('Нужны два PDF: RU и EN.')
  statusBox.textContent=''
  for(const [lang,file] of Object.entries(batch)){
   const send=async(i,body)=>{
    const r=await fetch(location.pathname+'?lang='+lang+'&part='+i,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body})
    if(!r.ok)throw Error(lang+' HTTP '+r.status)
    return r.json()
   }
   statusBox.textContent+=lang+' … '
   for(let j=0;j<file.size;j+=${chunk})await send(j/${chunk},file.slice(j,j+${chunk}))
   const copy=await send('finish',new Uint8Array([0]))
   if(copy.sha!==files[lang].sha)throw Error('SHA-256')
   statusBox.textContent+='OK '+copy.size+' '+copy.sha+String.fromCharCode(10)
  }
  statusBox.textContent+='Готово · 2/2'
 }catch(e){statusBox.textContent+=e.message;input.disabled=false}
}
</script>`
