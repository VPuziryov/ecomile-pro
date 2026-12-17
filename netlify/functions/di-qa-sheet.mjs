import {createHash} from 'node:crypto'
import {google} from 'googleapis'
const reply=status=>Response.json({success:status===200},{status,headers:{'Cache-Control':'no-store'}})
export async function receive(req,env,send=append){
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin)return reply(403)
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply(415)
 try{
 const raw=await req.text()
 if(raw.length>5000)return reply(413)
 const {name,contact,message,lang,honey}=JSON.parse(raw)
 if(honey||![name,contact,message].every(x=>typeof x==='string'&&x.trim())||name.length>120||contact.length>200||message.length>3500||!['en','ru','vn'].includes(lang))return reply(400)
 if(!env.SHEET_ID||!env.GOOGLE_CREDENTIALS_B64)return reply(503)
 await send(env,[new Date().toISOString(),lang,name,contact,message])
 return reply(200)
 }catch{return reply(502)}
}
async function append(env,row){
 const credentials=JSON.parse(Buffer.from(env.GOOGLE_CREDENTIALS_B64,'base64').toString('utf8'))
 const auth=new google.auth.GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/spreadsheets']})
 const client=await auth.getClient()
 const url='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(env.SHEET_ID)+'/values/Leads!A:E:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS'
 const result=await client.request({url,method:'POST',data:{values:[row]},timeout:12000,retry:false})
 if(result.data?.updates?.updatedRows!==1)throw Error('Append failed')
}
const inPreview=req=>new URL(req.url).hostname.endsWith('--ecomile-pro.netlify.app') && process.env.CONTEXT!=='production'
const allowed=req=>createHash('sha256').update(req.headers.get('authorization')||'').digest('hex')==='516b1e61d387eb7525a2b85d7cfee811139d03a4b6daa9d3ecde2a8e18619732';
export default async req=>{
 if(!inPreview(req))return reply(404)
 const marker=req.method==='POST' && req.headers.get('origin')===new URL(req.url).origin && req.headers.get('content-type')==='application/json' && /^\{"kind":"preview-marker","lang":"(en|ru|vn)"\}$/.exec(await req.clone().text())
 if(!marker&&!allowed(req))return reply(401)
 const credentials=process.env.GOOGLE_SERVICE_ACCOUNT
 if(!credentials)return reply(503)
 const account=JSON.parse(credentials).client_email
 const which=['netlify-sheets','ecomile-website-leads'].findIndex(v=>account===v+'@ecomile-services.iam.gserviceaccount.com')
 if(req.method==='GET')return Response.json({account:which})
 if(which<0)return reply(403)
 const data=marker?{name:'TEST John Doe',contact:'qa@example.com',lang:marker[1],kind:'landing'}:await req.clone().json()
 if(data.name!=='TEST John Doe'||data.contact!=='qa@example.com'||!['en','ru','vn'].includes(data.lang))return reply(400)
 const bounded=new Request(req.url,{method:'POST',headers:{origin:req.headers.get('origin'),'content-type':'application/json'},body:JSON.stringify({...data,message:(marker?'DI manual preview · ':'DI isolated QA · ')+data.lang+' · '+(data.kind==='landing'?'landing':'instructor')})})
 return receive(bounded,{SHEET_ID:'1Wew4Us1o3c1ii71hLJ5FP8o12xbHHA6g-SWzlG7dSCg',GOOGLE_CREDENTIALS_B64:Buffer.from(credentials).toString('base64')})
}
export const config={rateLimit:{windowSize:60,windowLimit:12,aggregateBy:['ip']}}
