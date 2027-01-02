"""Fail a candidate release gate without concealing failed events."""
from pathlib import Path
import json
p=Path('validation/v112')
def read(name):
 return json.loads((p/(name+'.json')).read_bytes())
data=read('blind112')
assert len(data)==len(read('blind111'))==882
assert [(x['sha'],x['n']) for x in data]==[(x['sha'],x['n']) for x in read('blind111')]
failures=[]
def check(label,metric,goal,upper=False):
 passed=metric<=goal if upper else metric>=goal
 print('%s %s %.3f%% %s %.2f%%'%('PASS' if passed else 'FAIL',label,metric,'<=' if upper else '>=',goal))
 if not passed:failures.append(label)
for kind,target in [('single',98),('chord2',97),('octave',96),('chord3',95),('chord4',92),('8-',96),('12-',93)]:
 rows=[r for r in data if r['kind'].startswith(kind)]
 assert rows and all(x['n']==x['tp']+x['miss'] for x in rows)
 check(kind,200*sum(x['tp'] for x in rows)/sum(x['n']+x['tp']+x['fp'] for x in rows),target)
pairs=[x['result'] for x in data if 'result' in x]
assert len(pairs)==666
check('confirmed conflict',100*sum(x[0] not in ('正确','待确认','和弦缺音','遗漏音符') for x in pairs)/len(pairs),2,True)
check('wrong score accepted',100*sum(x[1]=='正确' for x in pairs)/len(pairs),1.5,True)
runs=read('runs')
assert len(runs)>=6 and all(r['build']==json.loads(Path('dist/version.json').read_bytes())['build'] for r in runs)
check('browser octave strict',100*sum(r['pass']=='通过' for r in runs)/len(runs),100)
if failures:
 print('HOLD',', '.join(failures))
 raise SystemExit(1)
print('Offline gates clear. Verify real hardware before release.')
