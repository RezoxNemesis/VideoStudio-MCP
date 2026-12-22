typedef float<3> v3;
static inline v3 V(float a,float b,float c){v3 r={a,b,c};return r;}
static inline float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline float len(v3 a){return sqrt(dot(a,a));}
static inline v3 nrm(v3 a){return a*(1.0f/sqrt(max(dot(a,a),1e-12f)));}
static inline v3 cross(v3 a,v3 b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline float sat(float x){return clamp(x,0.0f,1.0f);}
static inline float ss(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3-2*t);}
static inline float mix(float a,float b,float t){return a+(b-a)*t;}
static inline v3 mix(v3 a,v3 b,float t){return a+(b-a)*t;}
static inline float smin(float a,float b,uniform float k){float h=max(k-abs(a-b),0.0f)/k;return min(a,b)-h*h*k*0.25f;}
static inline float h1(int x,int y,int z){unsigned int n=x*374761393u+y*668265263u+z*2147483647u*0u+z*1274126177u;n=(n^(n>>13))*1274126177u;n=n^(n>>16);return (float)((int)(n&0xffffff))*(1.0f/16777216.0f);}
static float noise(v3 p){float fx=floor(p.x),fy=floor(p.y),fz=floor(p.z);int X=(int)fx,Y=(int)fy,Z=(int)fz;float x=p.x-fx,y=p.y-fy,z=p.z-fz;
 x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);
 return mix(mix(mix(h1(X,Y,Z),h1(X+1,Y,Z),x),mix(h1(X,Y+1,Z),h1(X+1,Y+1,Z),x),y),mix(mix(h1(X,Y,Z+1),h1(X+1,Y,Z+1),x),mix(h1(X,Y+1,Z+1),h1(X+1,Y+1,Z+1),x),y),z);}
static inline float fbm(v3 p){return noise(p)*0.55f+noise(p*2.03f+7.1f)*0.28f+noise(p*4.1f+3.3f)*0.17f;}
// round grains scattered in space: 1 in the middle of a grain, 0 outside
static float grains(v3 p,uniform float rad){float fx=floor(p.x-0.5f),fy=floor(p.y-0.5f),fz=floor(p.z-0.5f);float m=9;for(uniform int i=0;i<8;i++){int X=(int)fx+(i&1),Y=(int)fy+((i>>1)&1),Z=(int)fz+(i>>2);
 float a=h1(X,Y,Z),b=h1(X+31,Y,Z+7),c=h1(X,Y+57,Z+3);v3 q=V(p.x-X-0.25f-0.5f*a,p.y-Y-0.25f-0.5f*b,p.z-Z-0.25f-0.5f*c);m=min(m,len(q)/(0.45f+0.9f*h1(X+5,Y+3,Z+91)));}return ss(rad,rad*0.45f,m);}
static inline float cap(v3 p,v3 a,v3 b,float r){v3 pa=p-a,ba=b-a;float h=sat(dot(pa,ba)/max(dot(ba,ba),1e-9f));return len(pa-ba*h)-r;}

// ---- scene parameters come from python: P[0..]; shot kinds: 0 helix, 1 worm, 2 embryo, 3 chromosomes, 4 nucleus
struct Hit{float d;float m;float e;}; // distance, material, extra
uniform int KIND; uniform float P[600]; uniform float TM;

