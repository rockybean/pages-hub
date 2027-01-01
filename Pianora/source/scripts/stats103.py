import json,sys,numpy as np
from collections import defaultdict
folder='validation/v103/'
def read(file):return json.load(open(folder+file+'.json'))
def summary(file,cut=None,subset=False):
 rows=read('cases'); D=defaultdict(list)
 for out in read(file):
  r=rows[int(out['id'])]
  if subset and not r['compare']:continue
  hits=[e for e in out['hits'] if len(e)==2 or (e[2]>=(cut if cut!=None else .6) if cut!=None or len(e)<5 or not e[4] else e[4]=='confirmed')]
  rest=hits.copy();lat=[];tp=0
  for k,t in zip(r['keys'],r['times']):
   ok=[e for e in rest if e[0]==k and abs(e[1]-t)<=(44 if r['kind']=='repeat95' else 58 if r['kind']=='repeat125' else 90)]
   if ok:
    e=min(ok,key=lambda e:abs(e[1]-t));rest.remove(e);tp+=1
    if len(e)>3:lat.append(e[3]-t)
  kind=r['kind']
  labels=[kind]
  if kind=='single':
   labels+=[r['v'],'bass' if k<45 else 'mid' if k<85 else 'treble']
   if r['v'] not in ('8','mf'):labels+=['nonbank']
  if kind=='double' and r['keys'][1]-r['keys'][0]==12:labels+=['octave']
  if kind.startswith('repeat'):labels+=['repeat']
  if not r['keys']:labels+=['negative']
  for label in labels+['all']:D[label].append((tp,len(rest),len(r['keys'])-tp,int(tp==len(r['keys']) and not rest),out['ms'],lat))
 metrics={}
 for k,x in D.items():
  a,b,c,d,t,l=zip(*x);lat=sum(l,[]);tp,fp,fn=map(sum,[a,b,c])
  P=100*tp/max(1,tp+fp);R=100*tp/max(1,tp+fn);F=200*tp/max(1,2*tp+fp+fn)
  metrics[k]=[len(x),tp,fp,fn,round(P,2),round(R,2),round(F,2),sum(d),round(np.mean(t),2),round(np.percentile(t,95),2),round(np.percentile(lat,95),1) if lat else None]
 return metrics
if __name__=='__main__':
 for f in sys.argv[1:]:
  print(f)
  for k,m in summary(f).items():print(k,*m)
