import bpy,numpy as np,math
from mathutils import Vector,Matrix
def reset(w=1440,h=2560,spp=12,alpha=False):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.samples=spp;c.use_adaptive_sampling=False;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.max_bounces=5;c.diffuse_bounces=2;c.glossy_bounces=2;c.transmission_bounces=4;c.transparent_max_bounces=12;c.caustics_reflective=False;c.caustics_refractive=False;c.sample_clamp_indirect=4;c.blur_glossy=.6
    s.render.use_persistent_data=True;s.render.resolution_x=w;s.render.resolution_y=h;s.render.film_transparent=alpha;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA' if alpha else 'RGB';s.render.image_settings.compression=15;s.render.threads_mode='FIXED';s.render.threads=2
    s.world=bpy.data.worlds.new('w');s.world.use_nodes=True;return s
def sky(s,el,rot,strength=.12,size=1.2,dens=(1,1.2,1),sun=1.):
    t=s.world.node_tree;n=t.nodes.new('ShaderNodeTexSky');n.sky_type='MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in n.bl_rna.properties['sky_type'].enum_items else n.sky_type
    n.sun_elevation=math.radians(el);n.sun_rotation=math.radians(rot);n.sun_size=math.radians(size);n.sun_intensity=sun
    b=t.nodes['Background'] if 'Background' in t.nodes else t.nodes.new('ShaderNodeBackground');o=[x for x in t.nodes if x.type=='OUTPUT_WORLD'];o=o[0] if o else t.nodes.new('ShaderNodeOutputWorld');b.inputs[1].default_value=strength;t.links.new(n.outputs[0],b.inputs[0]);t.links.new(b.outputs[0],o.inputs[0]);return n
def mesh(name,V,F,uv=None,col=None,mat=None,mats=(),smooth=True):
    m=bpy.data.meshes.new(name);F=np.asarray(F);k=F.shape[1];m.vertices.add(len(V));m.vertices.foreach_set('co',np.asarray(V,np.float32).ravel());m.loops.add(F.size);m.loops.foreach_set('vertex_index',F.ravel().astype(np.int32));m.polygons.add(len(F));m.polygons.foreach_set('loop_start',np.arange(0,F.size,k,dtype=np.int32))
    for x in mats:m.materials.append(x)
    if mat is not None:m.polygons.foreach_set('material_index',np.asarray(mat,np.int32))
    m.update(calc_edges=True)
    if uv is not None:l=m.uv_layers.new(name='uv');l.data.foreach_set('uv',np.asarray(uv,np.float32)[F.ravel()].ravel())
    if col is not None:a=m.attributes.new('col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.asarray(col,np.float32).ravel())
    if smooth:m.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
    o=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(o);return o
class M:
    def __init__(s,name):s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.b=next(n for n in s.t.nodes if n.type=='BSDF_PRINCIPLED');s.o=next(n for n in s.t.nodes if n.type=='OUTPUT_MATERIAL')
    def n(s,k,**p):
        x=s.t.nodes.new(k)
        for a,v in p.items():
            if a.startswith('_'):x.inputs[int(a[1:])].default_value=v
            else:setattr(x,a,v)
        return x
    def l(s,a,b):s.t.links.new(a,b);return s
    def set(s,**k):
        for a,v in k.items():
            i=s.b.inputs[a.replace('_',' ')]
            if hasattr(v,'is_output'):s.t.links.new(v,i)
            else:i.default_value=(*v,1) if isinstance(v,tuple) and len(v)==3 and i.type=='RGBA' else v
        return s
    def math(s,op,a,b=None,c=None):
        x=s.n('ShaderNodeMath',operation=op)
        for i,v in enumerate((a,b,c)):
            if v is None:continue
            if hasattr(v,'is_output'):s.t.links.new(v,x.inputs[i])
            else:x.inputs[i].default_value=v
        return x.outputs[0]
    def noise(s,scale,detail=3,vec=None,rough=.55,out=0):
        x=s.n('ShaderNodeTexNoise');x.inputs['Scale'].default_value=scale;x.inputs['Detail'].default_value=detail;x.inputs['Roughness'].default_value=rough
        if vec is not None:s.t.links.new(vec,x.inputs['Vector'])
        return x.outputs[out]
    def ramp(s,f,stops):
        x=s.n('ShaderNodeValToRGB');s.t.links.new(f,x.inputs[0]);e=x.color_ramp.elements
        while len(e)<len(stops):e.new(.5)
        for q,(p,c) in zip(e,stops):q.position=p;q.color=(*c,1) if len(c)==3 else c
        return x.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode)
        for i,v in ((0,f),(6,a),(7,b)):
            if hasattr(v,'is_output'):s.t.links.new(v,x.inputs[i])
            else:x.inputs[i].default_value=(*v,1) if isinstance(v,tuple) and len(v)==3 else v
        return x.outputs[2]
    def bump(s,h,st=.3,dist=.01):
        x=s.n('ShaderNodeBump');x.inputs['Strength'].default_value=st;x.inputs['Distance'].default_value=dist;s.t.links.new(h,x.inputs['Height']);s.t.links.new(x.outputs[0],s.b.inputs['Normal']);return s
def look(o,eye,ta,roll=0):
    d=Vector(ta)-Vector(eye);q=d.to_track_quat('-Z','Y');o.location=eye;o.rotation_mode='QUATERNION';o.rotation_quaternion=q@Matrix.Rotation(roll,4,'Z').to_quaternion()
def cam(s,eye,ta,fov=35,focus=None,f=2.8,roll=0):
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o;c.sensor_fit='VERTICAL';c.angle_y=math.radians(fov);c.clip_end=60000;look(o,eye,ta,roll)
    if focus:c.dof.use_dof=True;c.dof.focus_distance=focus;c.dof.aperture_fstop=f
    return o
def light(s,kind,loc,ta,e,col=(1,1,1),size=1):
    l=bpy.data.lights.new('l',kind);l.energy=e;l.color=col
    if kind=='SUN':l.angle=math.radians(size)
    elif kind=='AREA':l.size=size
    else:l.shadow_soft_size=size
    o=bpy.data.objects.new('l',l);s.collection.objects.link(o);look(o,loc,ta);return o
