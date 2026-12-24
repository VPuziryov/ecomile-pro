(() => {
  const $ = id => document.getElementById(id)
  const base = '/.netlify/functions/'
  const live = location.origin === 'https://ecomile.pro'
  const query = new URLSearchParams(location.search)
  const product = 'DP-002'
  const read = (key,storage='localStorage') => {try{return window[storage].getItem(key)}catch{}}
  const save = (key,value,storage='localStorage') => {try{window[storage].setItem(key,value)}catch{}}
  let lang = query.has('cancelled') || $('download') ? query.get('lang') : null
  if (!['ru','en'].includes(lang)) lang = read('vn72-lang') || (/^ru(-|$)/i.test(navigator.language)?'ru':'en')
  const t = (en,ru) => lang==='ru'?ru:en
  let current
  function message(en,ru) {
    current = [en,ru]
    $('status').textContent = t(en,ru)
  }
  function render() {
    document.documentElement.lang = lang
    document.title = t('First 72 Hours in Vietnam','Первые 72 часа во Вьетнаме')+' · Asia Explorer'
    document.querySelectorAll('[data-ru]').forEach(el=>{
      el.dataset.en ??= el.textContent
      el.textContent = el.dataset[lang]
    })
    document.querySelectorAll('[data-page]').forEach(el=>el.src='./'+lang+'-'+el.dataset.page+'.webp')
    if ($('cover')) $('cover').alt = document.title
    for (const l of ['ru','en']) {
      $(l).setAttribute('aria-pressed',String(l===lang))
      $(l).onclick = ()=>{
        lang=l
        save('vn72-lang',l)
        render()
      }
    }
    if (current) message(...current)
  }
  render()
  document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
    $('large').src=b.querySelector('img').src
    document.querySelector('dialog').showModal()
  })

  const allowed = () => live && !navigator.globalPrivacyControl && read('vn72-meta')==='yes'
  window.ecomileFactoryTrackingAllowed = allowed
  const panel = document.querySelector('aside')
  $('prefs').hidden = !live || !!navigator.globalPrivacyControl
  $('prefs').onclick = ()=>panel.hidden=false
  panel.hidden = $('prefs').hidden || !!read('vn72-meta')
  const params = {content_ids:[product],content_type:'product',value:24.90,currency:'AUD'}
  let ready, timer, sent=false, started=false
  async function track(name,id) {
    if (!allowed()) return
    try {
      ready ||= new Promise(resolve=>{
        const script=document.createElement('script')
        script.src='/assets/js/pixel.js?v=vietnam72'
        script.onload=()=>resolve(true)
        script.onerror=()=>{ready=null;resolve(false)}
        document.head.append(script)
      })
      if (await ready && allowed()) return window.ecomileFactoryTrack(name,params,id||crypto.randomUUID())
    } catch {}
  }
  function start() {
    if (!allowed() || $('download')) return
    const tags = new URLSearchParams()
    for (const [k,v] of query) if (/^(utm_[a-z0-9_]+|fbclid)$/i.test(k)) tags.set(k,v)
    if (tags.size) save('vn72-tags',tags.toString(),'sessionStorage')
    if (!started) {started=true;track('PageView');track('ViewContent')}
    if (!sent && !timer) timer=setTimeout(()=>{
      timer=null
      if (allowed() && !sent) {sent=true;track('ViewContent_Vietnam72h_7s')}
    },7000)
  }
  function stop() {
    clearTimeout(timer)
    timer=null
    save('vn72-tags','','sessionStorage')
    window.fbq?.('consent','revoke')
  }
  $('yes').onclick=()=>{
    save('vn72-meta','yes')
    panel.hidden=true
    if (allowed()) window.fbq?.('consent','grant')
    start()
  }
  $('no').onclick=()=>{save('vn72-meta','no');panel.hidden=true;stop()}
  addEventListener('storage',e=>{if(e.key==='vn72-meta') allowed()?start():stop()})
  start()
  const request = async (url,data)=>{
    const r=await fetch(base+url,{cache:'no-store',signal:AbortSignal.timeout(25000),
      ...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})})
    if (!r.ok) throw Error()
    return r
  }
  const hex = buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('')
  function purchase(o,id) {
    if (!allowed() || read(o.event_id)) return
    const cookie = name=>document.cookie.split('; ').find(x=>x.startsWith(name+'='))?.split('=')[1]
    request('vietnam-purchase',{id,accept:true,fbp:cookie('_fbp'),fbc:cookie('_fbc')}).catch(()=>{})
    track('Purchase',o.event_id).then(ok=>{if(ok) save(o.event_id,'1')})
  }
  if ($('download')) {
    const id=query.get('session_id') || history.state?.order
    history.replaceState({order:id,downloaded:history.state?.order===id && history.state.downloaded},'',location.pathname+(allowed() && read('vn72-tags','sessionStorage')?'?'+read('vn72-tags','sessionStorage'):''))
    async function deliver(){
      $('retry').hidden=true
      message('Checking payment…','Проверяем оплату…')
      try {
        if (!(live?/^cs_live_[a-zA-Z0-9]+$/:/^cs_test_[a-zA-Z0-9]+$/).test(id)) throw Error()
        const url='factory-download?product='+product+'&session_id='+id
        const o=await (await request(url+'&verify=1')).json()
        if (o.paid!==true || o.product!==product || o.live!==live || o.currency!==params.currency ||
            o.value!==params.value || !['ru','en'].includes(o.lang) || !/^[a-f0-9]{64}$/.test(o.event_id)) throw Error()
        if (live) {try{purchase(o,id)}catch{}}
        const chunks=[]
        let count=1,digest
        for(let i=0;i<count;i++){
          message('Preparing your PDF…','Готовим PDF…')
          const r=await request(url+'&part='+i)
          if (!i) {count=Number(r.headers.get('X-Parts'));digest=r.headers.get('X-Digest')}
          if (!Number.isInteger(count)||count<1||count>5||r.headers.get('X-Digest')!==digest||
              Number(r.headers.get('X-Parts'))!==count) throw Error()
          chunks.push(await r.arrayBuffer())
        }
        const file=new Blob(chunks,{type:'application/pdf'})
        if (await file.slice(0,5).text()!=='%PDF-' || hex(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))!==digest) throw Error()
        const a=$('download')
        a.href=URL.createObjectURL(file)
        a.download='First_72_Hours_in_Vietnam_'+o.lang.toUpperCase()+'.pdf'
        a.hidden=false
        message('Payment verified. Download again below if needed.','Оплата подтверждена. Если загрузка не началась, нажмите кнопку ниже.')
        if (!history.state.downloaded) {
          history.replaceState({order:id,downloaded:true},'')
          a.click()
        }
      } catch {
        message('Delivery not confirmed. Do not pay again. Retry in this browser or email us.','Выдача не подтверждена. Не платите повторно. Повторите в этом браузере или напишите нам.')
        $('retry').hidden=false
      }
    }
    $('retry').onclick=deliver
    deliver()
    return
  }
  let enabled=false,busy=false
  function refresh(){
    $('ru').disabled=$('en').disabled=busy
    $('pay').disabled=!enabled||busy||!$('immediate').checked
  }
  function prompt(){
    if(!enabled) return message('Sales are not open yet.','Продажи пока закрыты.')
    if(!live) return message('Test checkout only. Sample PDF.','Тестовая оплата. Демонстрационный PDF.')
    if(query.has('cancelled')) return message('Checkout cancelled.','Оплата отменена.')
    message('Tick the box to continue.','Для продолжения отметьте согласие.')
  }
  $('immediate').onchange=refresh
  addEventListener('pageshow',e=>{if(e.persisted){busy=false;refresh();prompt()}})
  if(query.has('cancelled') && allowed()){
    const tags=new URLSearchParams(read('vn72-tags','sessionStorage'))
    tags.set('cancelled','1')
    history.replaceState(null,'','?'+tags)
  }
  request('factory-checkout?product='+product).then(r=>r.json()).then(c=>{
    enabled=c.enabled===true && c.live===live
    refresh();prompt()
  }).catch(prompt)
  $('pay').onclick=async()=>{
    if ($('pay').disabled || busy) return
    busy=true;refresh()
    message('Opening Stripe…','Открываем Stripe…')
    try {
      const r=await request('factory-checkout',{product,language:lang,immediate:$('immediate').checked})
      const {url}=await r.json()
      if (new URL(url).origin!=='https://checkout.stripe.com') throw Error()
      if(allowed()) await Promise.race([track('InitiateCheckout').then(()=>new Promise(r=>setTimeout(r,150))),new Promise(r=>setTimeout(r,250))])
      location.assign(url)
    } catch {
      busy=false;refresh()
      message('Please retry or email hello@ecomile.pro.','Повторите попытку или напишите на hello@ecomile.pro.')
    }
  }
})()
