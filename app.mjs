import {solve} from './engine.mjs'
import {star,steps,wind} from './examples.mjs'
import {guide,sheets,letter} from './guide.mjs'

const $ = id => document.getElementById(id)
const examples = {star,steps,wind}
let report = solve(star)
let zh = false
let map = false, selectedEdge = 0
const t = (en,cn) => zh ? cn : en

// A two-tone print for the points of the star, with a linen ground.
const fabrics = ['#176160','#ce5c35','#edb458','#8caea1','#26465a','#e4ccaf','#ac4833']
function fabric(i) {
  if(!report.minimum) return report.blocked.includes(i) ? '#ce6846' : '#d7d6ca'
  if(map) return '#e2decf'
  if($('example').value !== 'star') return fabrics[i % fabrics.length]
  if(i === 0) return '#bd4f32'
  if(i < 5) return '#f6e0b0'
  return i%3 === 2 ? '#f8edda' : i%3 === 1 ? '#1b5959' : '#337777'
}

function draw() {
  const {width,height,patches} = report.input
  const scale = 480 / Math.max(width,height)
  const xy = ([x,y]) => [x*scale,y*scale]
  const names = patches.map((_,i) => 'P'+i)
  const owners = []
  if(!map) report.sections.forEach(({order},j) => order.forEach((id,k) => {
    names[id] = letter(j)+(k+1)
    owners[id] = j
  }))
  let svg = `<defs>
    <pattern id="weave" patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(15)">
      <path d="M0 1h4 M1 0v4" stroke="#fff" stroke-opacity=".11"/>
      <path d="M0 3h4 M3 0v4" stroke="#342d20" stroke-opacity=".08"/>
    </pattern>
    <pattern id="printDot" patternUnits="userSpaceOnUse" width="18" height="18">
      <path d="M6 9h6m-3-3v6" stroke="#f7d9b3" stroke-width="1.3" opacity=".45"/>
    </pattern>
  </defs>`
  let labels = ''
  patches.forEach((poly,i) => {
    const p = poly.map(xy)
    svg += `<polygon points="${p.join(' ')}" fill="${fabric(i)}"><title>${names[i]} · P${i}</title></polygon>`
    if(!map && $('example').value === 'star' && i === 0)
      svg += `<path d="M${p.join('L')}Z" fill="url(#printDot)"/>`
    const [x,y] = [0,1].map(j => p.reduce((sum,v) => sum+v[j],0)/p.length)
    const radius = Math.min(...p.map(([a,b],k) => {
      const [c,d] = p[(k+1)%p.length]
      return Math.abs((c-a)*(y-b)-(d-b)*(x-a))/Math.hypot(c-a,d-b)
    }))
    const r = Math.min(18,radius*.82)
    const font = Math.min(15,r*1.65/names[i].length)
    labels += `<g transform="translate(${x} ${y})">
      <circle r="${r}" fill="#fffdf4" stroke="#253634" stroke-opacity=".4" stroke-width="${r/20}"/>
      <text y="${font*.35}" font-size="${font}" text-anchor="middle" font-weight="650" fill="#202e2b">${names[i]}</text>
    </g>`
  })
  svg += `<rect width="${width*scale}" height="${height*scale}" fill="url(#weave)" stroke="#233330" stroke-width="2"/>`
  const counts = {always:0,sometimes:0,never:0}
  for(const {a,b,line,status} of report.contacts) {
    const d = line.map(xy).join('L')
    const type = map ? status : owners[a] === owners[b] ? 'never' : 'join'
    const weight = {join:4,always:5,sometimes:3.5}[type] || 1.3
    const colour = {always:'#9c4021',sometimes:'#593572'}[type] || '#192e2b'
    if(weight>2) svg += `<path d="M${d}" stroke="#fffdf4" stroke-width="${weight+2}"/>`
    svg += `<path d="M${d}" stroke="${colour}" stroke-width="${weight}" ${type==='sometimes'?'stroke-dasharray="7 4"':''}/>`
    if(report.minimum) counts[status]++
  }
  if(map && report.contacts.length) {
    const [[a,b],[c,d]]=report.contacts[selectedEdge].line.map(xy)
    svg+='<circle cx="'+(a+c)/2+'" cy="'+(b+d)/2+'" r="8" fill="#ffca63" stroke="#192e2b" stroke-width="3"/>'
  }
  const quilt = $('quilt')
  quilt.setAttribute('viewBox',`0 0 ${width*scale} ${height*scale}`)
  quilt.setAttribute('aria-label',$('title').textContent+' · '+$(map?'contacts':'sections').textContent)
  quilt.innerHTML = svg+labels
  $('sections').setAttribute('aria-pressed',!map)
  $('contacts').setAttribute('aria-pressed',map)
  $('contacts').disabled = !report.minimum
  if(!report.minimum) {
    $('legend').textContent = t('Rust marks the group with no full seam.','红褐色标出缺少贯通缝线的部分。')
    return
  }
  const keys = map ? [
    ['always',t('Always','必需')],['sometimes',t('Sometimes','有时')],['never',t('Never','从不')]
  ] : [['join',t('Section join','组间拼合')],['never',t('Patch seam','组内缝线')]]
  $('legend').innerHTML = keys.map(([key,label]) =>
    `<span><i class="sample ${key}"></i>${label}${map?' · '+counts[key]:''}</span>`
  ).join('')
}