// helix along x. P0=twist phase P1=erosion P2=centre of bite P3=half width of bite P4=bend
static inline Hit mHelix(v3 p){Hit h;
 float bx=p.x*P[4];p.y-=sin(bx)*P[5];p.z-=cos(bx*0.8f)*P[5]*0.6f;
 uniform float k=2*PI/3.4f; float a=k*p.x+P[0]; float r=sqrt(p.y*p.y+p.z*p.z);
 float th=atan2(p.z,p.y);
 float c=cos(a),s=sin(a); v3 q=V(p.x,p.y*c+p.z*s,-p.y*s+p.z*c);
 // two backbones: angles 0 and 2.35 rad in the turning frame; slope factor
 uniform float sl=0.476f; // cos of the climb
 float bead=0.055f*cos(2*PI*p.x/0.34f);
 float d1=sqrt((q.y-1)*(q.y-1)+q.z*q.z*sl*sl)-0.21f-bead*0.8f;
 uniform float c2=cos(2.35f),s2=sin(2.35f);
 float r2=(q.y-c2)*c2+(q.z-s2)*s2,t2=-(q.y-c2)*s2+(q.z-s2)*c2;
 float d2=sqrt(r2*r2+t2*t2*sl*sl)-0.21f-bead*0.8f;
 // rungs: nearest base pair
 float g=9;for(uniform int j=0;j<2;j++){float i=floor(p.x/0.34f)+j;float px=p.x-i*0.34f;float ai=k*i*0.34f+P[0];float ci=cos(ai),si=sin(ai);
 v3 w=V(px,p.y*ci+p.z*si,-p.y*si+p.z*ci);uniform v3 A={0,0.94f,0},B={0,0.94f*c2,0.94f*s2},M={0,0.36f*(1+c2)*0.5f+0.10f,0.36f*s2*0.5f+0.02f};
 v3 AM=A+(M-A)*0.93f,BM=B+(M-B)*0.93f; g=min(g,min(cap(w,V(A.x,A.y,A.z),AM,0.098f),cap(w,V(B.x,B.y,B.z),BM,0.098f)));}
 float db=min(d1,d2); h.d=smin(db,g,0.08f); h.m=g<db?1.0f:0.0f; 
 // the bite: noise eats the middle, edge glows
 float wd=1-ss(P[3]*0.55f,P[3],abs(p.x-P[2])); h.e=0;
 if(P[1]>0.001f){ float n=noise(p*3.1f)*0.65f+noise(p*8.3f)*0.35f; float th2=P[1]*wd*1.25f; float ed=(th2-n)*0.28f; h.e=exp(-abs(ed)*48.0f)*ss(0.0f,0.05f,wd*P[1])*1.25f; h.d=max(h.d,ed);} 
 h.d*=0.62f; return h;}

// embryo: P[0]=n, P[1]=squash k, cells from P[8]: x,y,z,r,kind
static inline Hit mEmbryo(v3 p){Hit h;h.d=1e9;h.m=0;h.e=0;uniform int n=(uniform int)P[0];float d2=1e9;
 for(uniform int i=0;i<n;i++){const uniform float*uniform c=&P[8+i*6];float d=len(p-V(c[0],c[1],c[2]))-c[3]; if(d<h.d){d2=h.d;h.d=d;h.m=c[4];h.e=c[5];}else d2=min(d2,d);} 
 // cells press on each other: a rounded crease between neighbours
 float cr=max(0.0f,0.10f-(d2-h.d)); h.d+=cr*cr*2.2f; 
 h.d+=(noise(p*5.0f+TM*0.15f)-0.5f)*0.028f+(noise(p*21.0f)-0.5f)*0.006f; h.d*=0.86f; return h;}

// chromosomes: P[0]=rows, P[1]=spacing, each row P[8+r*8]: sep(0..), fall, ash, len, phase, glowcut, tilt, z
static inline float rod(v3 p,float x0,float x1,float r,float sd){v3 q=p;float h=clamp(p.x,x0,x1);q.x-=h;float far=len(q)-r-0.07f;if(all(far>0.12f))return far;
 float a=atan2(p.z,p.y);float coil=0.022f*sin(p.x*19.0f+a+sd)+0.010f*sin(p.x*33.0f-a*2.0f+sd*2);
 float n=(noise(V(p.x*9+sd,p.y*9,p.z*9))-0.5f)*0.050f+(noise(V(p.x*24+sd,p.y*24,p.z*24))-0.5f)*0.026f; return (len(q)-r-coil-n);}
