// Only persisted approved form rendered by the caller. No PDF storage.
export function yazdir(source) {
 if (!source) throw new Error('Yazdırılacak kayıt bulunamadı.')
 const w=window.open('', '_blank', 'width=1100,height=800')
 if (!w) throw new Error('Yazdırma penceresine izin veriniz.')
 const doc=w.document
 doc.title='CSR Arıtma – Onaylı kayıt'
 const copy=source.cloneNode(true)
 const original=source.querySelectorAll('input,select,textarea')
 copy.querySelectorAll('input,select,textarea').forEach((el,i)=>{
  const input=original[i], span=document.createElement('span')
  span.textContent=input.type==='checkbox'?(input.checked?'Evet':'Hayır'):(input.value||'—')
  span.className='deger';el.replaceWith(span)
 })
 const css=doc.createElement('style');css.textContent=`@page{size:A4 landscape;margin:10mm}body{font:11px Arial,sans-serif;color:#111;background:white}fieldset{border:1px solid #777;margin:6px 0;padding:5px;min-width:0;break-inside:avoid}legend{font-weight:bold}label{display:inline-flex;flex-direction:column;vertical-align:top;margin:4px;min-width:120px}.deger{white-space:pre-wrap;overflow-wrap:anywhere;border-bottom:1px solid #aaa;padding:3px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8px}td,th{border:1px solid #777;padding:2px;overflow-wrap:anywhere}td .deger{border:0;padding:0}h3{font-size:15px}thead{display:table-header-group}tr{break-inside:avoid}.aritma-scroll{overflow:visible}`;doc.head.append(css)
 doc.body.append(doc.importNode(copy,true));w.focus();w.print()
}
