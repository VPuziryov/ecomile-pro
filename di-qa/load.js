fetch('/.netlify/functions/di-qa-store').then(r=>{if(!r.ok)throw Error();return r.json()}).then(record=>{
 const data=record?.data
 if(!data){document.querySelector('main').textContent='This site is being prepared.';return}
 const enabled=data.enabled||['en'],lang=new URLSearchParams(location.search).get('lang')
 window.code=enabled.includes(lang)?lang:enabled[0]
 document.documentElement.lang=code==='vn'?'vi':code
 window.profile=data.profiles?.[code]||data
 window.languages=enabled
 const script=document.createElement('script');script.src='site-'+code+'.js';document.body.append(script)
}).catch(()=>{document.querySelector('main').textContent='Unable to load this site. Please refresh.'})
