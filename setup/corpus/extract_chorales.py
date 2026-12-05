import json,sys
from music21 import corpus,key
out=[];seen=set()
for p in corpus.getComposer('bach'):
    try:
        s=corpus.parse(p)
    except Exception as e: continue
    parts=s.parts
    if len(parts)!=4: continue
    try:
        k=s.analyze('key')
    except Exception: continue
    ks=s.recurse().getElementsByClass(key.KeySignature)
    if not ks or k.mode!='major': continue
    f=ks[0].sharps
    if key.KeySignature(f).asKey('major').tonic.name!=k.tonic.name: continue
    notes=[]
    for i,pt in enumerate(parts):
        for n in pt.flatten().notes:
            ps=[x.midi for x in (n.pitches)]
            for m in ps:
                if n.tie is not None and n.tie.type in('stop','continue'):
                    # extend previous
                    for q in reversed(notes):
                        if q['midi']==m and q['part']==i: q['dur']+=int(n.quarterLength*1000);break
                    continue
                notes.append({'t':int(float(n.offset)*1000),'midi':m,'left':1 if i==3 else 0,'dur':int(n.quarterLength*1000),'part':i})
    notes.sort(key=lambda x:(x['t'],x['midi']))
    sig=tuple((x['t'],x['midi']) for x in notes[:40])
    if sig in seen: continue
    seen.add(sig)
    for x in notes: del x['part']
    out.append({'id':str(p).split('/corpus/')[-1],'fifths':f,'notes':notes})
json.dump(out,open('chorales.json','w'))
print(len(out))
