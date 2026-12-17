window.code="ru";window.languages=["en", "ru", "vn"];
const courses=[
 ['Discover Scuba Diving','€65','1 день','Попробуйте дышать под водой рядом с инструктором. Начнём на мелководье, затем отправимся к рифу.','Инструктаж, снаряжение и два погружения','lesson'],
 ['Open Water Diver','€390','4 дня','В небольшой группе научитесь планировать погружения, управлять плавучестью, общаться под водой и работать в паре.','Теория, занятия в закрытой воде и четыре погружения в открытой воде','turtle'],
 ['Advanced Open Water','€320','2 дня','Отработайте навигацию и контроль глубины, затем выберите ещё три тематических погружения.','Пять учебных погружений','deep'],
 ['Рифы и затонувшие корабли','€55','1 день','Для сертифицированных дайверов. Выбираем места с учётом вашего опыта и состояния моря.','Два погружения с гидом','wreck']
].map(([title,price,duration,description,included,photo])=>({title,price,duration,description,included,photo}))
window.example={name:'John Doe',location:'Хургада, Красное море',cover:'hero',portrait:'portrait',headline:'Первый вдох под водой. В вашем темпе.',specialty:'Индивидуально и в группах до четырёх человек. От первого рифа до первого затонувшего корабля.',qualification:'PADI MSDT · Deep, Wreck, Nitrox · английский и русский',bio:'Я преподаю на Красном море 12 лет. За плечами 2400 погружений, а больше всего я по-прежнему люблю момент, когда ученик впервые переводит взгляд с меня на рыб.',courses,
schedule:[9,12,16,19,23,26].map((day,i)=>{const j=[0,1,3,2,0,1][i];return {date:'2027-01-'+String(day).padStart(2,'0'),course:courses[j].title,level:j<2?"Beginner":"Certified",details:courses[j].duration+' · Встреча в марине в 08:30',places:String([3,1,4,2,4,4][i])}}),
gallery:[{title:'Домашний риф',description:'Неглубокие коралловые сады, куда приплывают черепахи.',photo:'turtle'},{title:'Затонувший корабль у острова',description:'Корпус корабля на фоне синевы.',photo:'wreck'},{title:'Стена',description:'Вертикальная стена рифа для опытных дайверов.',photo:'deep'}],
reviews:[{student:'Mia · Первое погружение',quote:'Мы оставались на мелководье, пока я не почувствовала себя уверенно. А потом мимо проплыла черепаха.'},{student:'Sam · Open Water',quote:'Нас было четверо. Времени на практику хватало, каждое погружение мы потом обсуждали.'},{student:'Jo · С гидом',quote:'После шестилетнего перерыва мы начали с повторения навыков, а закончили на рифе.'}],
faq:[{question:'Как забронировать место?',answer:'Выберите дату, укажите опыт и отправьте сообщение. Обсудим детали вместе.'},{question:'Можно прийти без напарника?',answer:'Да. Уточните, есть ли группа вашего уровня или индивидуальное занятие.'},{question:'Что будет, если изменится погода?',answer:'Я свяжусь с вами, чтобы выбрать другое место или дату.'}],privacy:'',pixel:''}
function customise(update){
 const box=document.createElement('dialog');document.body.append(box)
 box.setAttribute('aria-labelledby','tryTitle')
 box.style.maxHeight='90dvh'
 box.innerHTML='<form method="dialog"><h3 id="tryTitle" style="padding-right:34px">Примерьте сайт на себя</h3><label>Инструктор<input value="John Doe"></label><label>Город<input value="Хургада, Красное море"></label><label>Цвет<select><option>Глубина</option><option>Лагуна</option><option>Закат</option></select></label><button class="btn btn-accent">Посмотреть</button> <button type="reset" class="btn btn-sand">Сбросить</button> <button type="button" class="dismiss" style="color:#052638;background:transparent;border:0;text-decoration:underline;cursor:pointer;font:inherit;min-height:44px">Отмена</button><button type="button" class="dismiss" aria-label="Закрыть без сохранения" style="position:absolute;right:9px;top:8px;width:44px;height:44px;border:0;background:transparent;font:28px system-ui;color:#052638;cursor:pointer">×</button></form>'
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
