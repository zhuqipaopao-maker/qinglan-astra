"""Original 48 kHz stereo ambience, footsteps driven by arc length."""
import numpy as np,wave,json
r=np.random.default_rng(8145)
rate=48000;n=rate*33;t=np.arange(n)/rate
route=np.array(json.load(open('work/shot.json')))
dist=np.interp(t,(np.arange(len(route))+.5)/30,route[:,8])
def band(n,lo,hi):
 freq=np.fft.rfftfreq(n,1/rate)
 amp=1/np.sqrt(1+(lo/np.maximum(freq,.7))**6+(freq/hi)**6)
 a=np.fft.irfft(np.fft.rfft(r.normal(size=n))*amp,n=n)
 return a/(a.std()+1.e-7)
a=np.zeros((n,2));op=np.clip((t-6.6)/2.3,0,1);op=op**2*(3-2*op)
op*=np.clip((33-t)/2.95,0,1)
emerge=(np.flatnonzero(route[:,1]<-.09)[-1]+1)/30
def add(at,x,pan=0):
 i=round(rate*at)
 if i>=n:return
 w=x[:n-i]
 a[i:i+len(w)]+=w[:,None]*np.sqrt([1-pan,1+pan])
for ch in range(2):
 a[:,ch]+=band(n,74,275)*(.009+.003*op)+band(n,280,930)*(.004+.003*op)
 # Soft water from the left-hand shower wall and distant air at the open end.
 a[:,ch]+=band(n,1200,8200)*(.0014+.0053*op)*(1.12-.25*ch)*(1+.095*np.sin(4.87*t+ch))
 a[:,ch]+=band(n,420,2450)*(.0038+.004*op)*(.94+.09*np.sin(3*t+ch))
for i,d in enumerate(np.arange(.20,np.interp(14.,t,dist),.615)):
 at=np.interp(d,dist,t);u=t[:16000];v=r.uniform(.76,1.)
 heel=band(len(u),62,133)*np.exp(-u*30)*.103
 foot=band(len(u),225,630)*np.exp(-u*49)*.026
 scuff=band(len(u),920,3660)*(.007*np.exp(-((u-.086)/.034)**2)+.014*np.exp(-u*110))
 add(at,(heel+foot+scuff)*np.minimum(1,u*190)*v,.16*(-1)**i)
for _ in range(480):
 at=r.uniform(0,17.4);u=t[:3800];f=r.uniform(600,2940)
 drop=np.sin(2*np.pi*f*(u+u*u*1.52))*np.exp(-u*78)*np.minimum(1.,u*1790)
 add(at,drop*r.uniform(.001,.010)*(.26+.74*op[int(at*rate)]),r.uniform(-.88,.18))
for start,f,pan in [(3.38,2660,.45),(3.62,3120,.46),(6.92,2170,-.31)]:
 u=t[:9700];x=np.sin(2*np.pi*f*(u+.0016*np.sin(36*u)+u*u*.16))
 add(5+start,x*np.sin(u/u[-1]*np.pi)**3*.0041,pan)
# Treads displace progressively more water as the wearer descends.
for k,z in enumerate(-np.arange(8)*.36-.04):
 idx=np.where(route[:,2]<z)[0][0]
 at=(idx+.5)/30
 u=t[:32000]
 splash=band(len(u),360-27*k,4100-320*k)*np.exp(-u*(11-.75*k))*np.minimum(1.,u*44)
 bow=band(len(u),72,330)*np.exp(-u*6.4)*np.minimum(1.,u*18)
 add(at,.029*splash+.032*bow,.25*(-1)**k)
# The eight wet steps and three footfalls on the deck follow the camera.
start=np.flatnonzero(route[:,1]<-.09)[-1]
for k,z in enumerate([*np.arange(-2.70,0,.36),.12,.73,1.34]):
 at=(start+np.flatnonzero(route[start:,2]>=z)[0]+.5)/30
 u=t[:27000]
 impact=band(len(u),72,169)*np.exp(-u*29)
 slosh=band(len(u),210+50*k,2600+260*k)*np.exp(-u*8.3)*np.minimum(1.,u*48)
 add(at,(impact*(.014+.006*k)+slosh*(.033-.003*k))*np.minimum(1,u*190),.185*(-1)**k)
for k in range(110):
 at=emerge+r.exponential(1.48)
 u=t[:4300];freq=r.uniform(870,3600)
 add(at,np.sin(2*np.pi*freq*(u+.78*u*u))*np.exp(-u*68)*np.minimum(1.,u*970.)*r.uniform(.002,.013),r.uniform(-.72,.72))
u=t[:48000]
add(emerge-.075,band(len(u),142,2850)*np.exp(-((u-.17)/.159)**2)*.034)
dry=a.copy()
for ch in range(2):
 u=t[:int(.94*rate)]
 impulse=band(len(u),220,4900)*np.exp(-7.3*u)*.008
 impulse[:1050]=0
 for ms,level in [(27,.128),(49,.096),(82,.064),(119,.045)]:impulse[int((ms+2*ch)*48)]+=level
 a[:,ch]+=np.fft.irfft(np.fft.rfft(dry[:,1-ch],2*n)*np.fft.rfft(impulse,2*n),n*2)[:n]
# The microphone crosses the free surface at the same time as the lens.
cross=(np.where(route[:,1]<-.09)[0][0]+.5)/30
wet=np.clip((t-cross+.125)/.26,0,1);wet=wet*wet*(3-2*wet)
rise=np.clip((t-emerge+.09)/.34,0,1)
wet*=1-rise*rise*(3-2*rise)
a*=1.-.98*wet[:,None]
water=band(n,37,190)
for ch in range(2):
 a[:,ch]+=wet*(water*.015+band(n,72,340)*.009+band(n,330,1270)*.0019)*(.78+.14*np.cos(3*t+ch))
u=t[:55000]
add(cross-.14,band(len(u),54,520)*.058*np.exp(-((u-.17)/.165)**2))
add(emerge-.29,band(len(u),65,475)*.049*np.exp(-((u-.205)/.185)**2))
for k in range(119):
 at=cross+r.exponential(.37) if k<63 else r.uniform(cross,emerge)
 u=t[:5200];freq=r.uniform(230,1360)
 note=np.sin(2*np.pi*freq*(u+.48*u*u))*np.exp(-u*r.uniform(45,99))*np.minimum(1.,u*980.)
 add(at,note*r.uniform(.0015,.012),r.uniform(-.89,.89))
a*=np.minimum(1,t/.09)[:,None]*np.clip((33-t)/.41,0,1)[:,None];a*=.64/np.max(np.abs(a))
with wave.open('dist/Air.wav','wb') as f:
 f.setparams((2,2,rate,n,'NONE',''));f.writeframes((a*32767).astype('<i2').tobytes())
