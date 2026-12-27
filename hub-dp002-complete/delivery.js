(()=>{'use strict';
 const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),id=q.get('session_id')||history.state?.order,live=location.origin==='https://ecomile.pro';
 let lang=(q.get('lang')||history.state?.lang)==='ru'?'ru':'en';
 history.replaceState({order:id,lang},'',location.pathname);
 const t=(en,ru)=>lang==='ru'?ru:en;
 const render=()=>{document.documentElement.lang=lang;$('title').textContent=t('Your Vietnam guide','Ваш путеводитель по Вьетнаму');$('download').textContent=t('Download PDF','Скачать PDF');$('retry').textContent=t('Retry','Повторить');$('back').textContent=t('Back to Asia Explorer HUB','Вернуться в Asia Explorer HUB');$('back').href=(live?'https://hub.asiaexplorer.org':'https://deploy-preview-2--asia-explorer-hub.netlify.app')+(lang==='ru'?'/ru':'')+'/first-72-hours-in-vietnam/'};
 render();let busy=false,objectURL;
 const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
 const url='/.netlify/functions/factory-download?product=DP-002&session_id='+encodeURIComponent(id||'');
 async function request(extra){const r=await fetch(url+extra,{cache:'no-store',signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(String(r.status));return r}
 async function deliver(){if(busy)return;busy=true;$('retry').hidden=true;$('download').hidden=true;$('status').textContent=t('Checking payment and webhook…','Проверяем оплату и webhook…');try{
  if(!(live?/^cs_live_[a-zA-Z0-9]+$/:/^cs_test_[a-zA-Z0-9]+$/).test(id))throw Error();
  const order=await(await request('&verify=1')).json();if(order.paid!==true||order.product!=='DP-002'||order.source!=='asia-explorer-hub'||order.live!==live||order.value!==15||order.currency!=='EUR'||!['ru','en'].includes(order.lang))throw Error();
  lang=order.lang;history.replaceState({order:id,lang},'',location.pathname);render();
  const chunks=[];let count=1,digest;
  for(let i=0;i<count;i++){const r=await request('&part='+i);if(!i){count=Number(r.headers.get('X-Parts'));digest=r.headers.get('X-Digest')}if(!Number.isInteger(count)||count<1||count>5||! /^[a-f0-9]{64}$/.test(digest)||r.headers.get('X-Digest')!==digest||Number(r.headers.get('X-Parts'))!==count)throw Error();chunks.push(await r.arrayBuffer())}
  const blob=new Blob(chunks,{type:'application/pdf'});if(await blob.slice(0,5).text()!=='%PDF-'||hex(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))!==digest)throw Error();
  if(objectURL)URL.revokeObjectURL(objectURL);objectURL=URL.createObjectURL(blob);$('download').href=objectURL;$('download').download='First_72_Hours_in_Vietnam_'+lang.toUpperCase()+(!live?'_TEST':'')+'.pdf';$('download').hidden=false;
  $('status').textContent=live?t('Payment verified. Your PDF is ready.','Оплата подтверждена. Ваш PDF готов.'):t('Sandbox payment verified. Sample PDF only.','Тестовая оплата подтверждена. Только образец PDF.');
 }catch{$('status').textContent=t('Delivery is not confirmed yet. Do not pay again. Retry from this browser or contact support.','Выдача пока не подтверждена. Не платите повторно. Повторите в этом браузере или обратитесь в поддержку.');$('retry').hidden=false}finally{busy=false}}
 $('retry').onclick=deliver;deliver();
})();
