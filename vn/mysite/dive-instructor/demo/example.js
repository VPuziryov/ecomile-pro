window.code="vn";window.languages=["en", "ru", "vn"];
const courses=[
 ['Discover Scuba Diving','€65','1 ngày','Thử thở dưới nước bên cạnh huấn luyện viên. Bắt đầu ở vùng nước nông rồi khám phá rạn san hô.','Hướng dẫn, thiết bị và hai lần lặn','lesson'],
 ['Open Water Diver','€390','4 ngày','Học lập kế hoạch lặn, kiểm soát độ nổi, giao tiếp và phối hợp với bạn lặn trong nhóm nhỏ.','Lý thuyết, thực hành trong vùng nước giới hạn và bốn lần lặn ngoài biển','turtle'],
 ['Advanced Open Water','€320','2 ngày','Luyện định hướng và kiểm soát độ sâu, sau đó chọn thêm ba buổi lặn chuyên đề.','Năm lần lặn huấn luyện','deep'],
 ['Lặn ngắm san hô và xác tàu','€55','1 ngày','Dành cho thợ lặn có chứng chỉ. Chúng ta cùng chọn điểm lặn theo kinh nghiệm của bạn và điều kiện biển.','Hai lần lặn có hướng dẫn','wreck']
].map(([title,price,duration,description,included,photo])=>({title,price,duration,description,included,photo}))
window.example={name:'John Doe',location:'Hurghada, Biển Đỏ',cover:'hero',portrait:'portrait',headline:'Hơi thở đầu tiên dưới nước. Theo nhịp của bạn.',specialty:'Học riêng hoặc theo nhóm tối đa bốn người. Từ rạn san hô đầu tiên đến chuyến khám phá xác tàu đầu tiên.',qualification:'PADI MSDT · Deep, Wreck, Nitrox · tiếng Anh và tiếng Nga',bio:'Tôi đã dạy lặn ở Biển Đỏ 12 năm. Sau 2.400 lần lặn, tôi vẫn thích nhất khoảnh khắc học viên lần đầu rời mắt khỏi tôi để ngắm cá.',courses,
schedule:[9,12,16,19,23,26].map((day,i)=>{const j=[0,1,3,2,0,1][i];return {date:'2027-01-'+String(day).padStart(2,'0'),course:courses[j].title,level:j<2?"Beginner":"Certified",details:courses[j].duration+' · Gặp ở bến thuyền lúc 08:30',places:String([3,1,4,2,4,4][i])}}),
gallery:[{title:'Rạn san hô gần bờ',description:'Vườn san hô nước nông nơi rùa biển thường ghé qua.',photo:'turtle'},{title:'Xác tàu gần đảo',description:'Thân tàu chìm giữa làn nước xanh.',photo:'wreck'},{title:'Vách đá',description:'Vách san hô dựng đứng dành cho người lặn có kinh nghiệm.',photo:'deep'}],
reviews:[{student:'Mia · Lần lặn đầu tiên',quote:'Chúng tôi ở vùng nước nông cho đến khi tôi thấy sẵn sàng. Rồi một con rùa bơi ngang qua.'},{student:'Sam · Open Water',quote:'Nhóm chỉ có bốn người, đủ thời gian thực hành và cùng rút kinh nghiệm sau mỗi lần lặn.'},{student:'Jo · Lặn có hướng dẫn',quote:'Tôi đã ngừng lặn sáu năm. Chúng tôi ôn lại kỹ năng rồi kết thúc buổi lặn ở rạn san hô.'}],
faq:[{question:'Làm sao để giữ chỗ?',answer:'Chọn ngày, ghi kinh nghiệm và gửi tin nhắn. Chúng ta sẽ cùng xác nhận chi tiết.'},{question:'Tôi có thể đăng ký một mình không?',answer:'Có. Hãy hỏi về nhóm cùng trình độ hoặc buổi học riêng.'},{question:'Nếu thời tiết thay đổi thì sao?',answer:'Tôi sẽ liên hệ để trao đổi về điểm lặn khác hoặc đổi ngày.'}],privacy:'',pixel:''}
function customise(update){
 const box=document.createElement('dialog');document.body.append(box)
 box.setAttribute('aria-labelledby','tryTitle')
 box.style.maxHeight='90dvh'
 box.innerHTML='<form method="dialog"><h3 id="tryTitle" style="padding-right:34px">Thử thông tin của bạn</h3><label>Huấn luyện viên<input value="John Doe"></label><label>Địa điểm<input value="Hurghada, Biển Đỏ"></label><label>Màu sắc<select><option>Xanh biển</option><option>Đầm phá</option><option>Hoàng hôn</option></select></label><button class="btn btn-accent">Xem trước</button> <button type="reset" class="btn btn-sand">Đặt lại</button> <button type="button" class="dismiss" style="color:#052638;background:transparent;border:0;text-decoration:underline;cursor:pointer;font:inherit;min-height:44px">Hủy</button><button type="button" class="dismiss" aria-label="Đóng mà không lưu" style="position:absolute;right:9px;top:8px;width:44px;height:44px;border:0;background:transparent;font:28px system-ui;color:#052638;cursor:pointer">×</button></form>'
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
