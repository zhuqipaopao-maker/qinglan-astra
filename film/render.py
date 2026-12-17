import bpy as b,os
s=b.context.scene
p=b.context.preferences.addons['cycles'].preferences
p.compute_device_type='METAL';p.get_devices()
for d in p.devices:d.use=(d.type=='METAL')
s.cycles.device='GPU'
s.render.resolution_percentage=int(os.getenv('SIZE','25'))
s.cycles.samples=int(os.getenv('SPP','6'))
s.render.use_motion_blur=os.getenv('BLUR','0')=='1'
s.render.image_settings.color_depth='8'
s.cycles.denoiser='OPENIMAGEDENOISE'
s.render.use_persistent_data=True
for f in [int(v) for v in os.getenv('FRAMES','133,12,230').split(',')]:
 s.frame_set(f);s.render.filepath=os.path.abspath(f'work/cycles/look{f}.png')
 b.ops.render.render(write_still=True)
