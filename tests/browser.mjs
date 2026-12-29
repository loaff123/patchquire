import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {verify} from '../cli.mjs'
import {star,steps,wind} from '../examples.mjs'

const root=resolve(process.env.STATIC_ROOT||'.')
import {guide} from "../guide.mjs"
const files={"guide.mjs":"text/javascript",'index.html':'text/html','style.css':'text/css','app.mjs':'text/javascript',
  'examples.mjs':'text/javascript','engine.mjs':'text/javascript','LICENSE':'text/plain'}
const dir=resolve(process.env.CAPTURE||'dist/shots')
mkdirSync(dir,{recursive:true})
const disk=f=>readFileSync(resolve(root,f))
let server,url=process.argv[2]
if(!url) {
  server=createServer((req,res)=>{
    const file=req.url.slice('/patchquire/'.length)||'index.html'
    if(!req.url.startsWith('/patchquire/') || !Object.hasOwn(files,file))
      return res.writeHead(404).end()
    res.writeHead(200,{'content-type':files[file]+';charset=utf-8'})
    res.end(disk(file))
  })
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  url='http://127.0.0.1:'+server.address().port+'/patchquire/'
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
console.log('Chromium',browser.version(),process.argv[2]||'local /patchquire/')
try {
 for(const width of [1280,390,320]){
  const page=await browser.newPage({viewport:{width,height:width===1280?960:850},
    isMobile:width<500,hasTouch:width<500,acceptDownloads:true})
  page.setDefaultTimeout(8000)
  const errors=[],seen=new Set(),checks=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(['warning','error'].includes(m.type())) errors.push(m.text())})
  page.on('requestfailed',r=>{if(!r.url().endsWith('/LICENSE')) errors.push(r.url())})
  page.on('response',r=>{
    if(!r.url().startsWith(url)||!r.ok()) errors.push([r.url(),r.status()])
    const f=r.url().slice(url.length)||'index.html'
    seen.add(f)
    if(f!=='LICENSE') checks.push(r.body().then(b=>b.equals(disk(f))).catch(()=>false))
  })
  const el=s=>page.locator('#'+s)
  const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
  async function download(button){
    const next=page.waitForEvent('download')
    await button.click()
    return await next
  }
  async function scan(){
    const v=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,4)]))
    assert.deepEqual(v,[])
    await fit()
  }
  await page.goto(url)
  assert.deepEqual(errors,[])
  const read=id=>el(id).textContent()
  const digits=async()=> (await read('count')).replace(/\D/g,'')
  assert.equal(await digits(),'704512')
  assert.ok((await Promise.all(checks)).every(Boolean))
  await page.reload()
  await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core')})
  async function save(label,input,rank='1'){
    const path=dir+'/'+width+'-'+label+'.json'
    await (await download(el('report'))).saveAs(path)
    const data=JSON.parse(readFileSync(path))
    assert.deepEqual(data.input,input)
    assert.equal(data.rank,rank)
    assert.ok(verify(data))
    return data
  }
  async function vector(data,zh){
    const path=dir+'/'+width+(zh?'-zh':'-demo')+'.svg'
    await (await download(el('guide'))).saveAs(path)
    assert.equal(readFileSync(path,'utf8'),guide(data,zh))
  }
  assert.equal(await read('minimum'),'5')
  assert.equal(await read('greedy'),'6')
  assert.equal(await page.locator('#quilt polygon').count(),17)
  await page.screenshot({path:dir+'/'+width+'-demo.png',fullPage:true})
  await scan()
  const demo=await save('demo',star)
  await vector(demo,false)
  if(width===1280) {
    for(const format of ['A4','Letter']) {
      const pdf=await page.pdf({format,path:dir+'/'+format+'.pdf'})
      assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,6)
    }
  }
  await el('next').press('Enter')
  assert.equal(await el('rank').inputValue(),'2')
  await el('rank').fill('704513')
  await el('go').click()
  assert.ok((await read('rankError')).includes('704512'))
  await el('rank').fill('704512')
  await el('rank').press('Enter')
  assert.ok(await el('next').isDisabled())
  const last=await save('last',star,'704512')
  await el('contacts').press('Enter')
  assert.equal(await el('contacts').getAttribute('aria-pressed'),'true')
  await el('edge').selectOption('1')
  assert.equal(await el('edge').inputValue(),'1')
  await el('edge').selectOption('0')
  await el('together').click()
  assert.equal(await el('rank').inputValue(),'150529')
  await el('contacts').click()
  await el('apart').click()
  assert.equal(await el('rank').inputValue(),'1')
  await el('contacts').click()
  await scan()
  await el('sections').click()
  await el('more').press('Space')
  assert.equal(await read('minimum'),'4')
  await el('language').click()
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN')
  await el('example').selectOption('steps')
  await el('contacts').click()
  await page.locator('#assembly summary').first().press('Enter')
  await scan()
  await page.screenshot({path:dir+'/'+width+'-zh.png',fullPage:true})
  await vector(await save('steps',steps),true)
  await el('example').selectOption('wind')
  assert.equal(await digits(),'0')
  assert.ok(await el('blocked').isVisible())
  assert.ok(await el('guide').isDisabled())
  assert.ok(await el('print').isDisabled())
  await save('wind',wind)
  await scan()
  await el('edit').click()
  await el('json').fill('{"width":2}')
  await el('apply').click()
  assert.match(await read('error'),/INVALID/)
  await el('language').click()
  assert.ok(await el('more').isDisabled())
  await scan()
  await el('json').fill(JSON.stringify(last))
  await el('apply').press('Enter')
  assert.equal(await el('rank').inputValue(),'704512')
  await el('example').selectOption('star')
  await el('example').selectOption('custom')
  assert.equal(await read('minimum'),'5')
  const custom={width:64,height:1,cap:64,patches:Array.from({length:64},(_,i)=>
    [[i,0],[i+1,0],[i+1,1],[i,1]])}
  await el('edit').click()
  await el('json').fill(JSON.stringify(custom))
  await el('apply').click()
  assert.equal(await digits(),String(1n<<63n))
  await el('rank').fill(String(1n<<63n))
  await el('go').click()
  await scan()
  await save('custom',custom,String(1n<<63n))
  const license=page.locator('footer a')
  assert.equal(await license.getAttribute('href'),'./LICENSE')
  const bytes=await license.evaluate(async link=>{
    const response=await fetch(link.href)
    if(!response.ok) throw Error('License HTTP '+response.status)
    return Array.from(new Uint8Array(await response.arrayBuffer()))
  })
  assert.deepEqual(Buffer.from(bytes),disk('LICENSE'))
  assert.deepEqual(errors,[])
  assert.ok((await Promise.all(checks)).every(Boolean))
  for(const f of Object.keys(files)) if(f!=='LICENSE') assert.ok(seen.has(f))
  console.log(width,'reload, EN/ZH, six axe scans, keyboard, ranks, contact witnesses, blocked case, import, 5 JSON and 2 SVG downloads, assets, clean console')
  await page.close()
 }
} finally {
 await browser.close()
 server?.close()
}
