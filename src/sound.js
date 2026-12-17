let ctx,noise,gain,pan,step=-1
function filter(hz,q){
 const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=hz;f.Q.value=q;return f}
export function audio(){
 if(ctx){ctx.resume();return}
 ctx=new AudioContext()
 noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
 let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
 const src=ctx.createBufferSource();src.buffer=noise;src.loop=true
 gain=ctx.createGain();gain.gain.value=0;pan=ctx.createStereoPanner()
 src.connect(filter(2100,.44)).connect(gain).connect(pan).connect(ctx.destination)
 const air=ctx.createGain();air.gain.value=.028;src.connect(filter(240,.68)).connect(air).connect(ctx.destination)
 src.start()
}
export function sound(p,yaw,dist,wet,mute){
 if(!ctx)return
 const d=Math.hypot(p.x+4.4,p.z+8),t=ctx.currentTime
 gain.gain.setTargetAtTime(mute?0:p.y<-.09?.008:.15/(1+.115*d*d),t,.08)
 pan.pan.setTargetAtTime((-Math.cos(yaw)*(4.4+p.x)+Math.sin(yaw)*(8+p.z))/Math.max(.01,d),t,.1)
 let i=Math.floor(dist/.64)
 if(p.y>-.09&&step!==i&&step!==-1&&!mute){
 const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=noise
 g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(wet?.14:.24,t+.015);g.gain.exponentialRampToValueAtTime(.00001,t+(wet?.45:.24))
 src.connect(filter(wet?870:148+i%3*13,.72)).connect(g).connect(ctx.destination);src.start(t,Math.random());src.stop(t+.5)}
 step=i
}
export function silence(on){if(ctx)on?ctx.suspend():ctx.resume()}
