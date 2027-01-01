from PIL import Image,ImageFilter,ImageDraw
import json,os,base64,numpy as np
D='art-sources/makehuman/textures/skin_';out={}
for k,f in(('m0','young_caucasian_male2_bare'),('m1','young_african_male_bare'),('f0','young_caucasian_female_bare'),('f1','young_african_female_bare')):
    im=Image.open(D+f+'.jpg').convert('RGB');o=Image.new('RGB',(1344,1434))
    o.paste(im.crop((0,0,round(2048*.78),2048)).resize((640,1434),3),(0,0));o.paste(im.crop((round(2048*.635),round(2048*.16),2048,round(2048*.86))).resize((704,1434),3),(640,0))
    fl=im.getpixel((620,400));d=ImageDraw.Draw(o);b=o.filter(ImageFilter.GaussianBlur(26));mk=Image.new('L',o.size,0);ImageDraw.Draw(mk).rectangle((110,336,515,875),fill=255);mk=mk.filter(ImageFilter.GaussianBlur(12));o.paste(b,(0,0),mk)
    d.rectangle((0,504,128,665),fill=fl);d.polygon([(312,903),(200,1204),(420,1204)],fill=fl);d.rectangle((1285,1190,1344,1434),fill=fl);d.rectangle((524,280,639,1204),fill=fl)
    p=f'art-sources/a/skin3_{k}.jpg';o.save(p,quality=84,optimize=True)
    a=(np.asarray(im.crop((1700,900,1800,960)))/255.)**2.2;b=(np.asarray(im.crop((300,1300,500,1650)))/255.)**2.2
    out[k]=[[round(float(x),4) for x in a.mean((0,1))],[round(float(x),4) for x in b.mean((0,1))]];print(k,os.path.getsize(p)//1024,out[k])
