// Read only. No raw session IDs, email addresses or delivery tokens in the report.
const products=require('../netlify/lib/factory-products.json')
const live=process.argv.includes('--live')
const key=process.env[live?'FACTORY_STRIPE_LIVE_KEY':'FACTORY_STRIPE_TEST_KEY']
if(!(live?/^rk_live_/:/^(sk|rk)_test_/).test(key||''))throw Error('Use an isolated test key or restricted read-only live key')
const since=Date.parse(process.argv[2])
if(!Number.isFinite(since))throw Error('Pass UTC start date YYYY-MM-DD')
async function run(){
 const totals={},params=new URLSearchParams({limit:100,'created[gte]':Math.floor(since/1000)})
 for(;;){
  const r=await fetch('https://api.stripe.com/v1/checkout/sessions?'+params,{headers:{Authorization:'Bearer '+key}})
  if(!r.ok)throw Error('Session list unavailable')
  const page=await r.json()
  for(const s of page.data){
   const code=s.metadata?.factory_product
   if(!Object.hasOwn(products,code)||s.livemode!==live)continue
   const t=totals[code]??={created:0,open:0,expired:0,paid:0,other:0}
   t.created++
   const p=products[code]
   if(s.payment_status==='paid'&&s.status==='complete'&&s.currency===p.currency&&s.amount_total===p.amount)t.paid++
   else if(['open','expired'].includes(s.status))t[s.status]++
   else t.other++
  }
  if(!page.has_more)break
  params.set('starting_after',page.data.at(-1).id)
 }
 console.log(JSON.stringify({live,since:new Date(since),totals}))
}
run()
