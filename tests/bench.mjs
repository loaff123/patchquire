import {cpus, arch, platform} from 'node:os'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {star,steps,wind} from '../examples.mjs'
import {solve} from '../engine.mjs'

// Standalone baseline on validated tilings. Enumerate edge extensions in
// input order, stop as soon as a one-section peel is possible, otherwise
// choose the least imbalanced partition and never revisit that decision.
function balanced({patches,cap}) {
  const lines=[]
  for(const p of patches) {
    const q=p.slice()
    const [a,b,c]=q
    const det=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    if(det(a,b,c)<0) q.reverse()
    q.forEach((v,i)=>{
      const w=q[(i+1)%q.length]
      lines.push(patches.map(poly=>{
        const d=poly.map(z=>det(v,w,z))
        return Math.max(...d)<=0 ? -1 : Math.min(...d)>=0 ? 1 : 0
      }))
    })
  }
  const cache=new Map()
  function visit(ids) {
    if(ids.length===1) return 1
    const key=ids.join()
    if(cache.has(key)) return cache.get(key)
    let best, delta=Infinity
    for(const line of lines) {
      if(ids.some(i=>!line[i])) continue
      const x=ids.filter(i=>line[i]>0),y=ids.filter(i=>line[i]<0)
      if(!x.length||!y.length) continue
      if(ids.length<=cap && Math.min(x.length,y.length)===1 &&
          visit(x.length>1?x:y)===1) {
        cache.set(key,1)
        return 1
      }
      if(Math.abs(x.length-y.length)<delta) {
        best=[x,y]
        delta=Math.abs(x.length-y.length)
      }
    }
    const result=best ? visit(best[0])+visit(best[1]) : Infinity
    cache.set(key,result)
    return result
  }
  const n=visit(patches.map((_,i)=>i))
  return isFinite(n)?n:null
}
const grid=w=>({width:w,height:64/w,cap:8,patches:Array.from({length:64},(_,i)=>{
  const x=i%w,y=Math.floor(i/w)
  return [[x,y],[x+1,y],[x+1,y+1],[x,y+1]]
})})
const results={}
for(const [name,input] of Object.entries({star,steps,wind,grid8:grid(8),grid16:grid(16),strip:grid(64)})) {
  const r=solve(input), b=balanced(input)
  assert.equal(r.greedy,b)
  const ms={solve:[],balanced:[]}
  for(let i=0;i<7;i++) {
    for(const fn of i%2?[balanced,solve]:[solve,balanced]) {
      const start=performance.now(), result=fn(input)
      ms[fn.name].push(+(performance.now()-start).toFixed(3))
      if(fn===solve) assert.equal(result.count,r.count)
      else assert.equal(result,b)
    }
  }
  const median=a=>a.slice().sort((x,y)=>x-y)[3]
  results[name]={patches:input.patches.length,cap:input.cap,minimum:r.minimum,greedy:b,count:r.count,
    work:r.work,medianMs:{solve:median(ms.solve),balanced:median(ms.balanced)},ms}
}
const peakMiB=process.resourceUsage().maxRSS/1024
console.log(JSON.stringify({node:process.version,cpu:cpus()[0].model,os:platform(),arch:arch(),peakMiB,results},null,2))
assert.ok(peakMiB<256 && Object.values(results).every(r=>r.medianMs.solve<2000))
assert.equal(results.strip.count,String(429n*128n**8n))
