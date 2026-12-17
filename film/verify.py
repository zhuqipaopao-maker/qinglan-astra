import json,numpy as np,subprocess as sp,sys
for p in sys.argv[1:]:
 streams=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',p]))['streams']
 v=next(x for x in streams if x['codec_type']=='video');audio=next(x for x in streams if x['codec_type']=='audio')
 assert v['avg_frame_rate']=='30/1' and abs(float(audio['duration'])-33)<.03
 a=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-threads','3','-i',p,'-vf','scale=160:90:flags=area','-f','rawvideo','-pix_fmt','gray','-']),np.uint8).reshape((-1,90,160))
 d=np.abs(np.diff(a.astype('float32'),axis=0)).mean(axis=(1,2))
 l=a.mean(axis=(1,2))
 assert len(a)==990 and d.min()>0 and l.min()>6 and l.max()<248
 print(p,len(a),v['width'],v['height'],v.get('color_transfer'),audio['channels'],'mean change',np.round([d.min(),d.mean(),d.max()],2),'greatest change at',d.argmax(),'max brightness jump',round(abs(np.diff(l)).max(),3),flush=True)