static inline Hit mChrom(v3 p){Hit h;h.d=1e9;h.m=0;h.e=0;uniform int R=(uniform int)P[0];uniform float sp=P[1];
 for(uniform int r=0;r<R;r++){const uniform float*uniform c=&P[8+r*8];uniform float y=((R-1)*0.5f-r)*sp;
  v3 q=p-V(0,y,c[7]); if(any(abs(q.y)<sp*1.4f+c[1])){ uniform float ct=cos(c[6]),st=sin(c[6]);q=V(q.x*ct+q.y*st,-q.x*st+q.y*ct,q.z);
  q.y-=0.10f*sin(q.x*1.7f+c[4]);
  uniform float L=c[3],sep=c[0]; uniform float a=L*0.90f,b=L*0.26f,rd=0.245f;
  // kept: [-a,-b] and [b,a]; lost: tips and middle
  v3 kl=q+V(sep*0.10f,0,0),kr=q-V(sep*0.10f,0,0);uniform float g=0.18f*min(1.0f,sep*2.5f); 
  float dk=min(rod(kl,-a+g,-b-g,rd,c[4]),rod(kr,b+g,a-g,rd,c[4]+3));
  v3 m=q+V(0,c[1]*1.0f,-c[1]*0.55f); float dm=rod(m,-b+g,b-g,rd,c[4]+7);
  v3 tl=q+V(sep*0.25f+c[1]*0.2f,c[1]*1.15f,c[1]*0.3f),tr=q+V(-sep*0.25f-c[1]*0.2f,c[1]*0.9f,-c[1]*0.35f);
  float dt=min(rod(tl,-L,-a-g*0.5f,rd*0.93f,c[4]+5),rod(tr,a+g*0.5f,L,rd*0.93f,c[4]+9));
  float dl=min(dm,dt); if(c[2]>0.001f){float nn=noise(q*5.0f)*0.6f+noise(q*13.0f)*0.4f;dl=max(dl,(c[2]*1.25f-nn)*0.2f);}
  float d=min(dk,dl); if(d<h.d){h.d=d;h.m=dl<dk?2.0f*min(1.0f,c[0]*2.2f):0.0f; float cut=min(min(abs(q.x-a),abs(q.x+a)),min(abs(q.x-b),abs(q.x+b)));h.e=c[5]*exp(-cut*34.0f);} }
  else {float dd=abs(q.y)-0.5f-c[1]*1.2f;h.d=min(h.d,max(dd,0.12f));}
 } h.d*=0.72f;return h;}

// worm on wet agar: P0 phase, P1 amp, P2 k, P3 half length, P4 gold eggs, P5 clear skin; ground at y=-0.42
static inline float wormRad(float u){float t=sat((u+1)*0.5f);return 0.264f*sqrt(sat(1-pow(abs(t*2-1.04f),5.0f)))*(1-0.55f*ss(0.70f,1.0f,t))*(0.10f+0.90f*ss(0.0f,0.30f,t));}
static inline v3 wormLocal(v3 p){float s=sin(P[2]*p.x+P[0]),c=cos(P[2]*p.x+P[0]);float z=P[1]*s,sl=P[1]*P[2]*c;return V(p.x,p.y,(p.z-z)/sqrt(1+sl*sl));}
static inline Hit mWorm(v3 p){Hit h;v3 q=wormLocal(p);float u=clamp(q.x/P[3],-1.0f,1.0f);float r=wormRad(u);float dx=max(abs(q.x)-P[3],0.0f);
 float d=sqrt(q.y*q.y+q.z*q.z+dx*dx)-r; d+=0.0011f*sin(q.x*110.0f)*ss(0.05f,0.2f,r);
 float gr=p.y+0.27f-0.05f*(noise(V(p.x*1.1f,0,p.z*1.1f)))-0.010f*noise(V(p.x*7,0,p.z*7))-0.05f*exp(-max(d,0.0f)*9.0f);
 h.d=min(d,gr);h.m=d<gr?3.0f:4.0f;h.e=u;h.d*=0.72f;return h;}

// nucleus: P0 radius P1 thread density P2 time, packets n=P[3] from P[8]: x,y,z,r,glow
static inline float threads(v3 p,float s){v3 q=p*s;q+=V(noise(p*1.7f),noise(p*1.7f+9.0f),noise(p*1.7f+17.0f))*2.2f;
 float a=sin(q.x)*cos(q.y)+sin(q.y)*cos(q.z)+sin(q.z)*cos(q.x);float b=sin(q.x*0.83f+2)*cos(q.z*0.83f)+sin(q.y*0.83f+1)*cos(q.x*0.83f)+sin(q.z*0.83f)*cos(q.y*0.83f+3);
 return (sqrt(a*a+b*b)*0.62f-0.085f)/s;}
