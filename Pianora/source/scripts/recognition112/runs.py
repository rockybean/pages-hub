"""Summarize the test-only file mic output of turca.js. No device metadata."""
from pathlib import Path
import json,sys
out=[]
for stem,label in [('load','并发'),('ready','回归期间'),('single','复测')]:
 for i in range(1,4):
  d=json.loads((Path(sys.argv[1])/f'{stem}{i}.wav.json').read_bytes())
  assert d['build']==json.loads(Path('dist/version.json').read_bytes())['build']
  v=[m['result'] for m in d['matches']]
  lost=d['last']['perf']['samplesLost']
  notes=[e['m'] for e in d['frames']]
  ok=v==['待确认','正确'] and not lost and notes==[66,66,78]
  out.append({'env':label,'i':i,'build':d['build'],'notes':notes,'verdicts':v,'lost':lost,
   'times':[e['t'] for e in d['frames']],'peakBacklog':d['last']['perf']['peakBacklog'],
   'pass':'通过' if ok else '未通过'})
Path('validation/v112/runs.json').write_text(json.dumps(out,ensure_ascii=False,indent=1))
