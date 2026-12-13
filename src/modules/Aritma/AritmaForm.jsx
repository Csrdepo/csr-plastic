import { formlar, mekanik, saatlik, bakim, cuval, dozajNedenleri, kontrolSaatleri } from './aritmaFormlari.js'
import './aritma.css'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
const evetHayir=['Evet','Hayır']
function Alan({ad,k,veri,yaz,secenek,tip='text',min,max,step}) {
 return <label className="aritma-alan"><span>{ad}</span>{secenek?<select value={veri[k]??''} onChange={e=>yaz(k,e.target.value)}><option value="">Seçiniz</option>{secenek.map(s=><option key={s}>{s}</option>)}</select>:tip==='textarea'?<textarea value={veri[k]??''} onChange={e=>yaz(k,e.target.value)}/>:<input type={tip} min={min} max={max} step={step} value={veri[k]??''} onChange={e=>yaz(k,e.target.value)}/>}</label>
}
export default function AritmaForm({tab,veri,yaz,vardiya,gun,operator,disabled,slotAcik=()=>true,saatler,azamiSure=24}) {
 const f=formlar.find(x=>x.id===tab), a=(k,ad,secenek,tip,min,max,step)=><Alan key={k} {...{k,ad,secenek,tip,min,max,step,veri,yaz}}/>, ev=(k,ad)=>a(k,ad,evetHayir), num=(k,ad,max)=>a(k,ad,undefined,'number',0,max,'any'), not=(k,ad)=>a(k,ad,undefined,'textarea')
 const grup=(ad,children)=><fieldset key={ad}><legend>{ad}</legend><div className="aritma-grid">{children}</div></fieldset>
 return <fieldset disabled={disabled} className="aritma-form">
 <FormBaslik no={f.no} ad={`Atıksu Arıtma Tesisi ${f.ad} Formu`}/>
 <p>Tarih: {gun} · Vardiya: {vardiya} · Operatör: {operator}</p>
 {tab==='mekanik'&&<>{mekanik.map(([ad,items],i)=>grup(ad,items.map((s,j)=>a(`m${i}_${j}`,s,['Sorunsuz (✓)','Arızalı']))))}{grup('Filtre Pres Basınç Kontrolü',[a('basinc','Basınç aralığı',['200 bar altında','200–250 bar','250–300 bar','300 bar üstünde']),a('basincDurum','Kontrol sonucu',['Sorunsuz (✓)','Arızalı']),a('bildirilen','Arızanın bildirildiği kişi'),not('aciklama','Açıklama / üst yetkiliye bilgi verildi mi?')])}<p>Form notu: Basınç için belgede 250 bar üzeri belirtilmiştir. Uygulama ekipman çalıştırma talimatı vermez; arıza halinde yetkili bakım prosedürüne başvurunuz.</p></>}
 {tab==='saatlik'&&<>{!vardiya?<p>Kontrol satırlarını görmek için vardiya seçiniz.</p>:<div className="aritma-scroll"><table><thead><tr><th rowSpan="2" scope="col">2 Saatlik Kontrol</th>{saatlik.map(([ad,items])=><th key={ad} colSpan={items.length} scope="colgroup">{ad}</th>)}</tr><tr>{saatlik.flatMap(([ad,items])=>items.map(s=><th scope="col" key={ad+s}>{s}</th>))}</tr></thead><tbody>{(saatler??kontrolSaatleri(vardiya)).map(s=><tr key={s}><th scope="row">{s}</th>{saatlik.flatMap(([ad,items],i)=>items.map((x,j)=>{const k=`${s}_${i}_${j}`;return <td key={k}><input disabled={disabled || !slotAcik(s)} aria-label={`${s} ${ad} ${x}`} value={veri[k]??''} onChange={e=>yaz(k,e.target.value)}/></td>}))}</tr>)}</tbody></table></div>}{grup('Vardiya notları',[not('not','Notlar')])}</>}
 {tab==='teslim'&&<>
 {grup('Çalışma bilgileri',[num('sure','Arıtma tesisi çalışma süresi (saat)',azamiSure),num('debi','Ortalama debi (m³/saat)')])}
 {grup('Çuval değişimi (%90 doluluk notu)',[ev('cuval','Çuval değişimi yapıldı mı?'),...(veri.cuval==='Evet'?cuval.map((s,i)=>a('cuval'+i,s+' (adet)',undefined,'number',0,undefined,1)):[])])}
 {grup('Statik elek',[ev('kacak','Su kaçağı oldu mu?'),...(veri.kacak==='Evet'?[a('kacakDurum','Kaçak durumu',['Nadir','Ara Sıra','Sık','Sürekli'])]:[])])}
 {grup('Dozaj ayarları',[ev('dozaj','Belirlenen dozajlar dışına çıkıldı mı?'),...(veri.dozaj==='Evet'?dozajNedenleri.map((s,i)=><label key={s}><input type="checkbox" checked={!!veri['neden'+i]} onChange={e=>yaz('neden'+i,e.target.checked)}/>{s}</label>):[]),...(veri.dozaj==='Evet'?[not('dozajNot','Sebep açıklaması')]:[])])}
 <p>Belgedeki referans: PACS 100 mg/L (dozaj tablosuna göre); Poli %15–%20 ve Klor %10–%20 (0–50 m³/saat). Bunlar yalnız kaynak form notlarıdır.</p>
 {grup('Poli ve flok',[a('poli','Poli kıvamı',['Sulu','Normal','İdeal','Katı']),a('flok','Floklar',['Küçük','Orta','İdeal','Büyük'])])}
 {grup('İmhof testi sonuçları',[num('imhofTank','5. Reaksiyon Tankı (ml)'),num('imhofLamella','Lamella çıkışı (ml)')])}
 {grup('Filtre presler',[ev('pres','Filtre presler açıldı mı?'),...(veri.pres==='Evet'?[num('nem','Nem (%)',100),a('camurKivam','Çamur kıvamı',['Sulu','Cıvık Çamur','Katı','Süper Katı']),not('lab','Laboratuvar sonucu')]:[])])}
 {grup('Çamur çekimi',[ev('camur','Çamur çekimi yapıldı mı?'),...(veri.camur==='Evet'?[num('camurYuzde','Çekim miktarı (%)',100)]:[])])}
 {grup('Çöktürme havuzları bypass',[ev('bypass','Bypass yapıldı mı?'),...(veri.bypass==='Evet'?[a('bypassSure','Bypass süresi',['15 dk.','30 dk.','45 dk.','60 dk.']),not('tank','Tank numaraları (Lamella: L, Yağ tutucu: Y)')]:[])])}</>}
 {tab==='bakim'&&<>{bakim.map((s,i)=>grup(s,[a('bakim'+i,'Durum',['Yapıldı','Yapılmadı']),not('bakimNot'+i,'Açıklama')]))}</>}
 </fieldset>
}
