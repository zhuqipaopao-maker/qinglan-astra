"""Rebuild the Three.js mesh batches as editable, physical Cycles surfaces."""
import bpy as b, os,json,numpy as np, math
from mathutils import Vector,Matrix,Euler
from pathlib import Path
root=Path.cwd()
staging=root/'work/cycles'
s=b.context.scene
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.render.resolution_percentage=100
s.render.resolution_x=3840;s.render.resolution_y=2160
s.render.fps=30;s.frame_start=1;s.frame_end=240
s.cycles.samples=64;s.cycles.use_denoising=True;s.cycles.max_bounces=8
s.cycles.diffuse_bounces=4;s.cycles.glossy_bounces=4;s.cycles.transmission_bounces=6;s.cycles.transparent_max_bounces=12
s.cycles.sample_clamp_indirect=5
s.render.use_persistent_data=True
s.render.use_motion_blur=True;s.render.motion_blur_shutter=.49
s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='16'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.render.filepath='//frames/pool_'
def node(name,x=0,y=0):
 n=nodes.new('ShaderNode'+name);n.location=(x,y);return n
def conn(a,out,t,i):links.new(a.outputs[out],t.inputs[i])
def surface(name):
 global nodes,links,bs,out
 m=b.data.materials.new(name);m.use_nodes=True
 nodes=m.node_tree.nodes;links=m.node_tree.links;nodes.clear()
 bs=node('BsdfPrincipled',480,40);out=node('OutputMaterial',990,40);conn(bs,0,out,0)
 return m
def tex(file,uv=None):
 pic=node('TexImage',-740,300)
 pic.image=b.data.images.load(str((root/'assets' if file.endswith('.jpg') else staging)/file),check_existing=True)
 if uv:conn(uv,0,pic,'Vector')
 return pic
def blend(a,c,k,mode='MULTIPLY',x=-200,y=80):
 m=node('MixRGB',x,y);m.blend_type=mode
 for idx,v in [(0,k),(1,a),(2,c)]:
  if isinstance(v,tuple) and len(v)==2:conn(v[0],v[1],m,idx)
  else:m.inputs[idx].default_value=v
 return m
def ramp(src,lo,hi,a,c,x,y):
 m=node('ValToRGB',x,y);e=m.color_ramp.elements;e[0].position=lo;e[1].position=hi;e[0].color=(*a,1);e[1].color=(*c,1);conn(src,0,m,0);return m
