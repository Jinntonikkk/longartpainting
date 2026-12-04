import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
rng=np.random.default_rng(5)
src=Image.open(sys.argv[1]).convert('RGBA'); W,H=src.size
A=np.array(src.getchannel('A'),dtype=float)/255
solid=A>0.5
top=np.array([np.argmax(solid[:,x]) if solid[:,x].any() else H for x in range(W)])
def smooth(n,scale,amp):
    k=max(1,int(n/scale)); pts=rng.uniform(-1,1,k+3)
    xs=np.linspace(0,k,n); i=xs.astype(int); f=xs-i; f=f*f*(3-2*f)
    return amp*(pts[i]*(1-f)+pts[i+1]*f)
wid=float(sys.argv[3]); style=sys.argv[4] if len(sys.argv)>4 else 'paper'
w=wid+smooth(W,420,wid*0.32)+smooth(W,70,wid*0.12)+rng.uniform(-2.5,2.5,W)
w=np.clip(w,wid*0.45,wid*1.7)
inner=top+w
yy=np.arange(H)[:,None]
# ragged, slightly fibrous inner edge
jit=np.array(Image.fromarray((rng.uniform(0,255,(H,W))).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)),dtype=float)/255-0.5
d=inner[None,:]-yy+jit*5
band=np.clip(d/1.6,0,1)*A
# extra hairs poking out of the outer edge
hair=Image.new('L',(W,H),0); dr=ImageDraw.Draw(hair)
if style=='canvas':
    # frayed threads: straight-ish warp ends sticking up, a few loose weft threads lying along the edge
    for x0 in rng.choice(W,520,replace=False):
        y0=top[x0]+rng.uniform(1,5); L=rng.uniform(8,26); ang=-np.pi/2+rng.normal(0,0.12)
        dr.line([(x0,y0),(x0+np.cos(ang)*L*1.6,y0+np.sin(ang)*L)],fill=int(rng.uniform(170,245)),width=3)
    for x0 in rng.choice(W,60,replace=False):
        y0=top[x0]+rng.uniform(-3,2); L=rng.uniform(30,80)
        dr.line([(x0,y0),(x0+L,y0+rng.uniform(-4,4))],fill=int(rng.uniform(160,230)),width=3)
else:
  for x0 in rng.choice(W,420,replace=False):
    y0=top[x0]+rng.uniform(0,3); L=rng.uniform(5,17); ang=-np.pi/2+rng.normal(0,0.7)
    pts=[]
    for k in range(5):
        s=k/4*L; ang+=rng.normal(0,0.2); pts.append((x0+np.cos(ang)*s*1.6,y0+np.sin(ang)*s))
    dr.line(pts,fill=int(rng.uniform(150,235)),width=2)
hairA=np.array(hair.filter(ImageFilter.GaussianBlur(0.6)),dtype=float)/255
alpha=np.clip(np.maximum(band,hairA*(yy<inner[None,:])),0,1)
# shading: soft shadow on the white next to the pink edge, faint grey rim on the outer torn edge
dist_in=np.clip(d,0,None)
shade=1-0.20*np.exp(-dist_in/7)
dist_out=np.clip(yy-top[None,:],0,None)
shade*=1-0.07*np.exp(-dist_out/3)
rgb=np.clip(shade*255,0,255).astype(np.uint8)
out=np.dstack([rgb,rgb,rgb,(alpha*255).astype(np.uint8)])
Image.fromarray(out,'RGBA').save(sys.argv[2],'WEBP',quality=90,method=6)
print('band native px', w.min().round(), w.mean().round(), w.max().round())
