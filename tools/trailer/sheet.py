# contact sheet: python3 tools/trailer/sheet.py out.jpg cols shot[:step] ...
import sys,glob
from PIL import Image, ImageDraw
out,cols,names=sys.argv[1],int(sys.argv[2]),sys.argv[3:]; ims=[]
for n in names:
    n,_,k=n.partition(':'); fs=sorted(glob.glob(f'shots/tr/{n}/*.jpg'))[::int(k or 1)]
    for f in fs:
        i=Image.open(f).convert('RGB').resize((480,270)); ImageDraw.Draw(i).text((6,4),n+' '+f[-9:-4],fill=(255,255,0)); ims.append(i)
s=Image.new('RGB',(cols*480,((len(ims)+cols-1)//cols)*270))
for k,i in enumerate(ims): s.paste(i,((k%cols)*480,(k//cols)*270))
s.save(out,quality=88); print(len(ims),s.size)
