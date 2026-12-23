import sys; sys.path.insert(0,"/tmp/zig")
from PIL import Image
# sheet.py out cols scale files...
out,cols,sc=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]); F=[Image.open(f).convert("RGB") for f in sys.argv[4:]]
w,h=int(F[0].width*sc),int(F[0].height*sc); R=(len(F)+cols-1)//cols; S=Image.new("RGB",(w*cols,h*R))
for i,f in enumerate(F): S.paste(f.resize((w,h),Image.LANCZOS),((i%cols)*w,(i//cols)*h))
S.save(out)
