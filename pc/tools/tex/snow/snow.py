# Снег: мягкие бугры, комочки, зернистость. Без тёмных закорючек: их было видно каждые два с половиной метра
import numpy as np
from PIL import Image
N=2048; H=1024
rng=np.random.default_rng(11)
f=np.fft.fftfreq(N)*N; fx,fy=np.meshgrid(f,f); k=np.hypot(fx,fy); k[0,0]=1
def band(lo,hi,p=0.0):
    w=np.exp(-0.5*((np.log(k)-np.log(np.sqrt(lo*hi)))/(0.5*np.log(hi/lo)))**2)*k**(-p); w[0,0]=0
    z=np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((N,N)))*w)); return z/z.std()
# плитка 2 метра: 1 период = 2 м. Высота в миллиметрах
h=5.2*band(2,6)+2.4*band(8,20)+0.75*band(30,70)+0.30*band(120,300)+0.16*band(400,800)
# комочки снега: редкие, от одного до трёх сантиметров
yy,xx=np.mgrid[0:N,0:N].astype(np.float32); L=np.zeros((N,N),np.float32)
for _ in range(900):
    r=rng.choice([5,6,8,11,15],p=[.36,.28,.2,.11,.05])*rng.uniform(.8,1.2); x,y=rng.uniform(0,N,2); R=int(r*2.2)+2
    X=(np.arange(int(x)-R,int(x)+R+1)); Y=(np.arange(int(y)-R,int(y)+R+1)); a=rng.uniform(0,np.pi); e=rng.uniform(.7,1)
    gx,gy=np.meshgrid(X-x,Y-y); u=(gx*np.cos(a)+gy*np.sin(a))/r; v=(-gx*np.sin(a)+gy*np.cos(a))/(r*e); d=np.clip(1-(u*u+v*v),0,1)**0.7*r*0.42*(2000/N)*rng.uniform(.35,1)
    ix=np.ix_(Y%N,X%N); L[ix]=np.maximum(L[ix],d)
h=h+L*0.8
mm=2000/N
gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*mm); gy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*mm)
def blur(z,s): return np.real(np.fft.ifft2(np.fft.fft2(z)*np.exp(-2*(np.pi*k*s/N)**2)))
cav=np.clip((blur(h,24)-h)/4.0,-1,1)*0.55+np.clip((blur(h,6)-h)/1.0,-1,1)*0.45   # впадины темнее
np.save('h.npy',h.astype(np.float32))
g=np.clip(cav,0,1)
base=np.array([0.905,0.925,0.955]); shade=np.array([0.74,0.80,0.90])
c=base[None,None]*(1-0.55*g[...,None])+shade[None,None]*(0.55*g[...,None])
c=c*(1+0.012*band(300,900)[...,None]); c=np.clip(c,0,1)
s=np.where(c<=0.0031308,c*12.92,1.055*c**(1/2.4)-0.055)
Image.fromarray((np.clip(s,0,1)*255+.5).astype(np.uint8)).resize((1024,1024),Image.LANCZOS).save('snow.png')
print('наклон',np.abs(gx).mean(),np.percentile(np.abs(gx),99),'цвет',s.mean((0,1)))
np.save('g.npy',np.stack([gx,gy,g]).astype(np.float32))
