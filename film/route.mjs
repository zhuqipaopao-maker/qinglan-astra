// Keys in metres, radians and linear exposure. The first-person coordinate
// system looks down -Z. Cubic interpolation keeps angular velocity continuous.
const keys=[
 [0,-.55,6.38,-.214,-.155,1.31],
 [1.1,-.205,5.24,-.107,-.129,1.275],
 [2.28,.181,3.98,.034,-.088,1.20],
 [3.25,.39,2.86,.235,-.098,1.045],
 [4.42,.552,1.753,.565,-.107,.953],
 [5.12,.789,1.327,.60,-.109,.944],
 [6.15,1.60,1.142,.335,-.145,.939],
 [7.28,2.17,.77,.202,-.121,.952],
 [8,2.237,.641,.191,-.097,.958]
]
const hermite=(i,j,t)=>{
 const a=keys[i],b=keys[i+1],p=keys[Math.max(0,i-1)],q=keys[Math.min(i+2,keys.length-1)]
 const d=b[0]-a[0],s=(t-a[0])/d
 const v0=(b[j]-p[j])/(b[0]-p[0])*d, v1=i===keys.length-2?0:(q[j]-a[j])/(q[0]-a[0])*d
 return a[j]+s*(v0+s*(3*(b[j]-a[j])-2*v0-v1+s*(v0+v1-2*(b[j]-a[j]))))
}
function base(t){t=Math.max(0,Math.min(t,8));let i=0;while(i<keys.length-2&&keys[i+1][0]<t)i++;return [1,2,3,4,5].map(j=>hermite(i,j,t))}
const distance=[0]
for(let i=1;i<=800;i++){let p=base(i/100),q=base((i-1)/100);distance[i]=distance[i-1]+Math.hypot(p[0]-q[0],p[1]-q[1])}
function poolCamera(t){
 if(t>8)return immersion(t)
 const [x,z,yaw,pitch]=base(t)
 // Causal exposure response in stops. Deterministic even on a seek.
 let sum=0,weight=0
 for(let i=0;i<16;i++){
   const w=Math.exp(-i/4)
   sum+=w*Math.log2(base(t-i/30)[4]);weight+=w
 }
 const exp=2**(sum/weight)
 let k=Math.min(799,Math.max(0,Math.floor(t*100)))
 const metres=distance[k]+(distance[k+1]-distance[k])*(100*t-k)
 const s=metres*Math.PI/.615+.39,amp=Math.min(1,(distance[k+1]-distance[k])*117)
 const {sin,cos}=Math
 const sway=.03*sin(s)*amp
 return [x+sway*cos(yaw),1.505+amp*(.016*sin(s*2-.55)+.0023*sin(s*4))+.005*sin(2.94*t),z-sway*sin(yaw),yaw+amp*.0057*sin(s+.7)+.0025*sin(3.9*t),pitch+.0045*amp*sin(s*2-1.6)+.0018*sin(4.7*t),58.8,.0085*amp*sin(s-.7)+.0025*cos(3*t),exp,metres]
}

