"""Fit continuous voicing arbitration on independent random mixture audio."""
import json,sys,numpy as np
from pathlib import Path
from sklearn.ensemble import HistGradientBoostingClassifier
folder=Path(sys.argv[1])
data=np.concatenate([json.loads((folder/f'mix{i}-train.json').read_text()) for i in range(4)])
assert np.isfinite(data).all()
clf=HistGradientBoostingClassifier(max_iter=105,max_leaf_nodes=14,max_depth=6,learning_rate=.11,l2_regularization=1,early_stopping=False,random_state=351)
clf.fit(data[:,:-1],data[:,-1])
def serialize(tree,i=0):
    n=tree[i]
    if n['is_leaf']:return round(float(n['value']),7)
    return [int(n['feature_idx']),round(float(n['num_threshold']),7),serialize(tree,n['left']),serialize(tree,n['right'])]
trees=[serialize(a[0].nodes) for a in clf._predictors]
print(len(data),len(trees))
Path(sys.argv[2]).write_text(json.dumps(dict(bias=float(clf._baseline_prediction[0,0]),trees=trees),separators=(',',':')))