static inline Hit mNuc(v3 p){Hit h;float R=P[0];float r=len(p);h.e=0;h.m=0;
 float t=threads(p,P[1])*0.55f; float bead=(noise(p*26.0f)-0.5f)*0.014f; h.d=max(t+bead,r-R*0.93f);
 uniform int n=(uniform int)P[3];for(uniform int i=0;i<n;i++){const uniform float*uniform c=&P[8+i*5];v3 q=p-V(c[0],c[1],c[2]);float d=len(q)-c[3]; if(any(d<0.25f)){float dd=d+(noise(q*9.0f+i*3.1f)-0.5f)*0.09f*c[3]*4+0.05f*c[3]*4*(noise(q*22.0f+i)-0.5f);if(d<0.25f)d=dd*0.75f;} if(d<h.d){h.d=d;h.m=2;h.e=c[4];}} return h;}

static inline float gear2(float x,float y,uniform float n,uniform float R,uniform float h,float a0){float r=sqrt(x*x+y*y),a=atan2(y,x)+a0;float t=a*n/(2*PI);t=abs(t-round(t))*2;float w=ss(0.28f,0.62f,t);return (r-(R+h*0.5f-h*w))*0.86f;}
static inline float ext(float d,float z,uniform float h,uniform float bv){float a=d+bv,b=abs(z)-h+bv;return min(max(a,b),0.0f)+sqrt(max(a,0.0f)*max(a,0.0f)+max(b,0.0f)*max(b,0.0f))-bv;}
static inline float bolts(v3 q,uniform float n,uniform float R,uniform float r,float z,uniform float h){float a=atan2(q.y,q.x);uniform float s=2*PI/n;a=a-s*round(a/s);float rr=sqrt(q.x*q.x+q.y*q.y);float bx=rr*cos(a)-R,by=rr*sin(a);return ext(sqrt(bx*bx+by*by)-r,z,h,0.012f);}
static inline Hit mGear(v3 p){Hit h;uniform float ph=P[0],ex=P[1];h.e=0;
 float z=p.z;float r=sqrt(p.x*p.x+p.y*p.y);
 // sun
 float zs=z-ex*0.95f;float d0=ext(gear2(p.x,p.y,18,0.42f,0.105f,ph),zs,0.30f,0.016f);d0=max(d0,-(r-0.17f));d0=min(d0,ext(r-0.165f,zs-0.12f,0.62f,0.02f)); h.d=d0;h.m=1;
 // planets
 for(uniform int i=0;i<3;i++){uniform float a=i*2*PI/3-ph*18.0f/(2*48.0f)*1.0f*0.75f;uniform float cx=0.84f*cos(a),cy=0.84f*sin(a);v3 q=V(p.x-cx,p.y-cy,z);float rr=sqrt(q.x*q.x+q.y*q.y);if(any(rr<0.75f)){float d=ext(gear2(q.x,q.y,18,0.42f,0.105f,-ph*1.0f+PI/18*1.0f+a*1.0f),z,0.27f,0.016f);d=max(d,-(rr-0.20f));d=max(d,-ext(abs(rr-0.285f)-0.045f,abs(z)-0.28f,0.05f,0.01f));if(d<h.d){h.d=d;h.m=0;}
   float zp=z+ex*0.55f;float e=ext(rr-0.175f,zp,0.40f,0.018f);if(e<h.d){h.d=e;h.m=2;}} else h.d=min(h.d,rr-0.60f);}
 // ring
 float zr=z+ex*1.5f;float in_=-gear2(p.x,p.y,54,1.265f,0.105f,0.0f);float dr=ext(max(r-1.60f,in_),zr,0.33f,0.022f);dr=max(dr,-bolts(p,12,1.455f,0.055f,zr-0.33f,0.12f));if(dr<h.d){h.d=dr;h.m=0;}
 float bt=bolts(p,12,1.455f,0.047f,zr-0.31f+ex*0.0f,0.035f);if(bt<h.d){h.d=bt;h.m=1;}
 // carrier: three arms behind
 float zc=z+0.52f+ex*0.8f;float a=atan2(p.y,p.x)+ph*18.0f/(2*48.0f)*0.75f;uniform float s=2*PI/3;a=a-s*round(a/s);float bx=r*cos(a),by=r*sin(a);float arm=max(abs(by)-(0.21f-0.05f*bx),max(bx-0.98f,-bx));arm=min(arm,r-0.34f);arm=min(arm,sqrt((bx-0.84f)*(bx-0.84f)+by*by)-0.25f);float c=ext(arm,zc,0.085f,0.03f);c=max(c,-(r-0.19f));if(c<h.d){h.d=c;h.m=2;}
 h.d*=0.60f;return h;}
