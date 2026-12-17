(()=>{
 const native=window.fetch.bind(window)
 window.fetch=(url,options={})=>{
  const u=new URL(url,location.href)
  if(u.origin!==location.origin||!['/.netlify/functions/di-qa-sheet','/.netlify/functions/di-qa-store'].includes(u.pathname))throw Error('QA isolation')
  if(u.pathname.endsWith('sheet')){
   options.headers={...options.headers,Authorization:'Bearer '+(sessionStorage.getItem('diqa')||'')}
   if(options.body){
    const body=JSON.parse(options.body)
    if(body.project==='mysite')options.body=JSON.stringify({name:body.name,contact:body.email,lang:location.pathname.split('/')[1],kind:'landing'})
   }
  }
  return native(url,options)
 }
 window.open=url=>{window.qaTarget=url;return null}
})()
