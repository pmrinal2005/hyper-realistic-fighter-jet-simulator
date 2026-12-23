import sys; from PIL import Image
out,x,y,w,h,z,*fs=sys.argv[1:]; x,y,w,h,z=map(int,(x,y,w,h,z)); ims=[Image.open('/tmp/qa/'+f).convert('RGB').crop((x,y,x+w,y+h)).resize((w*z,h*z),0) for f in fs]
o=Image.new('RGB',(sum(i.width for i in ims)+8*(len(ims)-1),h*z),(255,0,255)); X=0
for i in ims: o.paste(i,(X,0)); X+=i.width+8
o.save('/tmp/qa/'+out)
