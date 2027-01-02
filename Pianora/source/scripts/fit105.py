"""Export shallow gradient boosted trees for the JS worker."""
import numpy as np,sys,json
from sklearn.ensemble import HistGradientBoostingClassifier
data=np.loadtxt(sys.argv[1],delimiter=',')
train=data[:,0]<15100
x=data[:,2:];y=data[:,1]
model=HistGradientBoostingClassifier(max_iter=132,max_leaf_nodes=23,max_depth=6,min_samples_leaf=40,learning_rate=.115,random_state=111,early_stopping=False,l2_regularization=1)
model.fit(x[train],y[train])
p=model.predict_proba(x[~train])[:,1]
yy=y[~train];xx=x[~train]
for a,b in [(21,45),(45,85),(85,109)]:
 sel=(xx[:,0]>=a)&(xx[:,0]<b)
 for thresh in [.35,.45,.55,.65,.75,.85,.9]:
  pos=p[sel]>=thresh
  TP=yy[sel][pos].sum();FP=pos.sum()-TP;FN=yy[sel].sum()-TP
  print(a,thresh,int(TP),int(FP),int(FN),round(TP/(TP+FP),4),round(TP/(TP+FN),4))
trees=[]
for tree, in model._predictors:
 trees.append([[int(n['feature_idx']),round(float(n['num_threshold']),6),int(n['left']),int(n['right'])] if not n['is_leaf'] else [round(float(n['value']),7)] for n in tree.nodes])
json.dump(dict(bias=model._baseline_prediction.item(),trees=trees),open('engine/ensemble.json','w'),separators=(',',':'))