function assembly() {
  const coords = line => line.map(p => '('+p.join(', ')+')').join(' → ')
  const node = i => i < report.minimum ? letter(i) : 'J-'+(i-report.minimum+1)
  let html = ''
  if(map) {
    const names = {always:t('Always','必需'),sometimes:t('Sometimes','有时'),never:t('Never','从不')}
    if(report.contacts.length) {
      const choices=report.contacts.map(({a,b,status},i)=>
        `<option value="${i}" ${i===selectedEdge?'selected':''}>P${a} + P${b} · ${names[status]}</option>`).join('')
      const c=report.contacts[selectedEdge]
      html+=`<div class="compare"><label for="edge">${t('Compare the marked seam','比较标记的接缝')}</label>
        <select id="edge">${choices}</select>
        <p>${t('Open an optimal plan with these neighbours in the same or separate sections.','查看使这两片同组或分组的最优方案。')}</p>
        <button class="outline" id="together" ${c.sameRank?'':'disabled'}>${t('Keep together','同组')}</button>
        <button class="outline" id="apart" ${c.crossRank?'':'disabled'}>${t('Separate','分组')}</button></div>`
    }
    html += `<p>${t('P numbers are JSON patch indices. The map compares section boundaries across all optimal plans.',
      'P 代表 JSON 中的布片编号。此图比较所有最优方案中的分组边界。')}</p>
      <details><summary>${t('Shared edges','共用边')} (${report.contacts.length})</summary>`
    for(const c of report.contacts)
      html += `<p>P${c.a} + P${c.b} · ${names[c.status]} · ${coords(c.line)}</p>`
    html += '</details>'
  }
  report.sections.forEach(({order,seams},i) => {
    const seq = order.map((_,j) => letter(i)+(j+1))
    html += `<details><summary><b>${letter(i)}</b><span>${seq.join(' → ')}</span></summary>`
    order.forEach((id,j) => {
      const action = j === 0 ? t('Base','起始片') : t('Sew','缝合')+' '+coords(seams[j-1])
      html += `<p>${seq[j]} (P${id}) · ${action}</p>`
    })
    html += '</details>'
  })
  if(report.joins.length) html += `<h3 class="eyebrow">${t('Join sections','拼合各组')}</h3>`
  report.joins.forEach(({left,right,line},i) => {
    html += `<details><summary><b>J-${i+1}</b><span>${node(left)} + ${node(right)}</span></summary>
      <p>${t('Join along','沿线拼合')} ${coords(line)}</p></details>`
  })
  $('assembly').innerHTML = html
  if(map && report.contacts.length) {
    $('edge').onchange = () => {
      selectedEdge = Number($('edge').value)
      draw()
      assembly()
      $('edge').focus({preventScroll:true})
    }
    const show = rank => {
      map = false
      choose(rank)
      $('sections').focus()
      $('sections').scrollIntoView({block:'center'})
    }
    $('together').onclick = () => show(report.contacts[selectedEdge].sameRank)
    $('apart').onclick = () => show(report.contacts[selectedEdge].crossRank)
  }
}

function render() {
  const {input,minimum,greedy,count,rank,blocked} = report
  if(!minimum) map = false
  $('title').textContent = $('example').selectedOptions[0].textContent
  const n = input.patches.length
  $('dimensions').textContent = t(n+(n===1?' patch':' patches'),n+' 片')+'  ·  '+input.width+' × '+input.height+t(' units',' 单位')
  $('cap').value = input.cap
  $('less').disabled = !$('editor').hidden || input.cap===1
  $('more').disabled = !$('editor').hidden || input.cap===64
  $('minimum').textContent = minimum ?? '—'
  $('greedy').textContent = greedy ?? '—'
  $('count').textContent = BigInt(count).toLocaleString(zh?'zh-CN':'en-AU')
  $('count').classList.toggle('long',count.length>6)
  const diff = greedy-minimum
  $('benefit').textContent = !minimum ? t('No full-seam plan','无法用贯通直缝拼合')
    : diff ? t(diff+' fewer '+(diff===1?'section':'sections')+' than a balanced split.', '比均衡分割少 '+diff+' 组。')
    : t('Balanced splitting also reaches the minimum.','均衡分割也达到了最少组数。')
  $('rank').value = rank
  $('rank').style.width = Math.max(9,Math.min(16,rank.length+2))+'ch'
  $('rankError').textContent = ''
  $('prev').disabled = rank==='1'
  $('next').disabled = rank===count
  $('plan').hidden = $('guide').disabled = $('print').disabled = !minimum
  $('blocked').hidden = !!minimum
  $('blocked').innerHTML = !minimum ? `<h2>${t('Blocked group','无法分割')}</h2>
    <p>${blocked.map(i => 'P'+i).join(', ')}</p>
    ${t('Any straight split through this group would cut a patch. Changing capacity cannot fix it. Edit the design or try another block.',
      '任何贯通此区域的直线都会切开布片。更改每组上限无效，请修改图案或选择其他示例。')}` : ''
  document.querySelector('.note').hidden = !minimum
  $('status').textContent = $('benefit').textContent+(minimum?t(' Plan ',' 方案 ')+rank:'')
  draw()
  assembly()
}

