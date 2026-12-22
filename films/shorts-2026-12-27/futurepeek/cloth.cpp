#include <cmath>
#include <vector>
#include <algorithm>
typedef float f;struct V{f x,y,z;};static V op(V a,V b,f s){return{a.x+b.x*s,a.y+b.y*s,a.z+b.z*s};}static f dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
// a ring of cloth hung from row 0. rest: R*C*3, x,xp: state, top: C*3, caps: n*(a3,b3,ra,rb), returns new state after one frame
extern "C" void step(int R,int C,const f*rest,f*X,f*Xp,const f*top0,const f*top1,const f*c0,const f*c1,int nc,int sub,f dt,f wx,f wy,f stiff,f drag,int seed){
 V*x=(V*)X,*xp=(V*)Xp;const V*r=(const V*)rest;f h=dt/sub;auto id=[&](int i,int j){return i*C+((j%C)+C)%C;};
 struct K{int a,b;f l,k;};static std::vector<K> ks;static int hr=0;if(hr!=R*1000+C){hr=R*1000+C;ks.clear();auto ad=[&](int a,int b,f k){V d=op(r[a],r[b],-1);ks.push_back({a,b,(f)sqrt(dot(d,d)),k});};
  for(int i=0;i<R;i++)for(int j=0;j<C;j++){if(i+1<R)ad(id(i,j),id(i+1,j),1);ad(id(i,j),id(i,j+1),.95f);if(i+1<R){ad(id(i,j),id(i+1,j+1),.45f);ad(id(i,j+1),id(i+1,j),.45f);}if(i+2<R)ad(id(i,j),id(i+2,j),.22f);ad(id(i,j),id(i,j+2),.10f);ad(id(i,j),id(i,j+4),.03f);}}
 for(int s=0;s<sub;s++){f u=(s+1.f)/sub;for(int j=0;j<C;j++)for(int i=0;i<2;i++){int q=i*C+j;const V*a=(const V*)top0,*b=(const V*)top1;x[q]=xp[q]=op(a[q],op(b[q],a[q],-1),u);}
  f dm=exp(-drag*h);for(int q=2*C;q<R*C;q++){V v=op(x[q],xp[q],-1);xp[q]=x[q];f n=sin(x[q].z*9+seed*.21f+x[q].x*7)*.5f+.5f;x[q]={x[q].x+v.x*dm+wx*n*h*h,x[q].y+v.y*dm+wy*n*h*h,x[q].z+v.z*dm-9.81f*h*h};}
  std::vector<V>A(nc),B(nc);std::vector<f>ra(nc),rb(nc);for(int c=0;c<nc;c++){const f*p=c0+c*8,*q=c1+c*8;auto l=[&](int k){return p[k]+(q[k]-p[k])*u;};A[c]={l(0),l(1),l(2)};B[c]={l(3),l(4),l(5)};ra[c]=l(6);rb[c]=l(7);}
  for(int it=0;it<14;it++){for(auto&k:ks){V d=op(x[k.b],x[k.a],-1);f l=sqrt(dot(d,d))+1e-9f;bool pa=k.a<2*C,pb=k.b<2*C;if(pa&&pb)continue;f e=(l-k.l)/l*k.k*(k.k<.5f?stiff:1);if(pa)x[k.b]=op(x[k.b],d,-e);else if(pb)x[k.a]=op(x[k.a],d,e);else{x[k.a]=op(x[k.a],d,e*.5f);x[k.b]=op(x[k.b],d,-e*.5f);}}
   if(it%3==2)for(int q=2*C;q<R*C;q++)for(int c=0;c<nc;c++){V ab=op(B[c],A[c],-1),ap=op(x[q],A[c],-1);f t=std::min(1.f,std::max(0.f,dot(ap,ab)/dot(ab,ab)));V p=op(A[c],ab,t),d=op(x[q],p,-1);f l=sqrt(dot(d,d))+1e-9f,rr=ra[c]+(rb[c]-ra[c])*t;if(l<rr){V nx=op(p,d,rr/l);V mv=op(nx,x[q],-1);x[q]=nx;xp[q]=op(xp[q],mv,.75f);}}}}}
