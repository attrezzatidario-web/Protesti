#!/usr/bin/env python3
# Crea modello.js da un .pro esportato da ProPresenter (una diapositiva con «Text» + «Traduzione»).
# Uso: python3 strumenti/modello.py "Canto.pro" modello.js
import sys,base64,json
def varint(b,i):
    r=0;s=0
    while True:
        c=b[i];i+=1;r|=(c&0x7f)<<s;s+=7
        if c<0x80:return r,i
def parse(b):
    i=0;out=[]
    while i<len(b):
        k0=i;k,i=varint(b,i);f=k>>3;t=k&7
        if t==0:v,i=varint(b,i)
        elif t==1:v=b[i:i+8];i+=8
        elif t==5:v=b[i:i+4];i+=4
        elif t==2:l,i=varint(b,i);v=b[i:i+l];i+=l
        out.append((f,t,v,b[k0:i]))
    return out
b=open(sys.argv[1],'rb').read()
top=parse(b)
cue=[x for x in top if x[0]==13][0][2]
f8=[x for x in top if x[0]==8][0][3]
f17=[x for x in top if x[0]==17][0][3]
groups={}
for g in [x for x in top if x[0]==12]:
    grp=[x for x in parse(g[2]) if x[0]==1][0][2]
    gp={x[0]:x for x in parse(grp)}
    name=gp[2][2].decode()
    if 5 in gp: groups[name]=parse(gp[5][2])[0][2].decode()
out={'cue':base64.b64encode(cue).decode(),'top8':base64.b64encode(f8).decode(),'top17':base64.b64encode(f17).decode(),'groupIds':groups}
open(sys.argv[2],'w').write('/* Modello estratto da una presentazione esportata da ProPresenter (una diapositiva con «Text» + «Traduzione»). Generato da strumenti/modello.py */\nwindow.PP_TEMPLATE = '+json.dumps(out,indent=1)+';\n')
print(groups, len(cue))
