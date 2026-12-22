import bpy,math
bpy.ops.wm.open_mainfile(filepath='/home/claude/fp/data/bridge.blend');s=bpy.context.scene
from bl import M
a=M('road2');g=a.n('ShaderNodeNewGeometry');x=a.n('ShaderNodeSeparateXYZ');a.l(g.outputs['Position'],x.inputs[0])
c=a.n('ShaderNodeCombineXYZ');a.l(a.math('MULTIPLY',x.outputs[0],5.),c.inputs[0]);a.l(a.math('MULTIPLY',x.outputs[1],.22),c.inputs[1]);st=a.noise(1.,6,c.outputs[0]);fi=a.noise(7,5,g.outputs['Position'])
d=None
for q in(-2.9,-4.7,-7.2,-9.0):
    e=a.math('DIVIDE',a.math('ABSOLUTE',a.math('SUBTRACT',x.outputs[0],q)),.34);d=e if d is None else a.math('MINIMUM',d,e)
k=a.math('ADD',d,a.math('MULTIPLY',a.math('SUBTRACT',st,.5),1.6));sn=a.ramp(k,[(.55,(0,0,0)),(1.,(1,1,1))]);snow=a.ramp(fi,[(.3,(.46,.49,.56)),(.7,(.70,.73,.79))]);tar=a.ramp(st,[(.35,(.018,.019,.023)),(.7,(.10,.105,.12))])
a.set(Base_Color=a.mix(sn,tar,snow),Roughness=a.ramp(sn,[(0,(.20,.20,.20)),(1,(.75,.75,.75))]),Specular_IOR_Level=.45);a.bump(a.math('ADD',a.math('MULTIPLY',sn,.6),a.math('MULTIPLY',fi,.4)),.45,.035)
bpy.data.objects['road'].data.materials[0]=a.m
r=s.render;r.use_border=True;r.use_crop_to_border=False;r.border_min_x=0;r.border_max_x=.68;r.border_min_y=0.03;r.border_max_y=.305;s.cycles.samples=24;r.film_transparent=False;r.image_settings.color_mode='RGBA';r.filepath='/home/claude/fp/plates/road.png';bpy.ops.render.render(write_still=True);print('T done')
