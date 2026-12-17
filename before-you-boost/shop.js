(() => {
  const live = location.origin === 'https://ecomile.pro';
  const base = '/.netlify/functions/factory-';
  const get = id => document.getElementById(id);
  const preference = 'dp001_meta';
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  const allowed = () => live && read(preference) === 'yes' && !navigator.globalPrivacyControl;
  function track(name, id) {
    if (!allowed()) return;
    try {
      const key = 'factory_purchase_' + id;
      if (name === 'Purchase' && read(key)) return;
      if (!window.fbq) {
        const q = window.fbq = window._fbq = function () {
          if (q.callMethod) q.callMethod.apply(q, arguments);
          else q.queue.push(arguments);
        };
        Object.assign(q, {push: q, queue: [], loaded: true, version: '2.0'});
        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://connect.facebook.net/en_US/fbevents.js';
        document.head.append(script);
        q('set','autoConfig',false,'1403441134581587');
        q('init','1403441134581587');
      }
      const params = {value:19.90,currency:'GBP',content_ids:['DP-001'],content_type:'product'};
      const event_id = id || crypto.randomUUID();
      window.fbq(name === 'ViewContent_dp001_7s' ? 'trackCustom' : 'track',name,params,{eventID:event_id});
      (window.dataLayer ||= []).push({event:name,event_id,...params});
      if (name === 'Purchase') save(key,'1');
    } catch {} // Analytics must never interrupt fulfilment.
  }

  if (get('download')) {
    const id = new URLSearchParams(location.search).get('session_id') || history.state?.order;
    history.replaceState({order:id},'',location.pathname);
    const status = get('status');
    if (!new RegExp(live ? '^cs_live_[a-zA-Z0-9]+$' : '^cs_test_[a-zA-Z0-9]+$').test(id || '')) {
      status.textContent = 'No valid checkout reference. Please contact support.';
      return;
    }
    const url = base+'download?session_id='+encodeURIComponent(id);
    async function verify() {
      get('retry').hidden = true;
      status.textContent = 'Checking your payment…';
      try {
        const request = async suffix => {
          const r = await fetch(url+suffix,{cache:'no-store',signal:AbortSignal.timeout(20000)});
          if (!r.ok) throw Error();
          return r;
        };
        const o = await (await request('&verify=1')).json();
        if (!o.paid || o.live !== live || o.product !== 'DP-001' || o.currency !== 'GBP' ||
            o.value !== 19.9 || !/^[a-f0-9]{64}$/.test(o.event_id)) throw Error();
        if (live) track('Purchase',o.event_id);
        const file = await (await request('')).blob();
        if (file.type !== 'application/pdf' || await file.slice(0,5).text() !== '%PDF-') throw Error();
        const a = get('download');
        a.href = URL.createObjectURL(file);
        a.download = 'Before_You_Boost_EasyAds.pdf';
        a.hidden = false;
        status.textContent = 'Payment verified. If your download did not start, use the button above.';
        if (!history.state.downloaded) {
          history.replaceState({order:id,downloaded:true},'');
          a.click();
        }
      } catch {
        status.textContent = 'We could not confirm delivery. Do not pay again. Retry in this browser or contact support below.';
        get('retry').hidden = false;
      }
    }
    get('retry').onclick = verify;
    verify();
    return;
  }

  if (live) {
    let dwellTimer, dwellSent = false;
    function startDwell() {
      if (!allowed() || dwellSent || dwellTimer) return;
      dwellTimer = setTimeout(() => {
        dwellTimer = undefined;
        if (!allowed() || dwellSent) return;
        dwellSent = true;
        track('ViewContent_dp001_7s');
      }, 7000);
    }
    get('tracking').hidden = false;
    const label = () => {
      get('tracking').classList.toggle('prompt', !read(preference) && !navigator.globalPrivacyControl);
      get('choice').textContent = allowed() ? 'Allowed' : 'Off';
    };
    get('yes').onclick = () => {
      const previous = allowed();
      save(preference,'yes');
      label();
      if (!previous) { track('PageView'); track('ViewContent'); }
      startDwell();
    };
    get('no').onclick = () => {
      clearTimeout(dwellTimer);
      dwellTimer = undefined;
      save(preference,'no');
      label();
      if (window.fbq) { window.fbq('consent','revoke'); location.reload(); }
    };
    label();
    track('PageView');
    track('ViewContent');
    startDwell();
  }
  const buttons = [...document.querySelectorAll('[data-buy]')];
  const checks = [...document.querySelectorAll('[data-consent]')];
  let enabled = false, busy = false;
  const message = text => document.querySelectorAll('[data-status]').forEach(p => p.textContent = text);
  function refresh() {
    buttons.forEach(b => {
      b.disabled = busy || !enabled || !checks[0].checked;
      b.setAttribute('aria-disabled',String(b.disabled));
    });
  }
  checks.forEach(c => c.onchange = () => {
    checks.forEach(other => other.checked = c.checked);
    refresh();
  });
  const cancelled = new URLSearchParams(location.search).has('cancelled');
  const prompt = () => message((live ? '' : 'TEST MODE · Test cards only. ') +
    (cancelled ? 'Checkout cancelled. You can try again.' : 'One payment via Stripe. Tick the box to continue.'));
  addEventListener('pageshow', e => { if(e.persisted){busy=false;refresh();if(enabled)prompt();} });
  fetch(base+'checkout',{cache:'no-store'}).then(r=>r.json()).then(config=>{
    enabled = config.enabled === true && config.live === live;
    if (enabled) prompt();
    refresh();
  }).catch(()=>message('Checkout unavailable. Contact hello@ecomile.pro.'));
  buttons.forEach(b => b.onclick = async () => {
    if (b.disabled || busy) return;
    busy = true;
    refresh();
    message('Opening Stripe…');
    try {
      const r = await fetch(base+'checkout',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({product:'DP-001',immediate:checks[0].checked}),signal:AbortSignal.timeout(20000)});
      const j = await r.json();
      if (!r.ok || new URL(j.url).origin !== 'https://checkout.stripe.com') throw Error();
      track('InitiateCheckout');
      location.assign(j.url);
    } catch {
      busy=false;
      refresh();
      message('Checkout unavailable. Please try again or email hello@ecomile.pro.');
    }
  });
})();