def mesh(name,verts,ix,uv=None,co=None,norm=None):
 me=b.data.meshes.new(name)
 ix=np.ascontiguousarray(ix.flatten(),np.int32)
 me.vertices.add(len(verts));me.vertices.foreach_set('co',np.ascontiguousarray(verts[:,[0,2,1]]*[1,-1,1],np.float32).ravel())
 me.loops.add(len(ix));me.loops.foreach_set('vertex_index',ix)
 me.polygons.add(len(ix)//3);me.polygons.foreach_set('loop_start',np.arange(0,len(ix),3,dtype=np.int32))
 me.update(calc_edges=True)
 if uv is not None:
  l=me.uv_layers.new(name='Surface');l.data.foreach_set('uv',np.ascontiguousarray(uv[ix],np.float32).ravel())
 if co is not None:
  attr=me.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
  col=np.ones((len(co),4),np.float32);col[:,:3]=co[:,:3]
  attr.data.foreach_set('color',col.ravel())
 if norm is not None:
  me.polygons.foreach_set('use_smooth',np.ones(len(ix)//3,dtype=bool))
  me.normals_split_custom_set_from_vertices((norm[:,[0,2,1]]*[1,-1,1]).tolist())
 obj=b.data.objects.new(name,me);s.collection.objects.link(obj)
 return obj
def landscape(a):
 c=a['centerPoint'];sh=a['shape'];sp=sh[:,2].astype(int)
 d=np.hypot(c[:,0],c[:,2])+1e-4;side=np.array([-c[:,2]/d,np.zeros(len(d)),c[:,0]/d]).T
 x=np.array([-1,1,1,-1]);y=np.array([-1,-1,1,1])
 pt=c[:,None,:]+side[:,None,:]*sh[:,0,None,None]*x[None,:,None]
 pt[:,:,1]+=sh[:,1,None]*y
 uv=np.stack([(sp[:,None]%2+.5+.499*sh[:,3,None]*x)/2,(1-sp[:,None]//2+.5+.499*y)/2],axis=2)
 ix=4*np.arange(len(c))[:,None]+[0,1,2,0,2,3]
 return pt.reshape(-1,3),ix.ravel(),uv.reshape(-1,2),np.repeat(a['tint'],4,axis=0)
for meta in json.load(open(staging/'scene.json')):
 i=meta['id'];name=str(i).zfill(3)+' '+(meta['name'] or meta.get('map','Detail'))
 data=(staging/f'geo{i}.bin').read_bytes()
 ar={k:np.frombuffer(data,'<u4' if k=='index' else '<f4',n,j).reshape(-1,w) for k,(j,n,w) in meta['arrays'].items()}
 mat=surface(name)
 tag=meta['tag'];f=meta.get('map')
 if i==1:
  v,ind,uv,color=landscape(ar);norm=None;f='canopy.jpg'
 else:
  mx=np.array(meta['world']).reshape(4,4).T
  v=ar['position']@mx[:3,:3].T+mx[:3,3]
  ind=ar.get('index',np.arange(len(v)))
  color=ar.get('color',ar.get('tint'))
  norm=ar.get('normal');uv=ar.get('uv')
  if norm is not None:norm=norm@mx[:3,:3].T
 if uv is not None:uv=uv*np.array(meta.get('scale',[1,1]))
 if tag[:4]=='pool':
  kind=int(tag[-1]);n=np.abs(norm)
  u=np.where(n[:,0]>.6,v[:,2],v[:,0]);w=np.where(n[:,1]>.6,v[:,2],v[:,1])
  if kind==2: u,w=v[:,2]+v[:,1],v[:,0]+v[:,1]
  uv=np.stack([u,w],axis=1)
 obj=mesh(name,v,ind,uv,color,norm);obj.data.materials.append(mat)
 if i==1:obj.visible_shadow=False
 bs.inputs['Roughness'].default_value=meta['rough'];bs.inputs['Metallic'].default_value=meta['metal']
 col=(*meta['col'],1)
 if f:
  uvnode=node('UVMap',-1490,300)
  if tag[:4]=='pool':
   scale=node('VectorMath',-1180,250);scale.operation='MULTIPLY';conn(uvnode,0,scale,0)
   scale.inputs[1].default_value=[(.34,.44,1),(.6,.65,1),(.42,.93,1),(.58,.58,1),(.76,.76,1)][kind]
   pic=tex(f,scale)
  else:pic=tex(f,uvnode)
  col=(blend((pic,0),col,1,x=-415,y=330),0)
 if color is not None:
  tint=node('VertexColor',-510,-30);tint.layer_name='Pigment'
  col=(blend(col,(tint,0),1),0)
 if tag[:4]=='pool':
  brick=node('TexBrick',-1000,-220);brick.offset=0;brick.offset_frequency=2
  conn(uvnode,0,brick,'Vector')
  for key,val in {'Color1':(.98,.98,.98,1),'Color2':(.76,.76,.76,1),'Mortar':(.32,.33,.32,1),'Scale':1,'Mortar Size':.0019 if kind!=2 else .0007,'Mortar Smooth':.65,'Brick Width':[2.4,.9,2,.155,.1][kind],'Row Height':[.48,.6,.128,.155,.1][kind]}.items():brick.inputs[key].default_value=val
  col=(blend(col,(brick,0),1,x=-32,y=325),0)
  base=node('Bump',-300,-450);base.inputs['Strength'].default_value=.45;base.inputs['Distance'].default_value=.0014;conn(pic,0,base,'Height')
  bump=node('Bump',25,-350);bump.inputs['Distance'].default_value=.0017;bump.invert=True;conn(brick,1,bump,'Height');conn(base,0,bump,'Normal');conn(bump,0,bs,'Normal')
  bs.inputs['Roughness'].default_value=[.78,.29,.51,.19,.22][kind]
  if kind==1:
   noise=node('TexNoise',-765,-820);conn(uvnode,0,noise,0);noise.inputs['Scale'].default_value=2.3;noise.inputs['Detail'].default_value=6
   rough=ramp(noise,.43,.568,(.07,)*3,(.6,)*3,-430,-810);conn(rough,0,bs,'Roughness')
   bs.inputs['Coat Weight'].default_value=.34;conn(rough,0,bs,'Coat Roughness')
 elif f and i!=1 and not f.endswith('.png'):
  bump=node('Bump',30,-360);bump.inputs['Distance'].default_value=.0007 if i!=55 else .021;bump.inputs['Strength'].default_value=.46;conn(pic,0,bump,'Height');conn(bump,0,bs,'Normal')
 if i==1:
  cut=node('Math',-50,-450);cut.operation='LESS_THAN';cut.inputs[1].default_value=.64;conn(pic,0,cut,0)
  conn(cut,0,bs,'Alpha')
 if i<=1:
  # Distant scattering is confined to the terrain and forests.
  geom=node('CameraData',-550,-680);fog=node('MapRange',-300,-690);conn(geom,'View Distance',fog,0)
  fog.inputs[1].default_value=12;fog.inputs[2].default_value=224;fog.inputs[4].default_value=.8
  col=(blend(col,(.23,.405,.62,1),(fog,0),'MIX',50,220),0)
 if i==0:
  terrain=node('Emission',675,95);conn(col[0],col[1],terrain,0);terrain.inputs[1].default_value=1.54;conn(terrain,0,out,0)
 if i==1:
  bs.inputs['Specular IOR Level'].default_value=.08
  conn(col[0],col[1],bs,'Emission Color');bs.inputs['Emission Strength'].default_value=.62
 if i==47:
  # Underwater fill and caustic bands. The ripple mask is shared by stone and grout.
  foam=node('TexVoronoi',-675,-990);foam.feature='DISTANCE_TO_EDGE';foam.voronoi_dimensions='4D'
  foam.inputs['Scale'].default_value=4.5;conn(uvnode,0,foam,'Vector')
  foam.inputs['W'].driver_add('default_value').driver.expression='frame/190'
  lines=ramp(foam,.0,.057,(.12,.49,.33),(.005,.056,.046),-175,-985)
  conn(lines,0,bs,'Emission Color');bs.inputs['Emission Strength'].default_value=.62
 if i==2:col=(.95,.94,.9,1);bs.inputs['Metallic'].default_value=1;bs.inputs['Roughness'].default_value=.005
 if len(col)==2:conn(col[0],col[1],bs,'Base Color')
 else:bs.inputs['Base Color'].default_value=col
 if i in (52,53,54,56,65,74,83):
  leaf=node('BsdfTranslucent',515,360);conn(col[0],col[1],leaf,0)
  mix=node('MixShader',761,140);mix.inputs[0].default_value=.38;conn(bs,0,mix,1);conn(leaf,0,mix,2);conn(mix,0,out,0)
 if meta.get('emit') and max(meta['emit'])>0:
  bs.inputs['Emission Color'].default_value=(*meta['emit'],1);bs.inputs['Emission Strength'].default_value=4.8
 if meta['alpha']<1:
  bs.inputs['Transmission Weight'].default_value=.99;bs.inputs['IOR'].default_value=1.36
 if 'bladeState' in ar:
  a=ar['bladeState'];obj.shape_key_add(name='Rest')
  for j in range(2):
   sh=obj.shape_key_add(name='Breeze '+str(j))
   sh.slider_min=-1;tv=a[:,0]**2*np.sin(a[:,2]+a[:,0]*.74+j*math.pi/2)
   sh.data.foreach_set('co',np.ascontiguousarray(v[:,[0,2,1]]*[1,-1,1]+tv[:,None]*[.011,.006,.004],np.float32).ravel())
   sh.driver_add('value').driver.expression=f'sin(1.84*(frame/30+1.3)+{j*math.pi/2})'
print('Batches imported',len(s.objects),flush=True)
b.ops.mesh.primitive_cube_add(size=1,location=(0,7.5,-.782))
water=b.context.object;water.dimensions=(5.997,14.996,1.384);water.name='Basin | water · 1.333'
b.ops.object.transform_apply(location=False,rotation=False,scale=True)
mat=surface('Water | travelling capillary ripples');water.data.materials.append(mat)
bs.inputs['Transmission Weight'].default_value=1;bs.inputs['IOR'].default_value=1.333;bs.inputs['Roughness'].default_value=.024
bs.inputs['Base Color'].default_value=(.94,.991,1,1)
tc=node('TexCoord',-1260,20);mapping=node('Mapping',-1030,0);conn(tc,'Object',mapping,0)
mapping.inputs['Location'].driver_add('default_value',0).driver.expression='frame*.004'
mapping.inputs['Location'].driver_add('default_value',1).driver.expression='frame*.0017'
for j in range(2):
 noise=node('TexNoise',-725,300-j*470);conn(mapping,0,noise,0);noise.inputs['Scale'].default_value=[1.42,5.4][j];noise.inputs['Detail'].default_value=2.2
 bp=node('Bump',-275+j*360,110-j*440);bp.inputs['Distance'].default_value=[.033,.0048][j];bp.inputs['Strength'].default_value=.59;conn(noise,0,bp,'Height')
 if j:conn(prev,0,bp,'Normal')
 prev=bp
conn(bp,0,bs,'Normal')
absorb=node('VolumeAbsorption',425,-445);absorb.inputs['Color'].default_value=(.19,.81,.76,1);absorb.inputs['Density'].default_value=.31;conn(absorb,0,out,'Volume')
water.visible_shadow=False
s.world=b.data.worlds.new('Late afternoon');s.world.use_nodes=True
nodes=s.world.node_tree.nodes;links=s.world.node_tree.links;nodes.clear()
sky=node('TexSky',-500,50);sky.sky_type='HOSEK_WILKIE';sky.sun_direction=Vector((-.85,.68,.665)).normalized();sky.turbidity=2.25
bg=node('Background',0,0);bg.inputs[1].default_value=1.26
coords=node('TexCoord',-1200,0)
sep=node('SeparateXYZ',-1000,0);conn(coords,'Generated',sep,0)
height=node('Math',-815,0);height.operation='MULTIPLY';height.inputs[1].default_value=1.88;conn(sep,'Z',height,0)
skygradient=ramp(height,.0,.98,(1.34,1.47,1.72),(.25,.55,1.03),-450,0)
conn(skygradient,0,bg,0);world=node('OutputWorld',320,0);conn(bg,0,world,0)
b.ops.object.light_add(type='SUN',location=(-8,6,6))
sun=b.context.object;sun.rotation_euler=Vector((.85,-.68,-.665)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=10.4;sun.data.color=(1,.791,.57);sun.data.angle=math.radians(.72)
b.ops.object.light_add(type='AREA',location=(-.18,-6.49,2.77))
soft=b.context.object;soft.data.energy=38;soft.data.color=(1,.78,.51);soft.data.size=1.3
# Warm diffuse lift from the opening, with no rectangular reflections in glass.
b.ops.object.light_add(type='AREA',location=(-2.33,2.98,3.54))
bounce=b.context.object;bounce.name='Skylight | soft return'
bounce.data.shape='DISK';bounce.data.energy=105;bounce.data.color=(1,.9,.70);bounce.data.size=4.2
bounce.visible_glossy=False;bounce.visible_transmission=False
# Fine arcs from both shower roses. Array curves remain editable.
rng=np.random.default_rng(116)
spray=b.data.curves.new('Rain · 76 jets','CURVE');spray.dimensions='3D';spray.resolution_u=3;spray.bevel_depth=.00095;spray.bevel_resolution=1
for pos in (7.,9.):
 for j in range(38):
  start=rng.uniform(-.075,.075,2)
  curve=spray.splines.new('POLY');curve.points.add(7)
  for k,pt in enumerate(curve.points):
   t=k/7;pt.co=(-4.36+start[0]*(1.+t*1.52),pos+start[1]*(1.+t*1.52),2.13*(1.-t*t),1)
   pt.radius=.69+rng.uniform(-.17,.23)
rain=b.data.objects.new('Rain | showers',spray);s.collection.objects.link(rain)
rainmat=surface('Aerated water');spray.materials.append(rainmat)
bs.inputs['Base Color'].default_value=(.62,.8,.89,1);bs.inputs['Transmission Weight'].default_value=.59
bs.inputs['IOR'].default_value=1.333;bs.inputs['Roughness'].default_value=.11
b.ops.object.camera_add()
cam=b.context.object;s.camera=cam;cam.name='Walk | 8 seconds';cam.rotation_mode='QUATERNION'
cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=24;cam.data.clip_start=.025;cam.data.clip_end=370
for k,p in enumerate(json.load(open(root/'work/shot.json'))):
 x,y,z,yaw,pitch,fov,roll,ev,_=p
 cam.location=(x,-z,y);cam.data.lens=12/math.tan(math.radians(fov/2))
 cam.rotation_quaternion=(Matrix.Rotation(yaw,3,'Z')@Matrix.Rotation(math.pi/2+pitch,3,'X')@Matrix.Rotation(roll,3,'Z')).to_quaternion()
 cam.keyframe_insert('location',frame=k+1);cam.keyframe_insert('rotation_quaternion',frame=k+1)
 s.view_settings.exposure=math.log2(ev)+.08;s.view_settings.keyframe_insert('exposure',frame=k+1)
s.frame_set(134)
s.cycles.caustics_reflective=False;s.cycles.caustics_refractive=False
b.ops.file.pack_all()
b.ops.wm.save_as_mainfile(filepath=str(root/'dist/Qinglan.blend'),compress=True)
