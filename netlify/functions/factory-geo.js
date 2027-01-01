// Country lookup for the PPS consent banner: EU/UK visitors get the
// banner and tracking waits for consent; everyone else is tracked at once.
exports.handler=async e=>{
 let country=''
 try{
  const raw=e.headers['x-nf-geo']||e.headers['x-country']||''
  if(raw.startsWith('{')||raw.length>3)country=JSON.parse(Buffer.from(raw,'base64').toString('utf8'))?.country?.code||''
  else country=raw
 }catch{}
 return {statusCode:200,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify({country:String(country||'').toUpperCase()})}
}
