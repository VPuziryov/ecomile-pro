// Run from a trusted workstation. Never stage paid files inside the site.
const fs=require('node:fs'),path=require('node:path')
const F=require('../netlify/lib/factory')
async function run(){
 const dir=fs.realpathSync(process.argv[2]||'.')
 const root=fs.realpathSync(path.resolve(__dirname,'..'))
 if(dir===root||dir.startsWith(root+path.sep))throw Error('Use an external private directory')
 const files=Object.values(F.product('PPS').files).map(f=>{
  const b=fs.readFileSync(path.join(dir,f.file))
  if(b.length!==f.size||F.digest(b)!==f.sha)throw Error('Invalid '+f.file)
  return [f,b]
 })
 if(process.argv[3]!=='--stage-test')return console.log('Verified four private originals; no upload')
 const {NETLIFY_SITE_ID:siteID,NETLIFY_AUTH_TOKEN:token}=process.env
 if(!siteID||!token)throw Error('Missing Netlify credentials')
 const {getStore}=await import('@netlify/blobs')
 const store=getStore({siteID,token,name:'ecomile-digital-products-test',consistency:'strong'})
 for(const [f,b] of files){
  await store.set(f.file,Uint8Array.from(b).buffer,{onlyIfNew:true})
  if(!await F.file(store,f,false))throw Error('Verify existing object '+f.file)
  console.log('Verified test object',f.file)
 }
}
run().catch(e=>{console.error('Staging stopped. Check private originals, permissions and existing hashes.');process.exitCode=1})
