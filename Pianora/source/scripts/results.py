import json,statistics as st
runs={}
for line in open('validation/v4.txt'):
 if ' ' not in line:
  key=line.strip()
  rows=runs[key]=[]
 else:
  notes,hits=line.split(' ',1)
  rows.append(([int(x) for x in notes.split('+') if x],json.loads(hits)))
for rate,rows in runs.items():
 print(rate)
 for kind in [1,2]:
  subset=[(n,h) for n,h in rows if min(len(n),2)==kind]
  exact=[(n,h) for n,h in subset if sorted(n)==sorted(e[0] for e in h)]
  false=sum(any(m not in n for m,_,_ in h) for n,h in subset)
  valid=[e for n,h in subset for e in h if e[0] in n]
  print('exact',len(exact),'/',len(subset),'extra',false,'abs onset',st.mean(abs(e[2]) for e in valid),'median',st.median(e[1] for e in valid),'max',max(e[1] for e in valid))
  print('misses',[n for n,h in subset if (n,h) not in exact])
