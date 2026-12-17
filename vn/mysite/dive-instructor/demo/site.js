const api='/.netlify/functions/dive',demo=!!window.example
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const img=(v,alt,cls='')=>v?'<img class="'+cls+'" '+(cls?'':'loading="lazy"')+' src="'+(demo?'assets/'+esc(v)+'.jpg':api+'?image='+esc(v))+'" alt="'+esc(alt)+'">':''
const section=(id,title,html,style='')=>'<section class="section '+style+'" id="'+id+'"><div class="wrap"><h2>'+esc(title)+'</h2>'+html+'</div></section>'
const btn=(i,date='')=>'<button class="btn btn-accent" data-id="'+i+'" data-date="'+esc(date)+'">Đăng ký</button>'
function render(d){
 if(!d){$('main').textContent='This site is being prepared.';return}
 const {courses,gallery,reviews,faq}=d
 const today=new Date().toLocaleDateString('sv-SE')
 const dates=d.schedule.filter(x=>demo||x.date>=today).sort((a,b)=>a.date.localeCompare(b.date))
 if(!demo)document.title=d.name+' · Huấn luyện viên lặn · '+d.location
 $('main').innerHTML=`
 ${demo?'<div class="demobar"><div class="wrap"><b>MY SITE / BẢN MẪU</b><span>John Doe là huấn luyện viên hư cấu. Nhận xét và lịch chỉ là ví dụ. Tin nhắn không được gửi.</span><button id="try">Thử tên của bạn</button><a style="color:white" href="../#contact">Đặt làm trang web ↗</a></div></div>':''}
 <header class="nav"><div class="wrap"><a class="brand" href="#top"><span class="person">${esc(d.name)}</span><em>·DIVE</em></a><nav>
 ${courses.length?'<a href="#courses">Khóa học</a>':''}${gallery.length?'<a href="#sites">Thư viện</a>':''}<a href="#about">Giới thiệu</a>${dates.length?'<a href="#schedule">Lịch học</a>':''}${reviews.length?'<a href="#reviews">Nhận xét</a>':''}${faq.length?'<a href="#faq">Hỏi đáp</a>':''}</nav><a class="btn btn-accent btn-nav" href="#book">Liên hệ</a></div></header>
 <section class="hero" id="top">${img(d.cover,d.location,'hero-bg')}<div class="wrap"><p class="who"><span class="person">${esc(d.name)}</span> · <span class="place">${esc(d.location)}</span></p>
 <h1>${esc(d.headline||'Lặn cùng tôi')}</h1><p class="sub">${esc(d.specialty)}</p><div class="hero-cta">${courses.length?'<a class="btn btn-sand" href="#courses">Xem khóa học</a>':''}<a class="btn btn-ghost" href="#book">Đặt câu hỏi</a></div></div></section>
 ${d.qualification?'<div class="creds"><div class="wrap"><span><i></i>'+esc(d.qualification)+'</span></div></div>':''}
 ${courses.length?section('courses','Khóa học và học phí','<div class="course-grid">'+courses.map((c,i)=>`<article class="course">${c.photo?'<figure>'+img(c.photo,c.title)+'<span class="tag">'+esc(c.duration)+'</span></figure>':esc(c.duration)}<div class="body"><h3>${esc(c.title)}</h3><p>${esc(c.description)}</p><p>${esc(c.included)}</p><div class="foot"><div class="price">${esc(c.price)}</div>${btn(i)}</div></div></article>`).join('')+'</div>'):''}
 <section class="section" id="about"><div class="wrap about-grid"><figure class="about-photo">${img(d.portrait,d.name)}</figure><div class="about-text"><h2>Xin chào, tôi là <span class="person">${esc(d.name)}</span></h2><p>${esc(d.bio)}</p><b class="place">${esc(d.location)}</b></div></div></section>
 ${gallery.length?section('sites','Dưới nước','<div class="site-grid">'+gallery.map(x=>'<article class="site">'+img(x.photo,x.title)+'<div><h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p></div></article>').join('')+'</div>','sites'):''}
 ${dates.length?section('schedule','Lịch khai giảng','<div class="filters">'+['Tất cả','Mới học','Đã có chứng chỉ'].map((x,i)=>'<button data-filter="'+i+'" aria-pressed="'+(x==='Tất cả')+'">'+x+'</button>').join('')+'</div><div class="sched">'+dates.map(x=>`<div class="slot" data-level="${esc(x.level)}"><div class="date">${new Date(x.date+'T12:00').toLocaleDateString('vi-VN',{day:'numeric',month:'short'})}<small>${esc(x.date.slice(0,4))}</small></div><div class="what"><b>${esc(x.course)}</b><span>${esc(x.details)}</span></div><span class="spots">${+x.places?esc(x.places)+' chỗ trống':'Đã đủ chỗ'}</span>${+x.places?btn(courses.findIndex(c=>c.title===x.course),x.date):''}</div>`).join('')+'</div>'):''}
 ${reviews.length?section('reviews','Nhận xét của học viên','<div class="review-grid">'+reviews.map(x=>'<article class="review"><p>'+esc(x.quote)+'</p><b>'+esc(x.student)+'</b></article>').join('')+'</div>','reviews'):''}
 ${faq.length?section('faq','Câu hỏi thường gặp','<div class="faq-list">'+faq.map(x=>'<details><summary>'+esc(x.question)+'</summary><p>'+esc(x.answer)+'</p></details>').join('')+'</div>'):''}
 ${section('book','Liên hệ huấn luyện viên',`<p class="lead">Kiểm tra nội dung rồi gửi qua ứng dụng bạn chọn. Chỗ chỉ được giữ sau khi có xác nhận.</p><div class="book-grid"><form class="book-form"><label class="field">Tên của bạn<input maxlength="120" autocomplete="name"></label><label class="field">Số người<input type=number min=1 value=1></label><label class="field full">Khóa học<select><option>Câu hỏi chung</option>${courses.map(c=>'<option>'+esc(c.title+' · '+c.price)+'</option>').join('')}</select></label><label class="field">Ngày mong muốn<input type=date></label><label class="field">Kinh nghiệm<input></label><label class="field full">Câu hỏi<textarea maxlength="1500"></textarea></label></form><div class="msg-preview"><h3>Tin nhắn của bạn</h3><pre></pre><div class="msg-actions">${demo||d.whatsapp?'<button class="btn btn-wa">WhatsApp</button>':''}${demo||d.telegram?'<button class="btn btn-tg">Telegram</button>':''}<button class="btn btn-ghost" id="copy">Sao chép tin nhắn</button></div><output role=status></output></div></div>`,'book')}
 <footer><div class="wrap">${esc(d.name)} ${demo?'<a href="../#contact">Đặt làm MY SITE ↗</a>':''}${d.privacy.startsWith('https://')?'<a href="'+esc(d.privacy)+'">Quyền riêng tư</a>':''}${d.pixel?'<button id="prefs">Cài đặt theo dõi</button>':''}</div></footer>`
 all('.filters button').forEach(b=>b.onclick=()=>{
 all('.filters button').forEach(v=>v.setAttribute('aria-pressed',String(b===v)))
 all('.slot').forEach(v=>v.hidden=b.dataset.filter!=="0"&&v.dataset.level!==["","Beginner","Certified"][b.dataset.filter])
 })
 const f=$('form'),update=()=>{$('pre').textContent='Xin chào '+$('.about-text .person').textContent+'!\n'+[...f.elements].map(x=>x.value.trim()?x.parentNode.firstChild.textContent+': '+x.value.trim():'').filter(Boolean).join('\n')}
 f.oninput=update;f.onsubmit=e=>e.preventDefault();update()
 all('[data-id]').forEach(b=>b.onclick=()=>{f.elements[2].selectedIndex=+b.dataset.id+1;f.elements[3].value=b.dataset.date;update();document.getElementById('book').scrollIntoView({block:'start'})})
 all('.msg-actions button').forEach(b=>b.onclick=async()=>{
 const msg=$('pre').textContent
 if(demo||b.id==='copy'){
 try{await navigator.clipboard.writeText(msg);$('output').textContent=demo?'Bản mẫu. Đã sao chép, chưa gửi.':'Đã sao chép.'}catch{$('output').textContent='Chọn và sao chép tin nhắn ở trên.'}
 return
 }
 const link=b.matches('.btn-wa')?'https://wa.me/'+d.whatsapp:'https://t.me/'+d.telegram
 window.open(link+'?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer')
 if(window.fbq&&allowed)fbq('track','Contact')
 })
 const panel=document.createElement('form')
panel.className='book-form'
panel.innerHTML='<label class="field full">Email hoặc ứng dụng nhắn tin<input required maxlength="200" name="reply"></label><input hidden name="trap" autocomplete="off"><button class="btn btn-sand field full">Gửi yêu cầu</button><output class="field full" role="status"></output>'
$('.msg-preview').append(panel)
panel.onsubmit=async e=>{
 e.preventDefault()
 const button=panel.querySelector('button'),out=panel.querySelector('output')
 if(!f.elements[0].value.trim()){out.textContent='Nhập tên của bạn ở trên.';f.elements[0].focus();return}
 if(!panel.elements.reply.value.trim()||!f.reportValidity())return
 if(demo){out.textContent='Bản mẫu. Yêu cầu chưa được gửi.';return}
 button.disabled=true
 try{
 const r=await fetch('/.netlify/functions/enquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:f.elements[0].value.trim(),message:$('pre').textContent,contact:panel.elements.reply.value.trim(),lang:window.code,honey:panel.elements.trap.value})})
 if(!r.ok||!(await r.json()).success)throw Error()
 out.textContent='Đã nhận yêu cầu.';panel.reset()
 }catch{out.textContent='Chưa xác nhận được yêu cầu. Vui lòng nhắn qua ứng dụng.'}finally{button.disabled=false}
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
 box.innerHTML='<h3>Cho phép Meta Pixel?</h3><p>Meta có thể dùng cookie và nhận thông tin về lượt xem trang và lượt nhấn liên hệ để đo hiệu quả quảng cáo. Bạn có thể thay đổi lựa chọn trong cài đặt theo dõi.</p><a>Chính sách riêng tư</a><p><button class="btn btn-accent">Cho phép</button> <button class="btn btn-accent">Từ chối</button></p>'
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
