// All dimensions in millimetres. Call with a report from solve().
export function letter(i) {
  return (i>=26?letter(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26)
}
const text=(x,y,s,size=3.5,anchor='start')=>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${s}</text>`
const path=(points,w)=>`<polyline points="${points.join(' ')}" stroke-width="${w}" fill="none" stroke="black"/>`
function drawing(report,indices,mirror,box,cy,zh) {
  const {width,height,patches}=report.input
  const scale=box/Math.max(width,height)
  const xy=([x,y])=>[95+(mirror?-1:1)*(x-width/2)*scale,cy+(y-height/2)*scale]
  const labels=[],owner=[]
  report.sections.forEach((s,i)=>s.order.forEach((id,k)=>{
    owner[id]=i
    labels[id]=letter(i)+(k+1)
  }))
  let svg='',small=false
  for(const i of indices) {
    const p=patches[i].map(xy)
    const [x,y]=[0,1].map(j=>p.reduce((s,v)=>s+v[j],0)/p.length)
    // Fit the entire label in a disc contained in this convex patch.
    const radius=Math.min(...p.map(([a,b],j)=>{
      const [c,d]=p[(j+1)%p.length]
      return Math.abs((c-a)*(y-b)-(d-b)*(x-a))/Math.hypot(c-a,d-b)
    }))
    const size=Math.min(4.6,1.7*radius/(labels[i].length+1))
    if(size<1.8) small=true
    svg+=`<polygon data-patch="${i}" points="${p.join(' ')}" fill="none" stroke="black" stroke-width="0.23"/>`
    svg+=text(x,y+size*.34,labels[i],size,'middle')
  }
  if(!mirror) for(const e of report.contacts) {
    if(owner[e.a]!==owner[e.b]) svg+=path(e.line.map(xy),.85)
  }
  if(small) svg+=text(95,mirror?176:100,zh?'细节过小，线条可能重叠，请先核对。':'Fine detail · lines may merge. Check before sewing.',3,'middle')
  return svg
}
function pageBodies(r,zh) {
  if(!r.minimum) return []
  const t=(en,cn)=>zh?cn:en
  const head=(title,num)=>text(5,8,'PatchQuire   /   '+title,5)+text(185,8,num+' / '+(1+r.minimum),3.5,'end')
  const foot=path([[5,191],[5,194],[55,194],[55,191]],.32)+text(58,195,'50 mm')+
    text(185,195,t('Print at 100% · Check the scale','按 100% 打印 · 核对比例尺'),3.3,'end')
  const name=i=>i<r.minimum?letter(i):'J-'+(1+i-r.minimum)
  let front=head(t('Front · Assembly key','正面 · 拼合顺序'),1)
  front+=text(5,15,t('Reduced view. Bold lines separate foundations. Join in the order below.',
    '缩略图。粗线为纸样分界，按下列顺序拼合。'))
  front+=drawing(r,r.input.patches.map((_,i)=>i),false,76,57,zh)
  front+=text(5,106,t('Assembly · J denotes a joined unit','拼合 · J 表示已拼成的单元'),4)
  if(!r.joins.length) front+=text(5,114,t('Single foundation','单张纸样'))
  r.joins.forEach(({left,right},j)=>{
    front+=text(5+61*Math.floor(j/21),112+3.65*(j%21),'J-'+(j+1)+' = '+name(left)+' + '+name(right),3.05)
  })
  return [front+foot,...r.sections.map((s,i)=>
    head(t('Mirrored foundation ','镜像纸样 ')+letter(i),i+2)+
    text(5,15,t('Start at 1. Add patches in order. Solid lines show finished edges. Add seam allowances separately.',
      '从 1 开始，按编号顺序添加布片。实线为完成线，需另加缝份。'),3.15)+
    drawing(r,s.order,true,150,96,zh)+
    text(5,184,t('Finished block · long side 150 mm · No seam allowance included',
      '成品拼块长边 150 毫米 · 未含缝份'),3.5)+foot)]
}
function wrap(body,n) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="190mm" height="${n*200}mm" viewBox="0 0 190 ${n*200}" font-family="sans-serif" fill="black">${body}</svg>`
}
export function sheets(report,zh=false) {
  return pageBodies(report,zh).map(body=>wrap(body,1))
}
export function guide(report,zh=false) {
  const bodies=pageBodies(report,zh)
  if(!bodies.length) throw Error('No foundation plan')
  return wrap(bodies.map((b,i)=>`<g transform="translate(0 ${i*200})">${b}</g>`).join(''),bodies.length)
}
