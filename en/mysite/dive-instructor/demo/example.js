window.code="en";window.languages=["en", "ru", "vn"];
const courses=[
 ['Discover Scuba Diving','€65','1 day','Try breathing underwater with an instructor beside you. Start in shallow water before exploring the reef.','Briefing, equipment and two dives','lesson'],
 ['Open Water Diver','€390','4 days','Learn to plan dives and practise buoyancy, communication and buddy skills in a small group.','Theory, confined water and four open water dives','turtle'],
 ['Advanced Open Water','€320','2 days','Work on navigation and depth awareness, then choose three more adventure dives.','Five training dives','deep'],
 ['Guided reef & wreck dives','€55','1 day','For certified divers. We choose sites together based on your experience and the sea conditions.','Two guided dives','wreck']
].map(([title,price,duration,description,included,photo])=>({title,price,duration,description,included,photo}))
window.example={name:'John Doe',location:'Hurghada, Red Sea',cover:'hero',portrait:'portrait',headline:'Your first breath underwater. At your pace.',specialty:'Private lessons and groups of up to four. From your first reef to your first wreck.',qualification:'PADI MSDT · Deep, Wreck, Nitrox · English & Russian',bio:'I’ve spent 12 years teaching in the Red Sea. After 2,400 dives, my favourite moment is still the first time a student stops looking at me and starts looking at the fish.',courses,
schedule:[9,12,16,19,23,26].map((day,i)=>{const j=[0,1,3,2,0,1][i];return {date:'2027-01-'+String(day).padStart(2,'0'),course:courses[j].title,level:j<2?"Beginner":"Certified",details:courses[j].duration+' · Meet at the marina at 08:30',places:String([3,1,4,2,4,4][i])}}),
gallery:[{title:'The house reef',description:'Shallow coral gardens and visiting turtles.',photo:'turtle'},{title:'Island wreck',description:'A submerged hull against the blue.',photo:'wreck'},{title:'The wall',description:'A vertical reef for experienced divers.',photo:'deep'}],
reviews:[{student:'Mia · First dive',quote:'We stayed in the shallows until I felt ready. Then a turtle swam past.'},{student:'Sam · Open Water',quote:'Four of us, plenty of time to practise and a debrief after every dive.'},{student:'Jo · Guided dives',quote:'I hadn’t dived for six years. We started with a refresher and finished on the reef.'}],
faq:[{question:'How do I reserve a place?',answer:'Pick a date, add your experience and send the message. We’ll confirm the details together.'},{question:'Can I join on my own?',answer:'Yes. Ask about a group at your level or a private lesson.'},{question:'What happens if the weather changes?',answer:'I’ll contact you to discuss another site or a new date.'}],privacy:'',pixel:''}
function customise(update){
 const box=document.createElement('dialog');document.body.append(box)
 box.setAttribute('aria-labelledby','tryTitle')
 box.style.maxHeight='90dvh'
 box.innerHTML='<form method="dialog"><h3 id="tryTitle" style="padding-right:34px">Try your own details</h3><label>Instructor<input value="John Doe"></label><label>Location<input value="Hurghada, Red Sea"></label><label>Colour<select><option>Deep blue</option><option>Lagoon</option><option>Sunset</option></select></label><button class="btn btn-accent">Preview</button> <button type="reset" class="btn btn-sand">Reset</button> <button type="button" class="dismiss" style="color:#052638;background:transparent;border:0;text-decoration:underline;cursor:pointer;font:inherit;min-height:44px">Cancel</button><button type="button" class="dismiss" aria-label="Close without saving" style="position:absolute;right:9px;top:8px;width:44px;height:44px;border:0;background:transparent;font:28px system-ui;color:#052638;cursor:pointer">×</button></form>'
 const form=box.querySelector('form')
 const [name,place,theme]=form.elements
 let applied=[name.value,place.value,theme.selectedIndex]
 $('#try').onclick=()=>{
  ;[name.value,place.value,theme.selectedIndex]=applied
  box.showModal()
 }
 const cancel=()=>box.close('cancel')
 box.querySelectorAll('.dismiss').forEach(button=>button.onclick=cancel)
 box.addEventListener('click',e=>{
  if(e.target!==box)return
  const r=box.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)cancel()
 })
 form.onsubmit=e=>{
 e.preventDefault()
 applied=[name.value,place.value,theme.selectedIndex]
 box.close('apply')
 all('.person').forEach(x=>x.textContent=name.value.trim()||example.name)
 all('.place').forEach(x=>x.textContent=place.value.trim()||example.location)
 const colors=[['#052638','#07344d','#0fb5c6'],['#04352e','#065044','#17c98b'],['#2b1535','#3d1e4a','#ff6b4a']][theme.selectedIndex]
 ;['--deep','--deep2','--accent'].forEach((k,i)=>document.documentElement.style.setProperty(k,colors[i]));update()
 }
}
