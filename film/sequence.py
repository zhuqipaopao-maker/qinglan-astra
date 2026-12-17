"""Render consecutive animation frames. Use WIDTH=3840 SPP=64 for a final pass."""
import bpy as b, os
s=b.context.scene
p=b.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices()
for d in p.devices:d.use=(d.type=='METAL')
s.cycles.device='GPU';s.cycles.use_denoising=True
s.cycles.denoiser='OPENIMAGEDENOISE'
s.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
s.render.resolution_percentage=100
s.render.resolution_x=int(os.getenv('WIDTH','1280'));s.render.resolution_y=s.render.resolution_x*9//16
s.cycles.samples=int(os.getenv('SPP','6'));s.cycles.use_adaptive_sampling=False
s.cycles.max_bounces=5;s.cycles.diffuse_bounces=2;s.cycles.glossy_bounces=2
s.cycles.use_animated_seed=False
s.render.use_motion_blur=os.getenv('BLUR','1')=='1';s.render.motion_blur_shutter=.49
s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='8';s.render.image_settings.compression=15
s.render.use_persistent_data=True;s.render.use_overwrite=False
s.frame_start=int(os.getenv('START','1'));s.frame_end=int(os.getenv('END','240'))
s.render.filepath=os.path.abspath(os.getenv('OUT','work/pathframes'))+'/frame-'
b.ops.render.render(animation=True)
