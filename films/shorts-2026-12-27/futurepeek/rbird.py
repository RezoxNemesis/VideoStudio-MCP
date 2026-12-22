import sys,os,time;from birdscene import *;from birdcam import *
def run(k,idx,w=1080,spp=6,tag=''):
    f,n=SH[k];s=setup(w,w*16//9,spp,True);s.cycles.max_bounces=3;s.cycles.diffuse_bounces=1;s.cycles.glossy_bounces=1;B=Bird();C=cam(s,(0,3,0),(0,0,0),34)
    for i in idx:
        fn=f'bird/{tag}{k}_{i:04d}.png'
        if os.path.exists(fn):continue
        t0=time.time();p=f(i,n);B.pose(**p['pose']);look(C,p['e'],p['t']);C.data.angle_y=math.radians(p['f']);
        if k=='B1':C.data.dof.use_dof=True;C.data.dof.focus_distance=math.dist(p['e'],(.036,.418,.044));C.data.dof.aperture_fstop=11
        s.render.filepath=os.path.abspath(f'bird/tmp{k}.png');bpy.ops.render.render(write_still=True);os.rename(f'bird/tmp{k}.png',fn);print('F',k,i,round(time.time()-t0,1),flush=True)
if __name__=='__main__':
    if sys.argv[1]=='t':
        run('B1',[0,9],540,10,'t')
    else:
        for k in sys.argv[1:]:run(k,range(SH[k][1]))