// Continue the same take down the eight submerged treads. Height is the
// centre of the waterproof lens, in metres relative to the deck.
export const duration=33
const dive=[
 [8,...poolCamera(8)],
 [8.8,2.105,1.48,.21,.29,-.47,59,.015,1.02],
 [9.58,2.01,1.215,-.346,.345,-.655,59.5,-.013,1.16],
 [10.54,1.938,.862,-1.156,.31,-.517,60,.014,1.17],
 [11.53,1.716,.471,-2.066,.36,-.351,60,-.018,1.18],
 [12.26,1.482,.201,-2.731,.415,-.30,61,.005,1.27],
 [12.78,1.268,-.135,-3.15,.423,-.326,61,.024,1.34],
 [13.52,.83,-.618,-3.74,.56,-.27,62,.038,1.58],
 [14.41,.138,-.82,-4.29,.94,-.106,62,.026,1.64],
 [15.52,-.73,-.741,-4.74,1.46,.096,62,-.016,1.58],
 [16.61,-1.36,-.609,-5.24,2.04,.38,62,-.046,1.34],
 [17.42,-1.57,-.522,-5.47,2.58,.686,62,-.022,1.07],
 [18,-1.62,-.47,-5.52,2.74,.79,62,.006,1.02],
 [18.9,-1.36,-.59,-5.18,3.24,.34,62,.026,1.35],
 [19.85,-.78,-.63,-4.55,3.74,-.12,62,.022,1.56],
 [20.75,-.16,-.45,-3.94,3.78,.03,62,-.016,1.52],
 [21.43,.23,-.14,-3.45,3.54,.09,61,-.015,1.33],
 [21.9,.44,.12,-3.07,3.29,.075,61,.007,1.12],
 [22.45,.565,.286,-2.62,3.13,-.10,60,.014,1.02],
 [23.44,.65,.694,-1.82,3.18,-.21,60,-.008,1.04],
 [24.45,.69,1.08,-1.035,3.10,-.245,59,.006,1.07],
 [25.61,.695,1.50,-.05,3.04,-.176,59,-.009,1.09],
 [26.5,.623,1.51,.81,2.92,-.10,59,.01,1.17],
 [27.37,.34,1.52,1.63,2.97,-.05,59,.002,1.27],
 [28,.11,1.515,1.94,3.09,-.036,59,-.003,1.37]
]
let metres=dive[0][9]
for(let i=1;i<dive.length;i++){
 const a=dive[i-1],b=dive[i]
 metres+=Math.hypot(b[1]-a[1],b[3]-a[3]);b.push(metres)
}
function immersion(t){
 t=Math.min(t,duration-5)
 let i=0;while(i<dive.length-2&&dive[i+1][0]<t)i++
 const a=dive[i],b=dive[i+1],p=dive[Math.max(i-1,0)],q=dive[Math.min(i+2,dive.length-1)]
 const d=b[0]-a[0],s=(t-a[0])/d
 const v=a.slice(1).map((x,k)=>{
   const j=k+1,delta=b[j]-x
   const v0=i?d*(b[j]-p[j])/(b[0]-p[0]):0
   const v1=i<dive.length-2?d*(q[j]-x)/(q[0]-a[0]):0
   return x+s*(v0+s*(3*delta-2*v0-v1+s*(v0+v1-2*delta)))
 })
 const step=t<18?Math.PI*(.5-v[2])/.36:Math.PI*((.5-Math.min(0,v[2]))/.36-Math.max(0,v[2])/.6)
 const walk=Math.min(1,(t-8)*2,Math.max(0,(12.48-t)*2))+Math.max(0,Math.min(1,(t-22)*2,(28-t)*2))
 v[0]+=.019*walk*Math.sin(step)
 v[1]+=.019*walk*Math.sin(2*step-.4)
 v[6]+=.008*walk*Math.cos(step)
 return v
}

// Keep the pool take on its own clock, including the original water phase.
const doorway=poolCamera(0)
const intro=[
 [0,.064,1.553,5.92,3.197,.038,55,.003,1.47,0],
 [1.01,.021,1.53,6.105,3.245,-.105,55,-.006,1.48,.19],
 [2.12,-.247,1.466,6.319,3.063,-.495,56,-.012,1.62,.55],
 [2.86,-.395,1.459,6.395,2.724,-.562,56.5,.008,1.64,.77],
 [3.53,-.54,1.51,6.299,1.805,-.372,57.4,.034,1.55,.97],
 [4.23,-.677,1.52,6.46,.374,-.165,58.4,.011,1.43,1.21],
 [4.74,-.627,1.52,6.545,-.162,-.152,58.8,-.012,1.335,1.34],
 [5,...doorway.slice(0,8),1.53]
]
export function camera(t){
 if(t>=5){const p=poolCamera(t-5);p[8]+=1.53;return p}
 let i=0;while(i<intro.length-2&&intro[i+1][0]<t)i++
 const a=intro[i],b=intro[i+1],p=intro[Math.max(i-1,0)],q=intro[Math.min(i+2,intro.length-1)]
 const d=b[0]-a[0],s=(t-a[0])/d
 return a.slice(1).map((x,k)=>{
   const j=k+1,delta=b[j]-x
   const v0=d*(b[j]-p[j])/(b[0]-p[0])
   const v1=i<intro.length-2?d*(q[j]-x)/(q[0]-a[0]):d*(poolCamera(.01)[k]-doorway[k])/.01
   return x+s*(v0+s*(3*delta-2*v0-v1+s*(v0+v1-2*delta)))
 })
}
