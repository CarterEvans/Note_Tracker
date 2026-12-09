import sys,torch,yaml,pickle
sys.path.insert(0,"/tmp/models/bachi")
from inference import load_vocabs
from models.variants import build_model,_to_patch_input
import torch.nn as nn
ck=sys.argv[1];out=sys.argv[2]
cfg=yaml.safe_load(open(ck+"/config.yaml"));voc=load_vocabs(ck+"/vocab.pkl")
m=build_model(cfg["experiment"],cfg["model"],voc,use_key=False);m.load_state_dict(torch.load(ck+"/best_model.pt",map_location="cpu",weights_only=True));m.eval()
class W(nn.Module):
  def __init__(s,m):super().__init__();s.m=m.inner
  def forward(s,x,valid):
    M=s.m;x=_to_patch_input(x)
    H,bl=M._encode(x,~valid);b=M._smooth_boundary(bl);Z=M._apply_film(H,b);r=M.window_radius;T0=H.shape[1];Hp=torch.cat([H[:,:1].expand(-1,r,-1),H,H[:,-1:].expand(-1,r,-1)],1);local=torch.stack([Hp[:,i:i+T0] for i in range(2*r+1)],2);C=torch.cat([Z.unsqueeze(2),local],2)
    B,T,_=H.shape
    iq=torch.full((B,T),M.mask_id_q,dtype=torch.long);ir=torch.full((B,T),M.mask_id_r,dtype=torch.long);ib=torch.full((B,T),M.mask_id_b,dtype=torch.long)
    fq=torch.zeros((B,T),dtype=torch.bool);fr=fq.clone();fb=fq.clone();ninf=torch.tensor(float("-inf"))
    for step in (3,2,1):
      lq,lr,lb=M._run_decoder(M._embed_tokens(iq,ir,ib),C)
      cq=torch.where(fq,ninf,lq.softmax(-1).max(-1).values);cr=torch.where(fr,ninf,lr.softmax(-1).max(-1).values);cb=torch.where(fb,ninf,lb.softmax(-1).max(-1).values)
      take=torch.stack([cq,cr,cb],-1).argmax(-1);last=step==1
      kq=(take==0)|(~fq) if last else (take==0);kr=(take==1)|(~fr) if last else (take==1);kb=(take==2)|(~fb) if last else (take==2)
      iq=torch.where(kq,lq.argmax(-1),iq);ir=torch.where(kr,lr.argmax(-1),ir);ib=torch.where(kb,lb.argmax(-1),ib);fq=fq|kq;fr=fr|kr;fb=fb|kb
    return ir,iq,ib
w=W(m).eval()
seg=cfg["model"]["n_beats"]*cfg["model"]["beat_resolution"]
x=torch.zeros(1,seg,88);x[0,:,39]=1;x[0,:,43]=1;x[0,:,46]=1;valid=torch.ones(1,seg,dtype=torch.bool)
with torch.no_grad():
  ref=m.forward_infer(x,src_key_padding_mask=~valid);mine=w(x,valid)
print("same",all((ref[k]==v).all().item() for k,v in zip(["root","quality","bass"],mine)))
torch.onnx.export(w,(x,valid),out,input_names=["roll","valid"],output_names=["root","quality","bass"],dynamic_axes={"roll":{0:"b"},"valid":{0:"b"},"root":{0:"b"},"quality":{0:"b"},"bass":{0:"b"}},opset_version=17,dynamo=False)
print("exported")
