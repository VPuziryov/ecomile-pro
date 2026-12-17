const api='/.netlify/functions/dive',demo=!!window.example
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const img=(v,alt,cls='')=>v?'<img class="'+cls+'" '+(cls?'':'loading="lazy"')+' src="'+(demo?'assets/'+esc(v)+'.jpg':api+'?image='+esc(v))+'" alt="'+esc(alt)+'">':''
const section=(id,title,html,style='')=>'<section class="section '+style+'" id="'+id+'"><div class="wrap"><h2>'+esc(title)+'</h2>'+html+'</div></section>'
const btn=(i,date='')=>'<button class="btn btn-accent" data-id="'+i+'" data-date="'+esc(date)+'">Записаться</button>'
function render(d){
 if(!d){$('main').textContent='This site is being prepared.';return}
 const {courses,gallery,reviews,faq}=d
 const today=new Date().toLocaleDateString('sv-SE')
 const dates=d.schedule.filter(x=>demo||x.date>=today).sort((a,b)=>a.date.localeCompare(b.date))
 if(!demo)document.title=d.name+' · Дайв-инструктор · '+d.location
 $('main').innerHTML=`
 ${demo?'<div class="demobar"><div class="wrap"><b>MY SITE / ДЕМО</b><span>John Doe — вымышленный инструктор. Отзывы и даты придуманы. Сообщения не отправляются.</span><button id="try">Примерить сайт</button><a style="color:white" href="../#contact">Заказать сайт ↗</a></div></div>':''}
 <header class="nav"><div class="wrap"><a class="brand" href="#top"><span class="person">${esc(d.name)}</span><em>·DIVE</em></a><nav>
 ${courses.length?'<a href="#courses">Курсы</a>':''}${gallery.length?'<a href="#sites">Галерея</a>':''}<a href="#about">Обо мне</a>${dates.length?'<a href="#schedule">Даты</a>':''}${reviews.length?'<a href="#reviews">Отзывы</a>':''}${faq.length?'<a href="#faq">Вопросы</a>':''}</nav><a class="btn btn-accent btn-nav" href="#book">Связаться</a></div></header>
 <section class="hero" id="top">${img(d.cover,d.location,'hero-bg')}<div class="wrap"><p class="who"><span class="person">${esc(d.name)}</span> · <span class="place">${esc(d.location)}</span></p>
 <h1>${esc(d.headline||'Ныряйте со мной')}</h1><p class="sub">${esc(d.specialty)}</p><div class="hero-cta">${courses.length?'<a class="btn btn-sand" href="#courses">Выбрать курс</a>':''}<a class="btn btn-ghost" href="#book">Задать вопрос</a></div></div></section>
 ${d.qualification?'<div class="creds"><div class="wrap"><span><i></i>'+esc(d.qualification)+'</span></div></div>':''}
 ${courses.length?section('courses','Курсы и цены','<div class="course-grid">'+courses.map((c,i)=>`<article class="course">${c.photo?'<figure>'+img(c.photo,c.title)+'<span class="tag">'+esc(c.duration)+'</span></figure>':esc(c.duration)}<div class="body"><h3>${esc(c.title)}</h3><p>${esc(c.description)}</p><p>${esc(c.included)}</p><div class="foot"><div class="price">${esc(c.price)}</div>${btn(i)}</div></div></article>`).join('')+'</div>'):''}
 <section class="section" id="about"><div class="wrap about-grid"><figure class="about-photo">${img(d.portrait,d.name)}</figure><div class="about-text"><h2>Меня зовут <span class="person">${esc(d.name)}</span></h2><p>${esc(d.bio)}</p><b class="place">${esc(d.location)}</b></div></div></section>
 ${gallery.length?section('sites','Под водой','<div class="site-grid">'+gallery.map(x=>'<article class="site">'+img(x.photo,x.title)+'<div><h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p></div></article>').join('')+'</div>','sites'):''}
 ${dates.length?section('schedule','Ближайшие группы','<div class="filters">'+['Все','Новички','Сертифицированные'].map((x,i)=>'<button data-filter="'+i+'" aria-pressed="'+(x==='Все')+'">'+x+'</button>').join('')+'</div><div class="sched">'+dates.map(x=>`<div class="slot" data-level="${esc(x.level)}"><div class="date">${new Date(x.date+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'})}<small>${esc(x.date.slice(0,4))}</small></div><div class="what"><b>${esc(x.course)}</b><span>${esc(x.details)}</span></div><span class="spots">${+x.places?esc(x.places)+' свободно':'Мест нет'}</span>${+x.places?btn(courses.findIndex(c=>c.title===x.course),x.date):''}</div>`).join('')+'</div>'):''}
 ${reviews.length?section('reviews','Отзывы учеников','<div class="review-grid">'+reviews.map(x=>'<article class="review"><p>'+esc(x.quote)+'</p><b>'+esc(x.student)+'</b></article>').join('')+'</div>','reviews'):''}
 ${faq.length?section('faq','Частые вопросы','<div class="faq-list">'+faq.map(x=>'<details><summary>'+esc(x.question)+'</summary><p>'+esc(x.answer)+'</p></details>').join('')+'</div>'):''}
 ${section('book','Связаться с инструктором',`<p class="lead">Проверьте текст и отправьте его через мессенджер. Дождитесь подтверждения от инструктора.</p><div class="book-grid"><form class="book-form"><label class="field">Ваше имя<input maxlength="120" autocomplete="name"></label><label class="field">Участников<input type=number min=1 value=1></label><label class="field full">Курс<select><option>Общий вопрос</option>${courses.map(c=>'<option>'+esc(c.title+' · '+c.price)+'</option>').join('')}</select></label><label class="field">Желаемая дата<input type=date></label><label class="field">Опыт<input></label><label class="field full">Вопрос<textarea maxlength="1500"></textarea></label></form><div class="msg-preview"><h3>Ваше сообщение</h3><pre></pre><div class="msg-actions">${demo||d.whatsapp?'<button class="btn btn-wa">WhatsApp</button>':''}${demo||d.telegram?'<button class="btn btn-tg">Telegram</button>':''}<button class="btn btn-ghost" id="copy">Скопировать текст</button></div><output role=status></output></div></div>`,'book')}
 <footer><div class="wrap">${esc(d.name)} ${demo?'<a href="../#contact">Заказать MY SITE ↗</a>':''}${d.privacy.startsWith('https://')?'<a href="'+esc(d.privacy)+'">Конфиденциальность</a>':''}${d.pixel?'<button id="prefs">Настройки отслеживания</button>':''}</div></footer>`
 all('.filters button').forEach(b=>b.onclick=()=>{
 all('.filters button').forEach(v=>v.setAttribute('aria-pressed',String(b===v)))
 all('.slot').forEach(v=>v.hidden=b.dataset.filter!=="0"&&v.dataset.level!==["","Beginner","Certified"][b.dataset.filter])
 })
 const f=$('form'),update=()=>{$('pre').textContent='Здравствуйте, '+$('.about-text .person').textContent+'!\n'+[...f.elements].map(x=>x.value.trim()?x.parentNode.firstChild.textContent+': '+x.value.trim():'').filter(Boolean).join('\n')}
 f.oninput=update;f.onsubmit=e=>e.preventDefault();update()
 all('[data-id]').forEach(b=>b.onclick=()=>{f.elements[2].selectedIndex=+b.dataset.id+1;f.elements[3].value=b.dataset.date;update();document.getElementById('book').scrollIntoView({block:'start'})})
 all('.msg-actions button').forEach(b=>b.onclick=async()=>{
 const msg=$('pre').textContent
 if(demo||b.id==='copy'){
 try{await navigator.clipboard.writeText(msg);$('output').textContent=demo?'Демо. Текст скопирован без отправки.':'Скопировано.'}catch{$('output').textContent='Выделите и скопируйте сообщение выше.'}
 return
 }
 const link=b.matches('.btn-wa')?'https://wa.me/'+d.whatsapp:'https://t.me/'+d.telegram
 window.open(link+'?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer')
 if(window.fbq&&allowed)fbq('track','Contact')
 })
 const panel=document.createElement('form')
panel.className='book-form'
panel.innerHTML='<label class="field full">Почта или мессенджер<input required maxlength="200" name="reply"></label><input hidden name="trap" autocomplete="off"><button class="btn btn-sand field full">Отправить заявку</button><output class="field full" role="status"></output>'
$('.msg-preview').append(panel)
panel.onsubmit=async e=>{
 e.preventDefault()
 const button=panel.querySelector('button'),out=panel.querySelector('output')
 if(!f.elements[0].value.trim()){out.textContent='Укажите имя в форме выше.';f.elements[0].focus();return}
 if(!panel.elements.reply.value.trim()||!f.reportValidity())return
 if(demo){out.textContent='Это демо. Заявка не отправлена.';return}
 button.disabled=true
 try{
 const r=await fetch('/.netlify/functions/enquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:f.elements[0].value.trim(),message:$('pre').textContent,contact:panel.elements.reply.value.trim(),lang:window.code,honey:panel.elements.trap.value})})
 if(!r.ok||!(await r.json()).success)throw Error()
 out.textContent='Заявка получена.';panel.reset()
 }catch{out.textContent='Доставка не подтверждена. Напишите в мессенджер.'}finally{button.disabled=false}
}

 const links=document.createElement('span');links.className='langs'
 for(const k of window.languages){
 const a=document.createElement('a');a.textContent=k.toUpperCase();a.href=demo?'/'+k+'/mysite/dive-instructor/demo/':'?lang='+k
 if(k===window.code)a.setAttribute('aria-current','page')
 links.append(a)
 }
 $('nav').append(links)
 navigation()
 if(demo)customise(update)
 if(d.pixel)tracking(d.pixel)
}
let allowed=false
function tracking(id){
 const box=document.createElement('dialog');document.body.append(box)
 box.innerHTML='<h3>Разрешить Meta Pixel?</h3><p>Meta может использовать cookie и получать данные о просмотрах и нажатиях на кнопки связи для оценки рекламы. Выбор можно изменить в настройках отслеживания.</p><a>Политика конфиденциальности</a><p><button class="btn btn-accent">Разрешить</button> <button class="btn btn-accent">Отклонить</button></p>'
 box.querySelector('a').href=$('footer a').href
 $('#prefs').onclick=()=>box.showModal()
 const key='meta-v1-'+id
 function choose(ok){
 box.close();try{localStorage.setItem(key,ok?'yes':'no')}catch{}
 if(!ok){if(allowed){allowed=false;fbq('consent','revoke');location.reload()}return}
 if(allowed)return
 allowed=true
 const q=window.fbq=function(){q.callMethod?q.callMethod.apply(q,arguments):q.queue.push(arguments)}
 q.queue=[];q.version='2.0';q.loaded=true;window._fbq=q
 q('consent','grant');q('set','autoConfig',false,id);q('init',id);q('track','PageView')
 const s=document.createElement('script');s.src='https://connect.facebook.net/en_US/fbevents.js';document.head.append(s)
 }
 box.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>choose(i===0))
 let pref;try{pref=localStorage.getItem(key)}catch{}
 if(pref==='yes')choose(true);else if(!pref)box.showModal()
}
function navigation(){
 const header=document.querySelector('header'),menu=header.querySelector('nav')
 const toggle=document.createElement('button')
 menu.id='sections';toggle.type='button';toggle.className='toggle'
 toggle.setAttribute('aria-controls',menu.id)
 toggle.textContent='☰';toggle.setAttribute('aria-label',({ru:'Меню',vi:'Danh mục'})[document.documentElement.lang]||'Menu')
 menu.before(toggle)
 function open(value){menu.classList.toggle('expanded',value);toggle.setAttribute('aria-expanded',String(value));toggle.textContent=value?'×':'☰'}
 open(false);toggle.onclick=()=>open(!menu.classList.contains('expanded'))
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('expanded')){open(false);toggle.focus()}})
 document.addEventListener('click',e=>{
 if(e.target!==toggle)open(false)
 const a=e.target.closest('a[href^="#"]')
 if(a&&move(a.hash)){e.preventDefault();try{history.pushState(null,'',a.hash)}catch{}}
 })
 function move(hash){
 const el=document.getElementById(hash.slice(1))
 if(!el)return false
 el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView({block:'start'});return true
 }
 window.addEventListener('hashchange',()=>move(location.hash))
 if(location.hash)requestAnimationFrame(()=>move(location.hash))
}

render(demo?window.example:window.profile)