static inline Hit map(v3 p){Hit r;r.d=1;r.m=0;r.e=0; if(KIND==0)r=mHelix(p); else if(KIND==1)r=mWorm(p); else if(KIND==2)r=mEmbryo(p); else if(KIND==3)r=mChrom(p); else if(KIND==5)r=mGear(p); else r=mNuc(p);return r;}
static v3 grad(v3 p,float e){Hit a=map(p+V(e,-e,-e)),b=map(p+V(-e,-e,e)),c=map(p+V(-e,e,-e)),d=map(p+V(e,e,e));
 return nrm(V(a.d-b.d-c.d+d.d,-a.d-b.d+c.d+d.d,-a.d+b.d-c.d+d.d));}
// a dark studio: one big soft key above, a strip behind, faint fill
static v3 env(v3 d){float k=ss(0.55f,0.98f,dot(d,nrm(V(-0.45f,0.8f,0.35f))));float s=ss(0.35f,0.9f,dot(d,nrm(V(0.75f,0.15f,-0.75f))));float st=exp(-(d.x-0.55f)*(d.x-0.55f)*60)*ss(-.6f,.2f,d.y);
 return V(1.0f,0.97f,0.93f)*(k*2.6f)+V(0.62f,0.78f,1.0f)*(s*0.9f+st*0.8f)+V(0.030f,0.036f,0.046f)*(1+d.y);}

struct Surf{v3 alb;float rough;float sss;v3 sc;v3 em;float spec;};
static Surf surf(v3 p,Hit h,v3 n,v3 rd){Surf s;s.em=V(0,0,0);s.spec=0.045f;
 if(KIND==0){float b=h.m;s.alb=mix(V(0.80f,0.82f,0.86f),V(0.55f,0.60f,0.68f),b);s.alb*=0.82f+0.25f*noise(p*14.0f);s.rough=0.30f;s.sss=0.9f;s.sc=V(0.95f,0.80f,0.66f);s.em=V(2.6f,1.35f,0.5f)*h.e*h.e;}
 else if(KIND==3){float ash=h.m*0.5f;s.alb=mix(V(0.84f,0.85f,0.88f),V(0.16f,0.17f,0.19f),ash);s.alb*=0.75f+0.4f*noise(p*11.0f);s.rough=0.42f;s.sss=0.8f*(1-ash);s.sc=V(0.95f,0.82f,0.70f);s.em=V(5.0f,2.9f,1.3f)*h.e;}
 else if(KIND==2){float gold=h.m;s.alb=mix(V(0.62f,0.66f,0.72f)*h.e,V(0.95f,0.46f,0.10f),gold);{float gr=grains(p*17.0f,0.34f)*0.8f+grains(p*37.0f+4.0f,0.36f)*0.6f;s.alb*=0.40f+0.50f*fbm(p*5.0f)+0.42f*gr;}s.rough=0.34f;s.sss=1.15f;s.sc=mix(V(0.72f,0.82f,0.95f)*h.e,V(1.0f,0.42f,0.08f),gold);}
 else if(KIND==5){float br=noise(V(p.x*60,p.y*60,p.z*4));s.sss=0;s.sc=V(0,0,0);if(h.m>1.5f){s.alb=V(0.46f,0.008f,0.010f);s.rough=0.30f;s.spec=0.05f;}else{float k=h.m>0.5f?1.0f:0.0f;s.alb=V(1,1,1)*mix(0.26f,0.09f,k)*(0.94f+0.12f*br);s.rough=mix(0.29f,0.20f,k)+0.05f*br;s.spec=0.60f;}}
 else if(KIND==4){float g=h.m*0.5f;s.alb=mix(V(0.86f,0.88f,0.92f),V(0.40f,0.42f,0.46f),g);s.alb*=0.75f+0.45f*noise(p*19.0f);s.rough=0.36f;s.sss=0.9f;s.sc=mix(V(0.85f,0.90f,1.0f),V(0.7f,0.62f,0.55f),g);s.em=V(1.2f,0.75f,0.4f)*g*h.e;}
 else {s.alb=V(0.020f,0.023f,0.028f);s.rough=0.20f;s.sss=0.0f;s.sc=V(1,1,1);if(h.m<3.5f){s.alb=V(0.42f,0.44f,0.47f);s.rough=0.22f;s.sss=0.9f;s.sc=V(0.85f,0.92f,1.0f);}}
 return s;}
