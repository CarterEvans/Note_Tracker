import sys,glob,os,numpy as np,onnxruntime as ort,pickle,time
sys.path.insert(0,"/tmp/models/bachi")
from inference import extract_pianoroll
from pathlib import Path
model,src,dst=sys.argv[1:4];os.makedirs(dst,exist_ok=True)
v=pickle.load(open("/tmp/models/ckpt/classical_film_kdec/vocab.pkl","rb"))
inv={k:{i:n for n,i in v[k+"_to_idx"].items()} for k in["root","quality"]}
s=ort.InferenceSession(model,providers=["CPUExecutionProvider"]);SEG=384;t0=time.time()
for f in sorted(glob.glob(src+"/*.mid")):
  pr=extract_pianoroll(Path(f),12).T.astype(np.float32);n=pr.shape[0];R=[];Q=[];Bs=[]
  for i in range(0,n,SEG):
    seg=pr[i:i+SEG];L=seg.shape[0];x=np.zeros((1,SEG,88),np.float32);x[0,:L]=seg;val=np.zeros((1,SEG),bool);val[0,:L]=True
    r,q,b=s.run(None,{"roll":x,"valid":val});R+=list(r[0]);Q+=list(q[0]);Bs+=list(b[0])
  nt=int(np.ceil(n/6));R,Q,Bs=R[:nt],Q[:nt],Bs[:nt];lines=[];cur=None
  for t,(r,q,b) in enumerate(zip(R,Q,Bs)):
    if (r,q,b)!=cur:cur=(r,q,b);lines.append(f"{t*0.5:.2f} {inv['root'][r]}_{inv['quality'][q]}_{inv['root'].get(b,b)}")
  open(os.path.join(dst,Path(f).stem+".txt"),"w").write("\n".join(lines)+"\n")
print("secs",time.time()-t0)
