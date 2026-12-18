export const fields=['name','location','qualification','specialty','headline','bio','cover','portrait','whatsapp','telegram','pixel','privacy']
export const lists={
 courses:['title','price','duration','description','included','photo'],
 schedule:['course','date','details','places','level'],
 gallery:['title','description','photo'],
 reviews:['student','quote'],faq:['question','answer']
}
export const photo=k=>['photo','cover','portrait'].includes(k)
export const empty=()=>Object.fromEntries([...fields.map(k=>[k,'']),...Object.keys(lists).map(k=>[k,[]])])
export function valid(d){
 const str=v=>typeof v==='string'&&v.length<=2000
 const check=(o,keys)=>o&&Object.keys(o).length===keys.length&&keys.every(k=>str(o[k])&&(!photo(k)||!o[k]||/^[a-f0-9]{64}$/.test(o[k])))
 return d&&Object.keys(d).length===fields.length+5&&fields.every(k=>str(d[k]))&&
 ['cover','portrait'].every(k=>!d[k]||/^[a-f0-9]{64}$/.test(d[k]))&&
 Object.entries(lists).every(([k,keys])=>Array.isArray(d[k])&&d[k].length<=50&&d[k].every(o=>check(o,keys)&&o[keys[0]].trim()))&&
 d.name.trim()&&d.location.trim()&&(d.whatsapp||d.telegram)&&
 (!d.whatsapp||/^[1-9]\d{6,14}$/.test(d.whatsapp))&&(!d.telegram||/^[a-z]\w{4,31}$/i.test(d.telegram))&&
 (!d.pixel||(/^\d{5,20}$/.test(d.pixel)&&/^https:\/\/[^\s]+$/.test(d.privacy)))&&
 new Set(d.courses.map(c=>c.title)).size===d.courses.length&&d.courses.every(c=>c.price.trim())&&
 d.schedule.every(s=>d.courses.some(c=>c.title===s.course)&&['Beginner','Certified'].includes(s.level)&&/^\d{4}-\d\d-\d\d$/.test(s.date)&&/^\d{1,3}$/.test(s.places))
}