static float shadow(v3 p,v3 l,uniform float mx,uniform float k){float r=1,t=0.03f;for(uniform int i=0;i<64;i++){Hit h=map(p+l*t);r=min(r,k*h.d/0.60f/t+0.10f);t+=clamp(h.d*0.8f,0.012f,0.10f);if(all(r<0.02f||t>mx))break;}return ss(0.0f,1.0f,sat(r));}

// inside of the clear worm: march through, gather gut grain, eggs
static v3 wormInside(v3 p,v3 rd,varying float &tr){v3 c=V(0,0,0);float T=1;float dt=0.026f;
 for(uniform int i=0;i<26;i++){v3 q=p+rd*((i+0.5f)*dt);v3 w=wormLocal(q);float u=w.x/P[3];float r=wormRad(clamp(u,-1.0f,1.0f));float rr=sqrt(w.y*w.y+w.z*w.z);float in_=ss(0.0f,-0.03f,rr-r);
  float gz=w.z-0.03f*sin(u*9)+0.03f,gy=w.y-0.01f;float gd=sqrt(gy*gy+gz*gz);float gut=ss(0.115f,0.06f,gd)*ss(-0.93f,-0.8f,u)*ss(0.72f,0.6f,u);float lum=ss(0.026f,0.012f,gd)*gut;
  float bulb=ss(0.12f,0.09f,len(V((u-0.86f)*P[3],w.y,w.z)))+ss(0.09f,0.07f,len(V((u-0.95f)*P[3],w.y,w.z)));
  float gr=grains(q*30.0f,0.30f);float ex=floor(u*8.0f+0.5f);v3 e=V((u-ex/8.0f)*P[3]/0.15f,(w.y+0.01f)/0.10f,(w.z-0.125f)/0.095f);float el=len(e);float egg=ss(1.0f,0.86f,el)*(abs(ex)<4.0f?1.0f:0.0f);
  v3 em=V(0.70f,0.80f,0.95f)*(gr*1.3f+0.05f+bulb*0.7f)*in_; float ab=in_*(0.5f+gut*9.0f+bulb*2);em=mix(em,V(0.10f,0.095f,0.09f)*(0.2f+3.0f*gr)+V(0.8f,0.9f,1.0f)*lum,gut*in_);
  v3 ec=mix(V(0.75f,0.82f,0.92f),V(3.6f,1.5f,0.30f),P[4]);em=mix(em,ec*(0.35f+0.5f*grains(q*30.0f,0.4f)+0.9f*ss(0.5f,0.2f,el)+0.5f*ss(0.75f,0.95f,el)),egg);ab+=egg*5.0f;
  c+=em*(T*dt*3.4f);T*=exp(-ab*dt*2.4f);} tr=T;return c;}

