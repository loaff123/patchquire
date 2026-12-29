const box=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
// Traditional Sawtooth Star. Quarter-turn each three-patch flying geese unit.
const pieces=[box(1,1,2,2),box(0,0,1,1),box(3,0,1,1),box(3,3,1,1),box(0,3,1,1)]
let unit=[[[1,1],[2,0],[3,1]],[[1,0],[2,0],[1,1]],[[2,0],[3,0],[3,1]]]
for(let i=0;i<4;i++) {
  pieces.push(...unit)
  unit=unit.map(p=>p.map(([x,y])=>[4-y,x]))
}
export const star={width:4,height:4,cap:4,patches:pieces}
export const wind={width:3,height:3,cap:5,patches:[
  box(1,1,1,1),box(0,0,2,1),box(2,0,1,2),box(1,2,2,1),box(0,1,1,2)
]}
export const steps={width:6,height:4,cap:4,patches:[
  box(0,0,1,4),box(1,0,5,1),box(1,1,1,3),box(2,1,4,1),
  [[2,2],[4,2],[2,4]],[[2,4],[4,2],[4,4]],box(4,2,2,2)
]}