function calculate(input,example,rank='1') {
  try {
    report = solve(input,rank)
    selectedEdge = 0
  } catch(error) {
    $('cap').value = report.input.cap
    $('error').textContent = error.message === 'INVALID: cap'
      ? t('Enter a whole number from 1 to 64. Previous limit retained.','请输入 1 到 64 之间的整数。已保留原上限。')
      : t('Previous block retained. ','已保留原图案。')+error.message
    return
  }
  $('error').textContent = ''
  if(example === 'custom') {
    examples.custom = report.input
    const custom = $('example').querySelector('[value=custom]')
    custom.disabled = custom.hidden = false
  }
  $('example').value = example
  if($('editor').hidden) render()
  else edit(false)
}
$('example').onchange = () => {
  const choice = $('example').value
  calculate(examples[choice],choice)
}
const capacity = cap => calculate({...report.input,cap},$('example').value)
$('cap').onchange = () => capacity($('cap').valueAsNumber)
$('cap').onkeydown = e => { if(e.key === 'Enter') $('cap').blur() }
$('less').onclick = () => capacity(report.input.cap-1)
$('more').onclick = () => capacity(report.input.cap+1)
function choose(rank) {
  try {
    report = solve(report.input,rank)
  } catch {
    $('rank').value = report.rank
    $('rankError').textContent = t('Enter a plan number from 1 to ','请输入方案编号，范围为 1 至 ')+report.count
    return
  }
  render()
}
$('choose').onsubmit = e => { e.preventDefault(); choose($('rank').value.trim()) }
$('prev').onclick = () => choose(String(BigInt(report.rank)-1n))
$('next').onclick = () => choose(String(BigInt(report.rank)+1n))
$('sections').onclick = () => { map=false; draw(); assembly() }
$('contacts').onclick = () => { map=true; draw(); assembly() }

function edit(open) {
  $('editor').hidden = !open
  document.querySelector('.workspace').inert = open
  $('edit').setAttribute('aria-expanded',open)
  $('error').textContent = ''
  for(const id of ['example','cap','less','more','edit']) $(id).disabled = open
  if(open) {
    const {width,height,cap,patches} = report.input
    $('json').value = `{
  "width": ${width},
  "height": ${height},
  "cap": ${cap},
  "patches": [
    ${patches.map(p => JSON.stringify(p)).join(',\n    ')}
  ]
}`
    $('json').focus()
  } else {
    render()
    $('edit').focus()
  }
}
$('edit').onclick = () => edit(true)
$('cancel').onclick = () => edit(false)
$('apply').onclick = () => {
  let input
  try { input = JSON.parse($('json').value) }
  catch {
    $('error').textContent = t('Invalid JSON. Check quotes, commas and brackets.','JSON 格式错误，请检查引号、逗号和括号。')
    return
  }
  // Only geometry and rank are read from saved reports. All results are recomputed.
  if(input && Object.hasOwn(input,'input') && Object.hasOwn(input,'rank'))
    calculate(input.input,'custom',input.rank)
  else calculate(input,'custom')
}
$('help').onclick = () => $('info').showModal()
$('close').onclick = () => $('info').close()
$('language').onclick = () => {
  zh = !zh
  document.documentElement.lang = zh?'zh-CN':'en'
  document.title = 'PatchQuire · '+t('Foundation paper piecing','纸样拼布规划')
  $('language').textContent = t('中文','English')
  $('language').lang = zh?'en':'zh-CN'
  document.querySelectorAll('[data-zh]').forEach(el => {
    el.dataset.en ??= el.textContent
    el.textContent = t(el.dataset.en,el.dataset.zh)
  })
  document.querySelectorAll('[data-label]').forEach(el => {
    el.dataset.en ??= el.getAttribute('aria-label')
    el.setAttribute('aria-label',t(el.dataset.en,el.dataset.label))
  })
  render()
}
function download(text,type,ext) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text],{type}))
  a.download = 'patchquire-'+$('example').value+'-'+report.rank+'.'+ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href),30000)
}
$('report').onclick = () => download(JSON.stringify(report,null,2),'application/json','json')
$('guide').onclick = () => download(guide(report,zh),'image/svg+xml','svg')
window.onbeforeprint = () => { $('paper').innerHTML = sheets(report,zh).join('') }
window.onafterprint = () => { $('paper').replaceChildren() }
$('print').onclick = () => window.print()
render()