export void setup(uniform int kind,uniform float tm,const uniform float P_[]){KIND=kind;TM=tm;for(uniform int i=0;i<600;i++)P[i]=P_[i];}
export void render(uniform int kind,uniform float tm,const uniform float P_[],const uniform float cam[],uniform int W,uniform int H,uniform int y0,uniform int y1,uniform int spp,uniform float out[]){
  uniform v3 ro={cam[0],cam[1],cam[2]},ta={cam[3],cam[4],cam[5]};uniform float roll=cam[7];
 uniform v3 f=ta-ro;uniform float fl=1/sqrt(f.x*f.x+f.y*f.y+f.z*f.z);f*=fl;uniform v3 up={sin(roll),cos(roll),0};
 uniform v3 r={f.y*up.z-f.z*up.y,f.z*up.x-f.x*up.z,f.x*up.y-f.y*up.x};r*=1/sqrt(r.x*r.x+r.y*r.y+r.z*r.z);uniform v3 u={r.y*f.z-r.z*f.y,r.z*f.x-r.x*f.z,r.x*f.y-r.y*f.x};
 uniform float hf=tan(cam[6]*0.5f*PI/180);uniform float far=cam[8];uniform float shellR=cam[9],shellK=cam[10],shY=cam[11];
 v3 L1=nrm(V(-0.45f,0.80f,0.35f)),L2=nrm(V(0.70f,0.25f,-0.72f));
 foreach_tiled(y=y0...y1,x=0...W){ v3 acc=V(0,0,0);float dep=0;
 for(uniform int s=0;s<spp;s++){ uniform float ox=((s*0.754877666f+0.25f)-floor(s*0.754877666f+0.25f)),oy=((s*0.569840296f+0.5f)-floor(s*0.569840296f+0.5f));
  float sx=((x+ox)/W*2-1)*hf*W/H,sy=(1-(y+oy)/H*2)*hf; v3 rd=nrm(V(f.x+r.x*sx+u.x*sy,f.y+r.y*sx+u.y*sy,f.z+r.z*sx+u.z*sy));v3 o=V(ro.x,ro.y,ro.z);
  float t=cam[12];Hit h;bool hit=false;h.d=1;h.m=0;h.e=0;float glow=0;
  for(uniform int i=0;i<210;i++){h=map(o+rd*t);if(h.d<0.00032f*t){hit=true;break;}glow+=(KIND==2||KIND==1||KIND==4?0.0f:h.e)*exp(-max(h.d,0.0f)*9)*0.02f;t+=h.d;if(t>far)break;}
  float vg=dot(rd.xyz,V(f.x,f.y,f.z)); v3 bg=V(0.0022f,0.0026f,0.0036f)*(1+2.0f*ss(0.86f,1.0f,vg))+V(0.010f,0.013f,0.018f)*pow(sat(dot(rd,nrm(V(0.5f,0.55f,-0.6f)))),6.0f);
  v3 c=bg; if(t>far)hit=false;
  if(hit){v3 p=o+rd*t;v3 n=grad(p,0.0012f*t+0.0006f);Surf q=surf(p,h,n,rd);
   float ao=0;float w=1;for(uniform int i=1;i<=4;i++){uniform float d=0.05f*i*i*0.55f;Hit a=map(p+n*d);ao+=w*max(d*0.7f-a.d,0.0f);w*=0.62f;}ao=exp(-ao*8.0f);
   float sh=shadow(p+n*0.01f,L1,3.0f,5.0f);
   // light through flesh: how thick is it toward each light
   float t1=0,t2=0;for(uniform int i=1;i<=3;i++){uniform float d=0.09f*i;Hit a=map(p+L1*d-n*0.02f),b=map(p+L2*d-n*0.02f);t1+=max(0.0f,-a.d);t2+=max(0.0f,-b.d);}t1=exp(-t1*9.0f);t2=exp(-t2*9.0f);
   float nl=dot(n,L1),nl2=dot(n,L2);float wr=0.35f*q.sss;
   v3 dif=V(1.0f,0.96f,0.90f)*(0.80f*sat((nl+wr)/(1+wr))*mix(sh,1.0f,0.15f*q.sss))+V(0.55f,0.72f,1.0f)*(0.50f*sat((nl2+wr)/(1+wr)))+V(0.030f,0.036f,0.048f)*(0.7f+0.5f*n.y)*ao;
   v3 tl=q.sc*(q.sss*(0.13f*t1*sat(-nl*0.6f+0.5f)+0.42f*t2*pow(sat(dot(rd,L2)*0.5f+0.62f),2.0f)));
   v3 rf=rd-n*(2*dot(rd,n));float fr=q.spec+(1-q.spec)*pow(1-sat(-dot(rd,n)),5.0f);
   v3 hv=nrm(L1-rd);float al=q.rough*q.rough;float nh=sat(dot(n,hv));float dn=nh*nh*(al*al-1)+1;float D=al*al/(PI*dn*dn);
   c=q.alb*dif*mix(ao,1.0f,0.25f)+tl*(0.55f+0.45f*ao)+env(nrm(rf+n*q.rough*0.4f))*(fr*mix(ao,1.0f,0.3f))+V(1,0.97f,0.93f)*(D*0.03f*sat(nl)*sh);
   if(kind==1&&h.m<3.5f){float tr;v3 in_=wormInside(p,nrm(rd-n*0.25f),tr);float ed=pow(1-sat(-dot(rd,n)),2.2f);c=in_*0.80f+V(0.010f,0.012f,0.016f)*tr+V(0.75f,0.86f,1.0f)*(ed*0.55f)+env(rf)*fr*0.5f+V(1,1,1)*(D*0.05f*sat(nl));}
   if(kind==2){ // a nucleus glowing inside each cell
    uniform int nn=(uniform int)P[0];float g=0;float gd=0;for(uniform int i=0;i<nn;i++){const uniform float*uniform cc=&P[8+i*6];v3 oc=V(cc[0],cc[1],cc[2])-o;float b=dot(oc,rd);float d2=dot(oc,oc)-b*b;uniform float nr=cc[3]*0.46f;if(abs(b-t)<cc[3]*1.7f){float v=exp(-d2/(nr*nr)*1.5f)*exp(-(b-t)*0.5f);gd=max(gd,v*cc[4]);g=max(g,v*cc[5]*(1-cc[4]));}}
    float gn=0.55f+0.9f*noise((p+rd*0.2f)*15.0f+TM*0.2f);c+=V(0.70f,0.84f,1.0f)*(g*0.20f*gn)+V(1.0f,0.45f,0.09f)*(gd*0.85f*gn);}
   c+=q.em; float fog=1-exp(-max(t-cam[13],0.0f)*cam[14]);c=mix(c,bg,fog);} else t=far;
  c+=V(1.0f,0.58f,0.26f)*min(glow*0.35f,0.25f);
  // a clear skin round everything (egg shell or nuclear envelope): only its edge catches light
  if(shellR>0){v3 oo=o;oo.y/=shY;v3 dd=rd;dd.y/=shY;float a=dot(dd,dd),b=dot(oo,dd),cc=dot(oo,oo)-shellR*shellR;float D=b*b-a*cc;if(D>0){float sq=sqrt(D);float ta0=(-b-sq)/a,tb=(-b+sq)/a;
    for(uniform int i=0;i<2;i++){float tt=i==0?tb:ta0;if(tt>0.02f&&tt<t){v3 p=o+rd*tt;v3 n=nrm(V(p.x,p.y/(shY*shY),p.z));n=nrm(n+(V(noise(p*4),noise(p*4+5),noise(p*4+11))-0.5f)*0.10f);float ct=abs(dot(rd,n));float fr=pow(1-ct,3.2f);v3 rf=rd-n*(2*dot(rd,n));c=c*(1-0.35f*fr*shellK)+(env(rf)*(0.012f+0.30f*fr)+V(0.5f,0.65f,0.9f)*(fr*fr*0.42f+0.0015f))*shellK;}}}}
  acc+=V(max(c.x,0.0f),max(c.y,0.0f),max(c.z,0.0f));dep+=t;}
 acc/=spp;dep/=spp;varying int64 k=((varying int64)(y-y0)*W+x)*4;
 out[k]=acc.x;
 out[k+1]=acc.y;
 out[k+2]=acc.z;
 out[k+3]=dep; }}
// dust: x,y in pixels, radius, depth, rgb: soft discs added where nothing nearer covers them
export void splat(uniform int W,uniform int H,uniform int n,const uniform float D[],const uniform float dep[],uniform float img[]){
 for(uniform int i=0;i<n;i++){const uniform float*uniform d=&D[i*8];uniform float R=max(d[2],0.7f);uniform int x0=max(0,(uniform int)(d[0]-R-1)),x1=min(W,(uniform int)(d[0]+R+2)),y0=max(0,(uniform int)(d[1]-R-1)),y1=min(H,(uniform int)(d[1]+R+2));if(x0>=x1||y0>=y1)continue;
  for(uniform int y=y0;y<y1;y++)foreach(x=x0...x1){float r=sqrt((x-d[0])*(x-d[0])+(y-d[1])*(y-d[1]))/R;float a=ss(1.0f,0.72f,r)*(0.8f+0.35f*ss(0.5f,0.95f,r));if(dep[y*W+x]>d[3]&&a>0){uniform float*uniform o=&img[(y*W)*3];

   o[x*3]+=a*d[4];

   o[x*3+1]+=a*d[5];

   o[x*3+2]+=a*d[6];}}}}
