const F=require('./factory')
const {isIP}=require('node:net')
const PIXEL='1403441134581587'
const GA='G-KXMPX6F89B' // Existing ECOMILE – Web, stream 16620352458, property 571548364
const tags=['utm_source','utm_medium','utm_campaign','utm_id','utm_term','utm_content']
const gaClient=v=>typeof v==='string'&&/^\d{1,20}\.\d{1,20}$/.test(v)?v:''
const gaSession=v=>typeof v==='string'&&/^\d{1,20}$/.test(v)?v:''
const tagValue=v=>typeof v==='string'&&/^[\p{L}\p{N} ._~+%-]{1,160}$/u.test(v)?v:''
const fbCookie=v=>typeof v==='string'&&/^fb\.\d\.\d{10,13}\.[A-Za-z0-9_.-]{1,400}$/.test(v)?v:''
const fbclid=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,400}$/.test(v)?v:''
function config(){
 const ga=GA
 return {ga,meta:!!process.env.FACTORY_META_CAPI_ACCESS_TOKEN,gaServer:!!(ga&&process.env.FACTORY_GA4_MP_API_SECRET)}
}
// Preserve the existing PPS opt-out preference and GPC. No analytics metadata in sandbox.
function metadata(c,body){
 const t=body.tracking||{},allowed=c.live&&t.allowed===true&&t.gpc!==true&&c.e.headers['sec-gpc']!=='1'
 const m={pps_tracking:'v1',pps_meta:allowed?'1':'0',pps_ga:allowed&&gaClient(t.ga_client_id)?'1':'0'}
 if(!allowed)return m
 // Email matching is used only when the customer affirmatively enabled tracking.
 if(t.explicit===true)m.pps_match_email='1'
 for(const k of tags){const v=tagValue(t[k]);if(v)m[k]=v}
 for(const k of ['fbp','fbc']){const v=fbCookie(t[k]);if(v)m[k]=v}
 if(fbclid(t.fbclid))m.fbclid=t.fbclid
 if(c.e.headers['user-agent'])m.ua=String(c.e.headers['user-agent']).slice(0,400)
 const ip=c.e.headers['x-nf-client-connection-ip'];if(isIP(ip||''))m.ip=ip
 if(m.pps_ga==='1'){
  m.ga_client_id=gaClient(t.ga_client_id)
  if(gaSession(t.ga_session_id))m.ga_session_id=gaSession(t.ga_session_id)
 }
 return m
}
// Per-destination atomic lease; reuse the identical provider event/transaction ID on retry.
async function once(db,key,send,now=Date.now){
 const t=now(),prev=await db.getWithMetadata(key,{type:'json',consistency:'strong'})
 if(prev?.data?.state==='sent')return true
 if(prev?.data?.first&&t-prev.data.first>47*3600000)return false
 if(prev?.data?.state==='sending'&&t-prev.data.at<120000)return false
 const claim={state:'sending',at:t,first:prev?.data?.first||t}
 const r=await db.setJSON(key,claim,prev?{onlyIfMatch:prev.etag}:{onlyIfNew:true})
 if(!r.modified)return false
 try{
  if(!await send())return false
  return (await db.setJSON(key,{state:'sent',at:now(),first:claim.first},{onlyIfMatch:r.etag})).modified
 }catch{return false}
}
async function emit(c,o,created,send=fetch){
 const m=o.metadata||{}
 if(!c.live||o.code!=='PPS'||o.amount<=0||m.pps_tracking!=='v1')return true
 const wantedMeta=m.pps_meta==='1',wantedGa=m.pps_ga==='1'&&!!gaClient(m.ga_client_id)
 if(!wantedMeta&&!wantedGa)return true
 const cfg=config(),value=o.amount/100,currency='EUR',page=c.origin+'/'+o.lang+'/pps/'
 const db=await F.store(c,'factory-access')
 const jobs=[]
 if(wantedMeta){
  if(!cfg.meta)jobs.push(Promise.resolve(false))
  else{
   const user_data={}
   if(m.pps_match_email==='1'&&o.email)user_data.em=[F.digest(o.email)]
   if(m.ua)user_data.client_user_agent=m.ua
   if(isIP(m.ip||''))user_data.client_ip_address=m.ip
   if(fbCookie(m.fbp))user_data.fbp=m.fbp
   if(fbCookie(m.fbc))user_data.fbc=m.fbc
   else if(fbclid(m.fbclid))user_data.fbc='fb.1.'+created*1000+'.'+m.fbclid
   // Nothing identifying to send if the browser blocked cookies and matching was not allowed.
   if(!user_data.em&&!user_data.fbp&&!user_data.fbc&&!(user_data.client_ip_address&&user_data.client_user_agent)){console.info('[pps] Meta Purchase skipped: no permitted match identifier')}
   else{
    const evt={event_name:'Purchase',event_id:o.event_id,event_time:created,action_source:'website',event_source_url:page,user_data,custom_data:{content_ids:['PPS'],content_type:'product',value,currency}}
    jobs.push(once(db,'pps-conversion/meta/'+o.event_id,async()=>{
     const r=await send('https://graph.facebook.com/v24.0/'+PIXEL+'/events',{method:'POST',headers:{Authorization:'Bearer '+process.env.FACTORY_META_CAPI_ACCESS_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({data:[evt]}),signal:AbortSignal.timeout(6000)})
     return r.ok&&(await r.json()).events_received===1
    }))
   }
  }
 }
 if(wantedGa){
  if(!cfg.gaServer)jobs.push(Promise.resolve(false))
  else{
   const params={transaction_id:o.event_id,currency,value,items:[{item_id:'PPS',item_name:'Permanent Presence System v1.0',item_variant:o.lang,price:value,quantity:1}],page_location:page,engagement_time_msec:1}
   if(gaSession(m.ga_session_id))params.session_id=Number(m.ga_session_id)
   for(const k of tags)if(tagValue(m[k]))params[k]=m[k]
   const payload={client_id:m.ga_client_id,consent:{ad_user_data:'DENIED',ad_personalization:'DENIED'},timestamp_micros:created*1000000,events:[{name:'purchase',params}]}
   jobs.push(once(db,'pps-conversion/ga/'+o.event_id,async()=>{
    const r=await send('https://region1.google-analytics.com/mp/collect?measurement_id='+cfg.ga+'&api_secret='+encodeURIComponent(process.env.FACTORY_GA4_MP_API_SECRET),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(6000)})
    return r.ok
   }))
  }
 }
 return (await Promise.all(jobs)).every(Boolean)
}
module.exports={config,metadata,emit,once}
