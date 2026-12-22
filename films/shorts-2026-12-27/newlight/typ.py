import skia,numpy as np,math
FD='/usr/share/fonts/opentype/inter/';_c={}
def tf(n):
    if n not in _c:_c[n]=skia.Typeface.MakeFromFile(FD+n+'.otf')
    return _c[n]
def cl(x,a=0.,b=1.):return max(a,min(b,x))
def sm(x):x=cl(x);return x*x*(3-2*x)
def out(x,p=4):return 1-(1-cl(x))**p
def seg(t,a,b):return cl((t-a)/(b-a))
class Ov:
    def __init__(s,img):  # img uint8 rgb HxWx3
        s.H,s.W=img.shape[:2];s.k=s.W/1440;s.a=np.empty((s.H,s.W,4),np.uint8);s.a[...,:3]=img;s.a[...,3]=255
        s.s=skia.Surface(s.a,colorType=skia.kRGBA_8888_ColorType);s.c=s.s.getCanvas()
    def rgb(s):s.s.flushAndSubmit();return s.a[...,:3].copy()
    def width(s,t,size,font,track=0):
        f=skia.Font(tf(font),size*s.k);return sum(f.measureText(ch)+track*size*s.k for ch in t)-track*size*s.k
    def text(s,t,x,y,size,font='InterDisplay-Bold',col=(1,1,1),a=1.,track=0.,align='c',blur=0,shadow=.55,clip=None):
        if a<=0 or not t:return
        k=s.k;f=skia.Font(tf(font),size*k);f.setSubpixel(True);f.setEdging(skia.Font.Edging.kAntiAlias);c=s.c
        w=s.width(t,size,font,track);x=x*k;y=y*k
        x0=x-w/2 if align=='c' else x-w if align=='r' else x
        c.save()
        if clip:c.clipRect(skia.Rect.MakeLTRB(*[v*k for v in clip]),True)
        for ps in ((1,0) if shadow else (0,)):
            p=skia.Paint(AntiAlias=True,Color4f=skia.Color4f(0,0,0,a*shadow) if ps else skia.Color4f(*col,a))
            if ps:p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle,max(1,size*.16*k)))
            elif blur:p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle,blur*k))
            q=x0
            if not track:c.drawString(t,q,y,f,p)
            else:
                for ch in t:c.drawString(ch,q,y,f,p);q+=f.measureText(ch)+track*size*k
        c.restore()
    def rise(s,t,x,y,size,p,q=0,**k):  # line rises out of its own baseline, leaves upward
        e=out(p,5);o=sm(q);dy=(1-e)*size*1.05-o*size*1.05
        s.text(t,x,y+dy,size,clip=(0,y-size*1.0,1440,y+size*.28),a=(1 if p>0 else 0)*(1-o*.3)*(o<1),**k)
    def line(s,x0,y0,x1,y1,w=3,col=(1,1,1),a=1):
        s.c.drawLine(x0*s.k,y0*s.k,x1*s.k,y1*s.k,skia.Paint(AntiAlias=True,Color4f=skia.Color4f(*col,a),StrokeWidth=w*s.k,Style=skia.Paint.kStroke_Style,StrokeCap=skia.Paint.kRound_Cap))
    def scrim(s,a):
        y0,y1=1380*s.k,2560*s.k;p=skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0,y0),skia.Point(0,y1)],[skia.Color4f(0,0,0,0).toColor(),skia.Color4f(0,0,0,a).toColor(),skia.Color4f(0,0,0,a*1.1).toColor()],[0,.42,1]));s.c.drawRect(skia.Rect.MakeLTRB(0,y0,s.W,y1),p)
    def mark(s,name,a=.55):
        s.text('VIKAS TANDON',96,176,25,'Inter-SemiBold',a=a,track=.16,align='l',shadow=.4);s.text(name,96,212,25,'Inter-Medium',a=a*.75,track=.02,align='l',shadow=.4)
