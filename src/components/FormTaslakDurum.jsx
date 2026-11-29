export default function FormTaslakDurum({taslak}) {
 if(!taslak.active)return null
 return <div role="status" style={{padding:'12px 15px',marginBottom:14,border:'1px solid #bed9c5',borderRadius:10,background:'#eff8f0',color:'#16552f',fontSize:14,lineHeight:1.5}}><strong>OTOMATİK TASLAK</strong> · {taslak.status}</div>
}
