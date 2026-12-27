const F = require('../lib/factory')

// Only a verified live order and an explicit, current opt-in can reach Meta.
exports.handler = async e => {
  const c = F.context(e)
  if (!c?.live || !c.valid || e.httpMethod !== 'POST' || e.headers.origin !== c.origin ||
      e.headers['sec-gpc'] === '1' || !/^application\/json/i.test(e.headers['content-type'] || '')) return F.fail()
  try {
    const {id, accept, fbc, fbp} = JSON.parse(e.body)
    if (accept !== true) return F.fail()
    const o = await F.order(c, id)
    if (o?.code !== 'DP-002' || o.source === 'asia-explorer-hub') return F.fail()
    const token = process.env.META_CAPI_ACCESS_TOKEN
    if (!token) return F.json(503,{configured:false})
    const db = await F.store(c, 'factory-access')
    const mark = await db.set('purchase/'+F.digest(id), new Date().toISOString(), {onlyIfNew:true})
    if (!mark.modified) return F.json(200,{duplicate:true})
    const user_data = {client_user_agent:e.headers['user-agent'],client_ip_address:e.headers['x-nf-client-connection-ip']}
    if (o.email) user_data.em = [F.digest(o.email)]
    for (const [k,v] of Object.entries({fbc,fbp})) {
      if (typeof v==='string' && /^fb\.\d\.\d{10,13}\.[\w.-]{1,500}$/.test(v)) user_data[k]=v
    }
    const event = {
      event_name:'Purchase',event_id:o.event_id,event_time:Math.floor(Date.now()/1000),
      action_source:'website',event_source_url:c.origin+o.p.success,user_data,
      custom_data:{content_ids:[o.code],content_type:'product',value:o.p.amount/100,currency:o.p.currency.toUpperCase()}
    }
    const r = await fetch('https://graph.facebook.com/v24.0/1403441134581587/events',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({data:[event]}),signal:AbortSignal.timeout(4500)
    })
    return r.ok && (await r.json()).events_received===1 ? F.json(200,{sent:true}) : F.fail(502)
  } catch { return F.fail(503) }
}

