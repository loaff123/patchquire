// Coordinates use screen axes. All orientation and area tests are exact
// integers under the input limits, including the accumulated doubled area.
const turn=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x)
const compare=([x,y],[u,v])=>x-u||y-v
const bit=i=>1n<<BigInt(i)
function members(mask) {
  const ids=[]
  for(let i=0;mask;i++,mask>>=1n) if(mask&1n) ids.push(i)
  return ids
}
function guard(ok,msg) { if(!ok) throw Error('INVALID: '+msg) }
function integer(n,lo,hi) { return Number.isInteger(n)&&n>=lo&&n<=hi }
function separated(a,b) {
  return a.some((p,i)=>b.every(q=>turn(p,a[(i+1)%a.length],q)<=0))
}
function validate(input) {
  guard(input && typeof input==='object' && !Array.isArray(input) &&
    Object.keys(input).sort().join(' ')==='cap height patches width','fields')
  const {width,height,cap,patches}=input
  guard(integer(width,1,10000),'width')
  guard(integer(height,1,10000),'height')
  guard(integer(cap,1,64),'cap')
  guard(Array.isArray(patches)&&integer(patches.length,1,64),'patches')
  let area=0
  const polys=[]
  for(const [i,poly] of patches.entries()) {
    const name='patches['+i+']'
    guard(Array.isArray(poly)&&integer(poly.length,3,12),name)
    for(const v of poly) guard(Array.isArray(v)&&v.length===2&&
      integer(v[0],0,width)&&integer(v[1],0,height),name+' vertex')
    const p=turn(...poly.slice(0,3))>0 ? poly : poly.slice().reverse()
    for(let j=0;j<p.length;j++) {
      const k=(j+1)%p.length
      guard(p.every((v,t)=>t===j||t===k||turn(p[j],p[k],v)>0),name+' convexity')
      area+=turn([0,0],p[j],p[k])
    }
    for(const [j,q] of polys.entries())
      guard(separated(p,q)||separated(q,p),'overlap '+j+' '+i)
    polys.push(p)
  }
  guard(area===2*width*height,'gap')
  return polys
}
function gcd(a,b) { return b?gcd(b,a%b):a }
function geometry(polys) {
  // Deduplicate supporting lines. Endpoints on each line are lexicographically ordered.
  const map=new Map(), contacts=[]
  for(const [i,p] of polys.entries()) {
    for(let j=0;j<p.length;j++) {
      const [a,b]=[p[j],p[(j+1)%p.length]].sort(compare)
      const dx=b[0]-a[0],dy=b[1]-a[1],g=gcd(dx,Math.abs(dy))
      const key=[dx/g,dy/g,(dx*a[1]-dy*a[0])/g].join(',')
      if(!map.has(key)) map.set(key,{a,b,edges:[],links:[],plus:0n,minus:0n})
      const l=map.get(key)
      for(const e of l.edges) {
        const lo=compare(a,e.a)>0?a:e.a, hi=compare(b,e.b)<0?b:e.b
        if(compare(lo,hi)>=0) continue
        l.links.push({pair:bit(i)|bit(e.i),flag:bit(contacts.length),lo,hi})
        contacts.push({a:e.i,b:i,line:[lo.slice(),hi.slice()]})
      }
      l.edges.push({a,b,i})
    }
  }
  const lines=[...map.values()].filter(l=>l.links.length)
  for(const l of lines) {
    for(const [i,p] of polys.entries()) {
      const signs=p.map(v=>turn(l.a,l.b,v))
      if(signs.some(x=>x>0)) l.plus|=bit(i)
      if(signs.some(x=>x<0)) l.minus|=bit(i)
    }
    l.cross=l.plus&l.minus
  }
  return {contacts,lines}
}
function seam(l,mask) {
  let flags=0n,a,b
  for(const link of l.links) {
    if((mask&link.pair)!==link.pair) continue
    flags|=link.flag
    if(!a||compare(link.lo,a)<0) a=link.lo
    if(!b||compare(link.hi,b)>0) b=link.hi
  }
  if(!flags) throw Error('Internal error: missing interface')
  return {flags,line:[a.slice(),b.slice()]}
}
function limit(test) {
  if(test) throw Error('LIMIT: Too many subproblems. Try a smaller block.')
}

