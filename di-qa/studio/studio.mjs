import {empty,valid,fields,lists,photo} from '../schema.mjs'
const $=s=>document.querySelector(s),api='/.netlify/functions/di-qa-store',say=s=>$('output').textContent=s
let versions,lang,token,data,etag,dirty=false
function add(parent,tag,text=''){
 const e=document.createElement(tag);parent.append(e);e.textContent=text;return e
}
async function post(path,body){
 const r=await fetch(api+path,{method:'POST',headers:{Authorization:'Bearer '+token},body})
 if(!r.ok)throw Error(({401:'Check your password.',409:'Newer version online. Copy your changes before reloading.',429:'Try again in a minute.'})[r.status]||'Request failed. Check your connection and try again.')
 return r.json()
}
$('#login').onsubmit=async e=>{
 e.preventDefault();token=$('input').value
 try{
 const x=await post('?login')
 versions=x?.data?.profiles?x.data:{profiles:{en:x?.data||empty()},enabled:['en']}
 lang=versions.enabled[0];data=versions.profiles[lang];etag=x?.etag
 $('#login').hidden=true;$('input').value='';$('#actions').hidden=false;say('Only published information belongs here.');draw()
 }catch(err){say(err.message)}
}
const labels={whatsapp:'WhatsApp · country code + number, digits only',telegram:'Telegram · username without @',pixel:'Optional Meta Pixel ID',privacy:'Privacy notice URL (https://) required for Pixel',places:'Available places · 0 closes booking',date:'Start date',details:'Time, meeting point or date range',cover:'Hero photo',included:'What’s included'}
function field(p,obj,k){
 const l=add(p,'label',labels[k]||k[0].toUpperCase()+k.slice(1))
 const choices=k==='course'?data.courses.map(c=>c.title):k==='level'?['Beginner','Certified']:null
 const el=add(l,choices?'select':['bio','description','quote','answer'].includes(k)?'textarea':'input')
 if(choices)for(const v of ['',...choices])add(el,'option',v)
 if(photo(k)){
 el.type='file';el.accept='image/*'
 const img=add(p,'img');img.hidden=!obj[k];if(obj[k])img.src=api+'?image='+obj[k]
 add(p,'button','Clear photo').onclick=()=>{obj[k]='';img.hidden=true;el.value='';change()}
 el.onchange=async()=>{
 if(!el.files.length)return
 $('main').inert=true;$('#save').disabled=true;say('Optimising photo…')
 try{
 const b=await createImageBitmap(el.files[0]),c=document.createElement('canvas'),s=Math.min(1,1800/Math.max(b.width,b.height))
 c.width=Math.round(b.width*s);c.height=Math.round(b.height*s);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close()
 let blob=await new Promise(r=>c.toBlob(r,'image/webp',.81))
 if(blob?.type!=='image/webp')blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.76))
 if(!blob||blob.size>1500000)throw Error()
 obj[k]=await post('?upload',blob);img.src=api+'?image='+obj[k];img.hidden=false;change()
 }catch{say('Upload failed. Try a smaller JPEG or PNG.')}finally{$('main').inert=false;$('#save').disabled=false}
 };return
 }
 if(k==='date')el.type='date'
 el.value=obj[k];el.maxLength=2000
 el.oninput=()=>{
 if(k==='title'&&data.courses.includes(obj)&&obj.title)for(const s of data.schedule)if(s.course===obj.title)s.course=el.value
 obj[k]=el.value;change()
 }
 if(k==='title'&&data.courses.includes(obj))el.onchange=()=>refreshSchedule()
}
function change(){dirty=true;say('Unsaved changes')}
function refreshSchedule(){
 document.querySelectorAll('#schedule select:first-of-type').forEach(el=>{
 if(el.parentElement.textContent.startsWith('Course')){
 const i=[...$('#schedule').querySelectorAll('fieldset')].indexOf(el.closest('fieldset'))
 el.replaceChildren();for(const v of ['',...data.courses.map(c=>c.title)])add(el,'option',v);el.value=data.schedule[i].course
 }
 })
}
function draw(){
 const main=$('main');main.replaceChildren()
 const languages=add(main,'fieldset')
 add(languages,'b','Website languages · English is primary when enabled')
 const pick=add(languages,'select')
 for(const code of ['en','ru','vn'])add(pick,'option',code.toUpperCase()).value=code
 pick.value=lang
 pick.onchange=()=>{
 lang=pick.value
 if(!versions.profiles[lang]){
 versions.profiles[lang]=structuredClone(data)
 change();say('Copied the current version. Translate the content before enabling it.')
 }
 data=versions.profiles[lang];draw()
 }
 const toggle=add(languages,'label','Show '+lang.toUpperCase()+' on the website')
 const check=add(toggle,'input');check.type='checkbox';check.checked=versions.enabled.includes(lang)
 check.onchange=()=>{versions.enabled=['en','ru','vn'].filter(k=>k===lang?check.checked:versions.enabled.includes(k));change()}
 add(languages,'small','Save publishes all enabled versions. Disabled versions are private drafts. Check dates and prices in each version.')
 const profile=add(main,'details');profile.open=!data.name;add(profile,'summary','Profile, contacts & tracking')
 fields.forEach(k=>field(profile,data,k))
 for(const [key,keys] of Object.entries(lists)){
 const group=add(main,'details');group.id=key;add(group,'summary',key.toUpperCase())
 const rows=add(group,'div')
 function row(o){
 const box=add(rows,'fieldset');keys.forEach(k=>field(box,o,k))
 add(box,'button','Remove').onclick=()=>{
 if(key==='courses'&&data.schedule.some(s=>s.course===o.title&&s.course))return say('Remove matching dates first.')
 if(confirm('Remove this item?')){data[key].splice(data[key].indexOf(o),1);box.remove();change();refreshSchedule()}
 }
 }
 data[key].forEach(row)
 add(group,'button','+ Add item').onclick=()=>{
 const o=Object.fromEntries(keys.map(k=>[k,'']));data[key].push(o);row(o);change();rows.lastChild.scrollIntoView({block:'center'})
 }
 }
}
$('#save').onclick=async()=>{
 if(!versions.enabled.length)return say('Enable at least one language.')
 const bad=versions.enabled.find(k=>!valid(versions.profiles[k]));if(bad&&bad!==lang)return say('Check the '+bad.toUpperCase()+' version before saving.')
 if(bad)return say('Check name, location and WhatsApp or Telegram. Each item needs a title or first field. Courses need unique titles and prices. Dates need course, start, places and level. Pixel needs a numeric ID and privacy URL.')
 $('main').inert=true;$('#save').disabled=true
 try{etag=await post('',JSON.stringify({data:versions,etag}));dirty=false;say('Published.')}catch(e){say(e.message)}finally{$('main').inert=false;$('#save').disabled=false}
}
$('#logout').onclick=()=>location.reload()
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
