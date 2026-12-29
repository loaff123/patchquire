import {solve} from '../engine.mjs'
import {star,steps,wind} from '../examples.mjs'
import {verify} from '../cli.mjs'
import {guide,sheets,letter} from '../guide.mjs'
import assert from 'node:assert/strict'
const box=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
const r=solve(star)
assert.deepEqual([r.minimum,r.greedy,r.count],[5,6,'704512'])
for(const {a,b,sameRank,crossRank} of r.contacts) {
  for(const [rank,together] of [[sameRank,true],[crossRank,false]]) {
    const selected=solve(star,rank)
    assert.equal(selected.sections.some(s=>s.order.includes(a)&&s.order.includes(b)),together)
    assert.ok(verify(selected))
  }
}
const last=solve(star,r.count)
assert.notDeepEqual(last.sections,r.sections)
const tie={width:2,height:4,cap:2,patches:[box(0,0,1,3),box(0,3,1,1),
  ...[0,1,2,3].map(i=>box(1,i,1,1))]}
const before=solve(tie)
tie.patches.reverse()
const after=solve(tie)
assert.deepEqual([before.minimum,before.greedy,before.count,after.minimum,after.greedy,after.count],
  [3,3,'8',3,4,'8'])
assert.ok(verify(before))
const stuck=solve(wind)
assert.equal(stuck.minimum,null)
assert.deepEqual(stuck.blocked,[0,1,2,3,4])
assert.deepEqual(sheets(stuck),[])
assert.throws(()=>guide(stuck))
assert.equal(solve(steps).contacts.filter(c=>c.status==='always').length,6)
const strip={width:64,height:1,cap:64,patches:Array.from({length:64},(_,i)=>box(i,0,1,1))}
const n=String(1n<<63n)
assert.equal(solve(strip,n).count,n)
assert.equal(letter(26),'AA')
assert.equal(letter(63),'BL')
assert.match(guide(solve({...strip,cap:1})),/J-63/)
assert.match(guide(solve({width:1,height:10000,cap:1,patches:[box(0,0,1,10000)]})),/Fine detail/)
const one={width:2,height:2,cap:1,patches:[box(0,0,2,2)]}
assert.equal(solve(one).count,'1')
for(const rank of [0,1,'0','1.0','02',' 1','704513','1'.repeat(201)]) assert.throws(()=>solve(star,rank),/RANK/)
for(const bad of [null,{},[],{...star,cap:0},{...star,cap:65},{...star,width:10001},
  {...star,height:3.5},{...one,extra:1},{...star,patches:[...strip.patches,one.patches[0]]},
  ...[[],[box(0,0,1,1)],[box(0,0,2,2),box(1,1,1,1)],[box(0,0,2,1),box(0,0,2,1)],
    [[[0,0],[1,0],[2,0],[2,2],[0,2]]],[[[0,0],[2,2],[2,0],[0,2]]],
    [[[0,0],[2,0],[1,1],[2,2],[0,2]]],[box(0,0,2.1,2)]].map(patches=>({...one,patches}))])
  assert.throws(()=>solve(bad),/INVALID/)
for(const mutate of [x=>x.minimum++,x=>x.count='1',x=>x.joins[1].left=100,
  x=>x.contacts[0].sameRank='1',x=>x.sections[0].order.reverse()]) {
  const bad=structuredClone(r)
  mutate(bad)
  assert.equal(verify(bad),false)
}
console.log('PASS: every Star contact witness, blocked and tied cases, 64 bits, validation and 5 mutations')

// Fault injection exercises the same guards at reachable small thresholds.
const {readFileSync}=await import('node:fs')
const source=readFileSync(new URL('../engine.mjs',import.meta.url),'utf8')
for(const cap of ['states>30000','tests>2500000','splits>150000']) {
  const replacement=source.replace(cap,cap.split('>')[0]+'>1')
  const {solve:restricted}=await import('data:text/javascript;base64,'+Buffer.from(replacement).toString('base64'))
  assert.equal(restricted(one).count,'1')
  assert.throws(()=>restricted(star),/LIMIT:/)
}
console.log('PASS: all three work guards under injected low limits')
