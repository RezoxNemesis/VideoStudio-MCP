#include <cstdio>
#include <cmath>
#include <vector>
#include <random>
#include <algorithm>
using namespace std;typedef float f;
extern "C" void erode(f*h,int n,int drops,int seed){mt19937 g(seed);uniform_real_distribution<f>U(0,1);const int R=3;vector<int>ox,oy;vector<f>w;f sw=0;for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){f d=sqrt(f(x*x+y*y));if(d<R){ox.push_back(x);oy.push_back(y);w.push_back(R-d);sw+=R-d;}}for(auto&q:w)q/=sw;
 for(int k=0;k<drops;k++){f x=U(g)*(n-9)+4,y=U(g)*(n-9)+4,dx=0,dy=0,sp=1,wa=1,sd=0;for(int s=0;s<64;s++){int i=x,j=y;f u=x-i,v=y-j;f a=h[j*n+i],b=h[j*n+i+1],c=h[(j+1)*n+i],d=h[(j+1)*n+i+1];f gx=(b-a)*(1-v)+(d-c)*v,gy=(c-a)*(1-u)+(d-b)*u,H=a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v;dx=dx*.05f-gx*.95f;dy=dy*.05f-gy*.95f;f l=sqrt(dx*dx+dy*dy);if(l<1e-9)break;dx/=l;dy/=l;x+=dx;y+=dy;if(x<R+1||y<R+1||x>n-R-3||y>n-R-3)break;
  int I=x,J=y;f U2=x-I,V2=y-J;f H2=h[J*n+I]*(1-U2)*(1-V2)+h[J*n+I+1]*U2*(1-V2)+h[(J+1)*n+I]*(1-U2)*V2+h[(J+1)*n+I+1]*U2*V2;f dh=H2-H;f cap=max(-dh,.01f)*sp*wa*4;if(sd>cap||dh>0){f dep=dh>0?min(dh,sd):(sd-cap)*.3f;sd-=dep;h[j*n+i]+=dep*(1-u)*(1-v);h[j*n+i+1]+=dep*u*(1-v);h[(j+1)*n+i]+=dep*(1-u)*v;h[(j+1)*n+i+1]+=dep*u*v;}else{f er=min((cap-sd)*.3f,-dh);for(size_t q=0;q<w.size();q++){h[(j+oy[q])*n+i+ox[q]]-=er*w[q];}sd+=er;}sp=sqrt(max(0.f,sp*sp-dh*4));wa*=.99f;}}}
