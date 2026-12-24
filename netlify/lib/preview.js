// Public sandbox never reads paid originals, even if they exist in test storage.
function sample(f,title='PPS v1.0'){
 const lang=(f.file.includes('-RU.')||f.file.includes('_RU_'))?'RU':'EN'
 if(f.file.endsWith('.html'))return Buffer.from('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>PPS Preview</title><body style="font:20px system-ui;color:#003455;text-align:center"><h1>PPS · '+lang+'</h1>'+(lang==='RU'?'Тестовая выдача. Полная версия доступна после покупки.':'Test delivery. Full edition available after purchase.'))
 const stream='BT /F1 18 Tf 40 720 Td ('+title+' / '+lang+' / TEST PDF) Tj ET'
 const parts=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream']
 let pdf='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n'
 parts.forEach((s,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+s+'\nendobj\n'})
 return Buffer.from(pdf+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n')
}
module.exports=sample
