import sys
def varint(b,i):
    r=0;s=0
    while True:
        c=b[i];i+=1;r|=(c&0x7f)<<s;s+=7
        if c<0x80:return r,i
def parse(b):
    i=0;out=[]
    while i<len(b):
        k,i=varint(b,i);f=k>>3;t=k&7
        if t==0:v,i=varint(b,i);out.append((f,0,v))
        elif t==1:out.append((f,1,b[i:i+8]));i+=8
        elif t==5:out.append((f,5,b[i:i+4]));i+=4
        elif t==2:
            l,i=varint(b,i);out.append((f,2,b[i:i+l]));i+=l
        else: raise ValueError
    return out
def show(b,d=0,maxd=99):
    for f,t,v in parse(b):
        p='  '*d
        if t==2:
            sub=None
            try:
                sub=parse(v)
                if not sub: sub=None
            except Exception: sub=None
            txt=None
            try:
                txt=v.decode('utf8')
                if not all(c.isprintable() or c in '\n\r\t' for c in txt): txt=None
            except: pass
            if txt is not None and (sub is None or len(txt)>0 and txt.isprintable()):
                print(f"{p}{f}: {txt[:120]!r}")
            elif sub is not None and d<maxd:
                print(f"{p}{f} {{  ({len(v)}b)");show(v,d+1,maxd);print(f"{p}}}")
            else: print(f"{p}{f}: bytes[{len(v)}] {v[:20].hex()}")
        elif t==0: print(f"{p}{f}= {v}")
        else:
            import struct
            print(f"{p}{f}~ {struct.unpack('<d' if t==1 else '<f',v)[0]}")
show(open(sys.argv[1],'rb').read())