export function solve(input,rank='1') {
  const polys=validate(input)
  if(typeof rank!=='string'||rank.length>200||!/^[1-9]\d*$/.test(rank)) throw Error('RANK: positive decimal required')
  const {contacts,lines}=geometry(polys)
  const memo=new Map(), work={states:0,tests:0,splits:0}
  function visit(mask) {
    if(memo.has(mask)) return memo.get(mask)
    limit(++work.states>30000)
    const ids=members(mask),size=ids.length
    const node={mask,size,id:ids[0],min:Infinity,count:0n,any:0n,all:0n,choices:[],greedy:Infinity}
    memo.set(mask,node)
    if(size===1) {
      node.min=node.greedy=1
      node.count=1n
      return node
    }
    let balance=Infinity
    for(const l of lines) {
      limit(++work.tests>2500000)
      if(mask&l.cross) continue
      const x=mask&l.plus, y=mask&l.minus
      if(!x||!y) continue
      limit(++work.splits>150000)
      const a=visit(x),b=visit(y)
      if(!isFinite(a.min)||!isFinite(b.min)) {
        node.blocked??=a.blocked??b.blocked
        continue
      }
      const diff=Math.abs(a.size-b.size)
      if(diff<balance) {
        balance=diff
        node.greedy=a.greedy+b.greedy
      }
      const {line,flags}=seam(l,mask)
      function offer(cost,count,choice,any,all) {
        if(cost>node.min) return
        if(cost<node.min) {
          node.choices=[]
          node.count=0n
          node.min=cost
          node.any=0n
          node.all=all
        }
        node.any|=any
        node.all&=all
        node.count+=count
        node.choices.push({...choice,line,count})
      }
      // A single foundation is built by attaching the final singleton
      // to a smaller single foundation. Both orientations count at size 2.
      if(size<=input.cap) {
        if(a.size===1&&b.min===1) offer(1,b.count,{rest:b,last:a.id},0n,0n)
        if(b.size===1&&a.min===1) offer(1,a.count,{rest:a,last:b.id},0n,0n)
      }
      offer(a.min+b.min,a.count*b.count,{a,b},a.any|b.any|flags,a.all|b.all|flags)
    }
    if(node.min===1) node.greedy=1
    if(!isFinite(node.min)) node.blocked??=ids
    return node
  }
  const root=visit(bit(polys.length)-1n)
  const possible=root.count>0n
  if(BigInt(rank)>(root.count||1n)) throw Error('RANK: outside plan range')
  const sections=[],joins=[]
  // Choices occupy consecutive rank intervals. Right child varies fastest.
  function unpack(node,k) {
    if(node.size===1) return sections.push({order:[node.id],seams:[]})-1
    for(const c of node.choices) {
      if(k>=c.count) { k-=c.count;continue }
      if(c.rest) {
        const i=unpack(c.rest,k)
        sections[i].order.push(c.last)
        sections[i].seams.push(c.line)
        return i
      }
      const left=unpack(c.a,k/c.b.count),right=unpack(c.b,k%c.b.count)
      return root.min+joins.push({left,right,line:c.line})-1
    }
    throw Error('Internal error: empty rank interval')
  }
  if(possible) unpack(root,BigInt(rank)-1n)
  // Earliest rank proving that the two neighbours can be separated
  // (or kept together). Skip entire subtrees via the all/any summaries.
  function locate(node,pair,flag,split) {
    if(split ? !(node.any&flag) : node.all&flag) return null
    if(node.min===1) return 0n
    let offset=0n
    for(const {a,b,count} of node.choices) {
      let k=null
      if((a.mask&pair)===pair) {
        const left=locate(a,pair,flag,split)
        if(left!==null) k=left*b.count
      } else if((b.mask&pair)===pair) k=locate(b,pair,flag,split)
      else if(split) k=0n
      if(k!==null) return offset+k
      offset+=count
    }
    throw Error('Internal error: missing contact witness')
  }
  contacts.forEach((e,i)=>{
    const first=split=>{
      const k=possible?locate(root,bit(e.a)|bit(e.b),bit(i),split):null
      return k===null?null:String(k+1n)
    }
    e.sameRank=first(false)
    e.crossRank=first(true)
    e.status=!possible?'blocked':root.all&bit(i)?'always':root.any&bit(i)?'sometimes':'never'
  })
  return structuredClone({input,rank,count:String(root.count),minimum:possible?root.min:null,
    contacts,sections,joins,blocked:possible?[]:root.blocked,greedy:possible?root.greedy:null,work})
}
