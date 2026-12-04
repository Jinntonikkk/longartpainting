import numpy as np, sys
from PIL import Image
N=840; rng=np.random.default_rng(3); P=6     # thread pitch in tile px (=3 CSS px at 420px tile)
n=N//P
y,x=np.mgrid[0:N,0:N].astype(float)
# per-thread thickness / brightness variation and occasional slubs
tw=1+0.18*rng.standard_normal(n); tb=1+0.05*rng.standard_normal(n)
ww=1+0.18*rng.standard_normal(n); wb=1+0.05*rng.standard_normal(n)
ci=(x//P).astype(int)%n; ri=(y//P).astype(int)%n
fx=(x%P)/P-0.5; fy=(y%P)/P-0.5
warp=np.clip(1-(np.abs(fx)/(0.42*tw[ci]))**2,0,1)**0.6*tb[ci]   # vertical threads
weft=np.clip(1-(np.abs(fy)/(0.42*ww[ri]))**2,0,1)**0.6*wb[ri]   # horizontal threads
over=((ci+ri)%2==0)
# thread on top shows along its length, shaded toward the crossing ends
along_w=np.cos(fy*np.pi)**0.5; along_f=np.cos(fx*np.pi)**0.5
h=np.where(over, warp*along_w, weft*along_f)
h=np.maximum(h,0.55*np.where(over,weft,warp))
base=np.array([241,235,222],float)
lum=0.86+0.17*h
img=np.clip(base[None,None,:]*lum[...,None],0,255).astype(np.uint8)
Image.fromarray(img).save(sys.argv[1],'WEBP',quality=88,method=6)
