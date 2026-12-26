# Картинка снега из snow.py → pc/game/tex
import os
import numpy as np
from PIL import Image
T=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../game/tex/')
gx,gy,g=np.load('g.npy'); N=2048
def down(z): return np.asarray(Image.fromarray(z.astype(np.float32)).resize((1024,1024),Image.BOX))
nx=down(-gx)*0.6; ny=down(gy)*0.6; a=1-down(g)*0.95
rng=np.random.default_rng(3); ro=0.80+0.06*(down(g))
at=np.zeros((2048,2048),np.float32); at[:1024,:1024]=nx*.5+.5; at[:1024,1024:]=ny*.5+.5; at[1024:,:1024]=ro; at[1024:,1024:]=a
im=Image.fromarray((np.clip(at,0,1)*255+.5).astype(np.uint8)).convert('RGB')
im.save(T+'snow_n.webp',quality=90,method=6)
Image.open('snow.png').save(T+'snow.webp',quality=90,method=6)
for f in ('snow.webp','snow_n.webp'): print(f,os.path.getsize(T+f))
print('nx std',nx.std(),'a',a.mean(),a.min())
