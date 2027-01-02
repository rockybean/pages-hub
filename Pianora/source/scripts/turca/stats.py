"""Audio-clock one-to-one attack scoring. No pitch substitution or DTW."""
import sys, json, bisect
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np

folder=Path(sys.argv[1])
def measure(label,name):
    inp=json.loads((folder/(name+'.json')).read_text())
    run=json.loads((folder/(label+'-'+name+'.json')).read_text())
    assert inp['sha']==run['sha']
    ref=inp['ref']
    events=[x for x in run['hits'] if x[3]]
    byKey=defaultdict(list)
    byTime=defaultdict(list)
    for i,(m,t,*_) in enumerate(ref):
        byKey[m].append(i)
        byTime[t].append(i)
    edges=[(abs(t-ref[i][1]),i,j) for j,(m,t,*_) in enumerate(events) for i in byKey[m] if abs(t-ref[i][1])<=50]
    matches={}
    used=set()
    for _,i,j in sorted(edges):
        if i not in matches and j not in used:
            matches[i]=j
            used.add(j)
    times=sorted(byTime)
    def nearest(t):
        i=bisect.bisect_left(times,t)
        return min(times[max(i-1,0):i+1],key=lambda r:abs(r-t))
    extra=defaultdict(list)
    for j,(m,t,*_) in enumerate(events):
        if j not in used:extra[nearest(t)].append(j)
    wrongOct=0
    rivals=set()
    for i,(m,t,*_) in enumerate(ref):
        if i in matches:continue
        for j in extra[t]:
            if j not in rivals and abs(events[j][0]-m)==12 and abs(events[j][1]-t)<=50:
                wrongOct+=1
                rivals.add(j)
                break
    groups=defaultdict(Counter)
    bars=defaultdict(Counter)
    detail=[]
    previous=[[],[]]
    for t in times:
        ids=byTime[t]
        bar=ref[ids[0]][2]
        keys=[ref[i][0] for i in ids]
        hands=[[ref[i][0] for i in ids if ref[i][3]==h] for h in [0,1]]
        ok=sum(i in matches for i in ids)
        error=len(extra[t])
        exact=ok==len(ids) and not error
        counts=Counter(groups=1,complete=int(exact),tp=ok,fn=len(ids)-ok,fp=error)
        bars[bar].update(counts)
        for cat,cond in [('multi',len(keys)>1),('bothHands',all(hands)),('octave',any(m+12 in keys for m in keys)),('rhOctave',any(m+12 in hands[1] for m in hands[1])),('grace',any(ref[i][4] for i in ids)),('size'+str(len(ids)),True)]:
            if cond:groups[cat].update(counts)
        for h in (0,1):
            if not hands[h]:continue
            for i in ids:
                if ref[i][3]==h and ref[i][0] in previous[h]:
                    groups['repeat']['tp' if i in matches else 'fn']+=1
            previous[h]=hands[h]
        if hands[1]==[66,78] or hands[1]==[78,66]:
            detail.append(dict(bar=bar,matched=[ref[i][0] for i in ids if i in matches and ref[i][3]],extra=[events[j][0] for j in extra[t]]))
    delay=[events[j][2]-ref[i][1] for i,j in matches.items()]
    tp=len(matches)
    row=dict(sha256=run['sha'],total=len(ref),tp=tp,fn=len(ref)-tp,fp=len(events)-tp,pending=len(run['hits'])-len(events),octaveErrors=wrongOct,
        f1=round(200*tp/(len(ref)+len(events)),2),meanMs=round(np.mean(delay),2),p95Ms=round(np.percentile(delay,95),2),
        dropped=run['lost'],overBudget=run['late'],cpuWallMs=round(run['elapsed']),audioSec=round(run['seconds'],2),rssMiB=round(run['rss']/1048576),
        types=groups,Fsharp=detail,bars=bars)
    print(label,name,*[row[k] for k in ('tp','fn','fp','pending','f1','meanMs','p95Ms')],*(str(groups[k]['complete'])+'/'+str(groups[k]['groups']) for k in ('multi','rhOctave','grace')),sum(len(r['matched'])==2 and not r['extra'] for r in detail),'/',len(detail))
    return row
for label in sys.argv[2:]:
    rows={name:measure(label,name) for name in '60 90 120 150 180 right81 variable tail'.split() if (folder/(label+'-'+name+'.json')).exists()}
    (folder/(label+'.json')).write_text(json.dumps(rows,ensure_ascii=False,indent=1)+'\n')
