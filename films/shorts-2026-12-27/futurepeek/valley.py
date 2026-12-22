from bl import *;import ctypes,time,sys
n=1100;rg=np.random.default_rng(int(sys.argv[2]) if len(sys.argv)>2 else 21)
def vn(f,seed):
    g=np.random.default_rng(seed).uniform(-1,1,(f+2,f+2));x=np.linspace(0,f-1e-3,n);i=x.astype(int);t=x-i;t=t*t*t*(t*(6*t-15)+10);A=g[i][:,i]*(1-t)+g[i][:,i+1]*t;B_=g[i+1][:,i]*(1-t)+g[i+1][:,i+1]*t;return A*(1-t[:,None])+B_*t[:,None]
h=np.zeros((n,n));am=1.;w=1.
for o,f in enumerate((4,8,16,32,64,128,256)):
    r=1-np.abs(vn(f,50+o+int(rg.integers(99))));r=r**2*w;h+=r*am;w=np.clip(r*1.7,0,1);am*=.5
h=(h-h.min())/(h.max()-h.min());X=np.linspace(-1,1,n);xx,yy=np.meshgrid(X,X)
val=np.abs(xx-.16*np.sin(yy*3.2)-.05);h=h*np.clip(val*3.0,0.02,1)**1.25*1.3+.10*np.clip(yy,0,1)
hh=(h*160).astype(np.float32).copy();L=ctypes.CDLL('/home/claude/fp/ero.so');t0=time.time();L.erode(hh.ctypes.data_as(ctypes.POINTER(ctypes.c_float)),n,1100000,3);print('T erode',time.time()-t0)
H=hh/160*4300;H=np.maximum(H,60)
S=9000.;s=reset(1620,2880,40);sky(s,5.5,180-14,.17,1.6,(1,1,1),.8)
V=np.stack([xx.ravel()*S,yy.ravel()*S*1.0,H.ravel()],-1);i=np.arange(n-1)[:,None]*n+np.arange(n-1)[None];F=np.stack([i,i+1,i+n+1,i+n],-1).reshape(-1,4)
a=M('rock');g=a.n('ShaderNodeNewGeometry');p=a.n('ShaderNodeSeparateXYZ');a.l(g.outputs['Position'],p.inputs[0]);nn=a.n('ShaderNodeSeparateXYZ');a.l(g.outputs['Normal'],nn.inputs[0]);tc=g.outputs['Position']
n1=a.noise(.004,8,tc,.62);n2=a.noise(.03,6,tc,.65);n3=a.noise(.0011,5,tc)
rock=a.ramp(n1,[(.30,(.045,.040,.038)),(.52,(.115,.100,.088)),(.72,(.20,.18,.16))]);forest=a.ramp(n2,[(.35,(.006,.012,.007)),(.65,(.024,.036,.016))])
alt=a.math('ADD',p.outputs[2],a.math('MULTIPLY',a.math('SUBTRACT',n1,.5),900.));low=a.ramp(a.math('DIVIDE',alt,3000.),[(.24,(1,1,1)),(.36,(0,0,0))]);flat=a.ramp(nn.outputs[2],[(.62,(0,0,0)),(.76,(1,1,1))])
snow=a.math('MULTIPLY',a.ramp(a.math('DIVIDE',alt,3000.),[(.40,(0,0,0)),(.52,(1,1,1))]),a.ramp(a.math('ADD',nn.outputs[2],a.math('MULTIPLY',a.math('SUBTRACT',n2,.5),.35)),[(.60,(0,0,0)),(.72,(1,1,1))]))
c=a.mix(a.math('MULTIPLY',low,flat),rock,forest);c=a.mix(snow,c,(.80,.83,.88));a.set(Base_Color=c,Roughness=.85,Specular_IOR_Level=.2);a.bump(a.math('ADD',n2,a.math('MULTIPLY',a.noise(.12,4,tc),.35)),.8,28)
o=mesh('land',V,F,mats=[a.m])
w=M('lake');w.set(Base_Color=(.004,.010,.014),Roughness=.045,Specular_IOR_Level=.6);w.bump(w.noise(.05,4,w.n('ShaderNodeNewGeometry').outputs['Position']),.05,1.0)
bpy.ops.mesh.primitive_plane_add(size=S*6,location=(0,0,78));bpy.context.object.data.materials.append(w.m)
s.view_layers[0].use_pass_z=True;s.render.image_settings.file_format='OPEN_EXR_MULTILAYER' if False else 'OPEN_EXR';s.render.image_settings.color_mode='RGB'
fy=lambda x,y:H[min(n-1,max(0,int((y/S+1)/2*n))),min(n-1,max(0,int((x/S+1)/2*n)))]
which=sys.argv[1]
if which=='t':s.render.resolution_x=540;s.render.resolution_y=960;s.cycles.samples=12
V_={'A':((300,-8200,1250),(500,600,760),46),'B':((-900,-6500,1700),(900,2200,900),50)}
def zpass(fn):
    m=bpy.data.materials.new('z');m.use_nodes=True;t=m.node_tree;t.nodes.clear();O=t.nodes.new('ShaderNodeOutputMaterial');E=t.nodes.new('ShaderNodeEmission');C_=t.nodes.new('ShaderNodeCombineXYZ');g=t.nodes.new('ShaderNodeNewGeometry');p=t.nodes.new('ShaderNodeSeparateXYZ');cd=t.nodes.new('ShaderNodeCameraData');k1=t.nodes.new('ShaderNodeMath');k1.operation='DIVIDE';k1.inputs[1].default_value=10000;k2=t.nodes.new('ShaderNodeMath');k2.operation='DIVIDE';k2.inputs[1].default_value=10000
    t.links.new(g.outputs['Position'],p.inputs[0]);t.links.new(cd.outputs['View Distance'],k1.inputs[0]);t.links.new(p.outputs[2],k2.inputs[0]);t.links.new(k1.outputs[0],C_.inputs[0]);t.links.new(k2.outputs[0],C_.inputs[1]);C_.inputs[2].default_value=1;t.links.new(C_.outputs[0],E.inputs[0]);t.links.new(E.outputs[0],O.inputs[0])
    vl=s.view_layers[0];vl.material_override=m;q=s.cycles.samples;s.cycles.samples=4;s.cycles.use_denoising=False;w_=s.world;s.world=None;fp0=s.render.filepath;s.render.filepath=fn;bpy.ops.render.render(write_still=True);s.render.filepath=fp0;vl.material_override=None;s.cycles.samples=q;s.cycles.use_denoising=True;s.world=w_
for k in (['A','B'] if which=='t' else which):
    e,t,f=V_[k];e=(e[0],e[1],max(e[2],fy(e[0],e[1])+250));C=cam(s,e,t,f);bpy.context.view_layer.update();s.render.filepath=f'/home/claude/fp/plates/v{k}{"t" if which=="t" else ""}.exr';t0=time.time();bpy.ops.render.render(write_still=True);print('T',k,round(time.time()-t0));zpass(s.render.filepath[:-4]+'_z.exr')
