const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright')
const root=path.resolve(__dirname,'..'),origin='https://ecomile.pro',preview='https://deploy-preview-8--ecomile-pro.netlify.app'
const mockImage=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZsIAAAAASUVORK5CYII=','base64')
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.xml':'application/xml'}
async function setup(browser,locale,width,verifiedLanguage){
 const c=await browser.newContext({locale,viewport:{width,height:900}})
 const calls=[],forms=[],errors=[]
 await c.route('**/*',async r=>{
  const u=new URL(r.request().url()),p=u.pathname
  if(u.hostname==='checkout.stripe.com'){calls.push({kind:'stripe'});return r.fulfill({contentType:'text/html',body:'<h1>Stripe mock</h1>'})}
  if(u.hostname==='becfb5fb.sibforms.com'){forms.push(u.href);return r.fulfill({contentType:'text/html',body:'<form><label>Email <input type=email></label><button>Subscribe</button></form>'})}
  if(u.hostname!=='ecomile.pro'&&u.origin!==preview){calls.push({kind:'blocked',url:u.origin+p});return r.fulfill({contentType:'application/javascript',body:''})}
  if(p.endsWith('factory-checkout')){calls.push({kind:'checkout',body:r.request().postDataJSON()});return r.fulfill({json:{url:'https://checkout.stripe.com/mock'}})}
  if(p.endsWith('factory-download')){
   if(!verifiedLanguage||u.searchParams.get('session_id')!=='cs_live_mock')return r.fulfill({status:403,json:{error:'Unavailable'}})
   return r.fulfill({json:{paid:true,product:'PPS',value:0,currency:'EUR',live:u.origin===origin,language:verifiedLanguage}})
  }
  if(p.endsWith('.jpg'))return r.fulfill({contentType:'image/png',body:mockImage})
  let file=path.join(root,p.endsWith('/')?p+'index.html':p)
  if(!file.startsWith(root)||!fs.existsSync(file))return r.fulfill({status:404,body:'Missing fixture'})
  return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)})
 })
 const page=await c.newPage();page.on('pageerror',e=>errors.push(e.message))
 return {c,page,calls,forms,errors}
}
test('PPS Chromium: public localization, direct checkout, paid-only form, all four assets and noindex',async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']})
 try{
 for(const lang of ['en','ru'])for(const width of [320,390,768,1024,1440]){
  const t=await setup(b,lang==='ru'?'ru-RU':'en-US',width,lang)
  try{
   await t.page.goto(preview+'/'+lang+'/pps/')
   await t.page.locator('h1').waitFor()
   assert.equal(await t.page.locator('html').getAttribute('lang'),lang)
   assert.equal(await t.page.locator('.cta').count(),2)
   assert.equal(await t.page.locator('iframe.pps-subscribe').count(),0)
   assert.equal(await t.page.locator('meta[name=robots]').getAttribute('content'),'index,follow')
   assert.equal(await t.page.locator('link[rel=canonical]').getAttribute('href'),origin+'/'+lang+'/pps/')
   assert(await t.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'landing overflow '+lang+' '+width)
   assert.equal(await t.page.locator('a[href*="/mysite/dive-instructor/"]').count(),1)
   await t.page.locator('.cta').first().click();await t.page.waitForURL('https://checkout.stripe.com/mock')
   const checkout=t.calls.find(x=>x.kind==='checkout');assert.equal(checkout.body.language,lang);assert.equal(checkout.body.immediate,undefined)
   assert.equal(checkout.body.product,'PPS');assert.equal(checkout.body.tracking.allowed,false)
   await t.page.goto(preview+'/pps/delivery/?lang='+(lang==='ru'?'en':'ru')+'&session_id=cs_live_mock')
   await t.page.locator('.pps-subscribe').waitFor()
   assert.equal(await t.page.locator('html').getAttribute('lang'),lang)
   assert.equal(await t.page.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow')
   assert.equal(new URL(t.page.url()).search,'')
   assert.equal(await t.page.locator('.access button').count(),4)
   const frame=await t.page.locator('.pps-subscribe').getAttribute('src')
   assert.match(frame,lang==='en'?/MUIFAA2u/:/MUIFAHRc/)
   assert(await t.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'delivery overflow '+lang+' '+width)
   assert(await t.page.locator('.pps-subscribe').evaluate(el=>el.getBoundingClientRect().width<=innerWidth))
   assert.equal(t.calls.filter(x=>x.kind==='blocked').length,0)
   assert.equal(t.errors.length,0,t.errors.join(';'))
  }finally{await t.c.close()}
 }
 for(const [locale,expected] of [['ru-RU','ru'],['en-US','en'],['de-DE','en']]){
  const t=await setup(b,locale,390)
  try{
   await t.page.goto(preview+'/pps/?utm_source=qa')
   await t.page.waitForURL(preview+'/'+expected+'/pps/?utm_source=qa')
   const next=expected==='ru'?'en':'ru'
   await t.page.locator('.langs button').filter({hasText:next.toUpperCase()}).click()
   await t.page.waitForURL(preview+'/'+next+'/pps/?utm_source=qa')
   await t.page.goto(preview+'/pps/');await t.page.waitForURL(preview+'/'+next+'/pps/')
   await t.page.goto(preview+'/'+expected+'/pps/');assert.equal(await t.page.locator('html').getAttribute('lang'),expected)
   await t.page.goto(preview+'/pps/delivery/');assert.equal(await t.page.locator('iframe.pps-subscribe').count(),0)
   await t.page.goto(preview+'/ru/pps/?session_id=bad');await t.page.locator('dialog[open]').waitFor()
   assert.equal(new URL(t.page.url()).pathname,'/pps/delivery/')
   assert.equal(await t.page.locator('.pps-subscribe').count(),0)
   assert.equal(await t.page.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow')
  }finally{await t.c.close()}
 }
 }finally{await b.close()}
})
