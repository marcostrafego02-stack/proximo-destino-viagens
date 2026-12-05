import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import RBFInterpolator
src=Image.open('/home/claude/kit/03_Globo/textura_360_ilustrativa.png').convert('RGB')
W,H=src.size
# (lat, lon, src_x, src_y) — measured on the AI texture
P=[(-6,-35,654,480),(-4.7,-81.3,402,462),(-56,-67.3,475,740),(9,-79.5,425,398),
(5,-52.3,575,437),(-13,-38.5,638,530),(-20.3,-40.3,615,560),(-23,-42,598,572),(-24,-46.3,575,590),(-27.6,-48.5,550,618),(-30,-50.3,535,640),(-35,-56.5,500,650),
(14.7,-17.5,727,350),(36,-5.6,792,255),(48.4,-4.5,812,207),(42.9,-9.3,780,227),(11.8,51.3,1080,395),
(-34.8,20,920,635),(-12,49.3,1072,522),(-25.6,45.1,1050,592),(30,32.5,990,297),(38,16,910,250),
(12.6,43.3,1047,380),(50,-5.7,787,192),(22.5,59.8,1115,332),(4,9.7,867,425),
(22.9,-109.9,267,322),(25.1,-80.9,415,312),(46.6,-53,562,202),(55,-163,5,172),(48.4,-124.7,210,200),
(59.8,-43.9,595,135),(19.9,-155.6,65,342),(65.6,-168,30,87),
(8.08,77.55,1220,412),(7.5,80.7,1235,417),(1.3,103.8,1335,450),(34.5,127,1495,270),(51,156.7,1635,190),
(22.3,114.2,1400,345),(8.6,104.8,1380,390),(35.7,139.7,1555,260),
(-26.1,113.2,1395,572),(-10.7,142.5,1560,512),(-39.1,146.4,1572,665),(-28.6,153.6,1617,585),
(-43.6,146.8,1577,690),(-34.4,115.1,1402,637),(-34.4,172.7,1715,637)]
def exp(la,lo): return ((lo+180)/360*W,(90-la)/180*H)
E=np.array([exp(a,b) for a,b,_,_ in P]); S=np.array([(x,y) for *_,x,y in P],float)
D=S-E
# poles: anchor to mean x shift, zero y shift
mx=D[:,0].mean()
pe=[(x,y) for x in np.linspace(0,W,13) for y in (0,H)]
E=np.vstack([E,pe]); D=np.vstack([D,[(mx,0)]*len(pe)])
# wrap
E3=np.vstack([E,E+[W,0],E-[W,0]]); D3=np.vstack([D,D,D])
f=RBFInterpolator(E3,D3,kernel='thin_plate_spline',smoothing=5)
OW,OH=2048,1024
gx,gy=np.meshgrid((np.arange(OW)+.5)/OW*W,(np.arange(OH)+.5)/OH*H)
q=np.column_stack([gx.ravel(),gy.ravel()])
d=np.vstack([f(q[i:i+200000]) for i in range(0,len(q),200000)])
sx=(q[:,0]+d[:,0])%W; sy=np.clip(q[:,1]+d[:,1],0,H-1)
a=np.asarray(src).astype(np.float32)
x0=np.floor(sx).astype(int); y0=np.floor(sy).astype(int); fx=(sx-x0)[:,None]; fy=(sy-y0)[:,None]
x1=(x0+1)%W; y1=np.minimum(y0+1,H-1)
out=a[y0,x0]*(1-fx)*(1-fy)+a[y0,x1]*fx*(1-fy)+a[y1,x0]*(1-fx)*fy+a[y1,x1]*fx*fy
img=Image.fromarray(out.reshape(OH,OW,3).clip(0,255).astype(np.uint8))
img.save('/home/claude/work/earth_aligned.png')
chk=img.copy(); dr=ImageDraw.Draw(chk)
for la,lo,n in [(-3.73,-38.52,'FOR'),(-19.92,-43.94,'BH'),(48.86,2.35,'PAR'),(40.71,-74,'NYC'),(25.2,55.27,'DXB'),(-33.87,151.2,'SYD'),(35.68,139.7,'TOK'),(-33.92,18.42,'CPT'),(-12.05,-77.04,'LIM'),(51.5,-.12,'LON'),(4.17,73.5,'MLE'),(41.9,12.5,'ROM'),(-22.9,-43.2,'RIO'),(-3.85,-32.42,'FEN'),(-2.5,-43,'LEN'),(-29.4,-50.9,'GRA'),(-2.8,-40.5,'JERI'),(19.4,-99.1,'MEX'),(-34.6,-58.4,'BUE'),(30,31.2,'CAI'),(1.3,103.8,'SIN'),(55.75,37.6,'MOS')]:
  x=(lo+180)/360*OW; y=(90-la)/180*OH; dr.ellipse([x-4,y-4,x+4,y+4],outline=(255,0,0),width=2); dr.text((x+6,y-6),n,fill=(255,255,0))
chk.save('/home/claude/work/aligned_check.jpg',quality=80)
