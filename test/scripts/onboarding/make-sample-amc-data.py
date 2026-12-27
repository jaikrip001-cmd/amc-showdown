# Makes 25 made-up AMC 10 problems, so battles have questions without the real data. Needs Pillow.
# python3 make-sample-amc-data.py <folder>
from PIL import Image, ImageDraw, ImageFont
import json, os, sys
out=sys.argv[1]; os.makedirs(out+"/images",exist_ok=True)
ps=[]
for n in range(1,26):
    i=Image.new('RGB',(1000,260),'white'); d=ImageDraw.Draw(i)
    f=ImageFont.load_default(26)
    d.text((20,20),f"{n}. What is the value of {n} + 2 x 3?",fill='black',font=f)
    d.text((20,150),"(A) %d      (B) 12      (C) 90      (D) 45      (E) 1"%(n+6),fill='black',font=f)
    id=f"10-2020AMC10A-{n:02d}"; i.save(f"{out}/images/{id}.png")
    ps.append(dict(id=id,level=10,exam="2020 AMC 10A",year=2020,num=n,ans="A",sol=""))
json.dump({"problems":ps},open(out+"/problems.idx","w"))
