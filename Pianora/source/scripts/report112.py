"""Compare complete takes and individual notes on identical source events."""
from pathlib import Path
from html import escape
import json, numpy as np,stats103 as s
v=Path("validation/v112")
read=lambda x:json.loads((v/(x+'.json')).read_bytes())
results=[]
def table(names,rows):
 results.extend(['','|'+'|'.join(names.split())+'|','|'+'---|'*len(names.split())]+['|'+'|'.join(map(str,row))+'|' for row in rows])
def text(data):
 results.extend(['',data])
oldread=lambda x:json.loads(Path('validation/v111/'+x+'.json').read_bytes())
def percent(x):return f'{100*x:.2f}%'
results.append('# 琴序 V1.1.2 · 识别重生')
text('候选版，未通过正式验收。基线为 V1.1.1 的 74bb21c，生产候选构建为 '+read('runs')[0]['build']+'。快速连奏、强弱差异和八度仍有缺口。请勿将此结果当作真琴准确率。')
text('最终留出集为 882 段、3,836 次起音。与 V1.1.1 相比，漏音从 642 个减少到 407 个，误报从 443 个增加到 468 个。发生重复键漏检的次数从 424 降到 228。八度 F1 为 94.42%，仍低于 96%。每秒 8 组和 12 组也没有达标。')
text('根因与修复：旧版迟到的采集块和界面事件会被直接丢弃，部分共鸣保护规则会拦截真实新起音。现在按音频时间保留事件，新模型独立检测每键瞬态，再结合低键分音和两键共同能量变化复核八度。谱面不参与生成识别音高。详见 validation/METHOD112.md。')
text('## 81 BPM · 土耳其进行曲')
text('原谱经项目引擎展开共 224 小节。右手第 52、56、60、64、116、120、124、128 小节存在 F♯4 与 F♯5 同起的目标。第 52 小节首次目标为 MIDI 66 和 78，不需要左手。小节编号来自展开谱，非原版印刷页码或事件数量。')
text('旧引擎在高音错后 34 毫秒的测试中有高音候选却没有输出第二击。复核时低八度在前组出现会抑制上方候选。低音的第二谐波和高音基频重叠，只凭高处有峰无法断定弹了两键。无法从截图还原现场输入，以下是可复现的同类故障。')
text('以下为开发样例，使用同一批 v8 单键采样合成。逐音按 MIDI 和起音 ±40 ms 配对。弱键振幅为另一键的 30%。长尾模拟共鸣。')
def probe(x):
 h=[(m,t) for m,t,c in x['hits'] if c=='confirmed']
 tp=0
 for m,t in x['ref']:
  p=next((a for a in h if a[0]==m and abs(a[1]-t)<=40),None)
  if p:h.remove(p);tp+=1
 return [tp,len(h)]
table('条件 目标数 旧命中 旧误报 新命中 新误报',[[name,len(b['ref']),*probe(a),*probe(b)] for name,a,b in zip(['仅低','仅高','同时','高音弱','低音弱','高音晚34ms','高音早29ms','185ms复奏','83ms复奏','125ms长尾'],read('probe111'),read('probe112'))])
def aligned(r):
 return sum(','.join(map(str,sorted(m for m,t,c in h if c=='confirmed')))==r['expected'] for h in r['hits'])
table('目标 高音延迟ms 高音相对幅度 旧全对/8 新全对/8',[[b['expected'],b['lag'],b['b'],aligned(a),aligned(b)] for a,b in zip(read('alignment111'),read('alignment112'))])
text('第二张表改变音频相对于采集块的起点。模型没有读取目标或针对这两个键设置例外。以上结果不能外推到其他钢琴。')
text('桌面 Chromium 文件麦克风经 AudioWorklet、Worker、练习页、诊断导出。先单独弹低音，再弹低音和延迟 34 ms 的高音。要求严格得到两次判定，先待确认再正确，且不丢采样。')
table('环境 轮次 识别音高 判定 丢样 是否通过',[[r['env'],r['i'],','.join(map(str,r['notes'])),'、'.join(r['verdicts']),r['lost'],r['pass']] for r in read('runs')])
text('开发期间高并发出现尾音重复触发，采集块无缺口也不能排除设备端断续或算法误触。上表使用最终构建。并发轮与多项回放同时进行，回归期间轮仍有两项后台测试，复测轮同时最多一个计时基准和资源检查。初版记录另存 firstRuns.json。')
text('## 从首轮到修订版')
a,b=map(read,['hold111','hold112'])
assert [x['sha'] for x in a]==[x['sha'] for x in b] and len(b)==882
def total(t,k):return sum(r[k] for r in t)
def calc(t):
 tp,miss,fp,unknown=[total(t,k) for k in ('tp','miss','fp','unknown')]
 return [tp+miss,round(200*tp/(2*tp+miss+fp),2),miss,fp,unknown,total(t,'oct'),total(t,'repeated'),percent(sum(x['miss']==x['fp']==0 for x in t)/len(t)),percent(unknown/(tp+fp+unknown))]
def timing(t):
 latency=[l for r in t for l in r['latency']]
 return [round(np.mean(latency),1),round(np.percentile(latency,95),1)]
first=read('holdFirst')
assert [r['sha'] for r in first]==[r['sha'] for r in a]
table('首轮样本 目标数 F1% 漏报 误报 未确认 错八度 复奏漏报 全对率 未确认占输出',[[name,*calc(t)] for name,t in [('1.1.1',a),('0e949ac',first),('883294d',b)]])
text('首轮使用力度层 6、10、12。检查首轮与旧回归集后发现单独用两根弦估算八度不适用于多音。让有第三键证据的和弦保留多音路径判断。该修订已看过首轮结果，因此下方换用新样本验收。开发记录见 METHOD112.md。')
text('## 最终留出测试 · 882 段')
a,b=map(read,['blind111','blind112'])
assert [r['sha'] for r in a]==[r['sha'] for r in b] and len(a)==882
def compare(label,cond):
 x,y=[[r for r in data if cond(r['kind'])] for data in (a,b)]
 return [label,len(x),calc(x)[0],calc(x)[1],*calc(y)[1:],*timing(y)]
table('版本 目标数 F1% 漏报 误报 未确认 错八度 复奏漏报 全对率 未确认占输出 均延迟ms P95ms 丢采样',[[vname,*calc(t),*timing(t),total(t,'lost')] for vname,t in [('1.1.1',a),('1.1.2',b)]])
text('两版逐例校验 PCM 摘要一致。采用未用于本轮训练或开发调试的 5、9、13 力度层，与训练集有共同音源家族。无声学设备独立性。44.1 和 48 kHz 交替。目标数为已知混音起音数。逐音要求 MIDI 完全相同、时间差不超过 55 ms 或快速组间隔的 48%，取更小值，一对一匹配。F1 = 2 × 命中 ÷ (2 × 命中 + 漏报 + 误报)。未确认不算命中，缺失目标仍算漏报。')
text('八度错误指未命中与误报在同一时间窗中相差 12 个半音的一对一配对。复奏漏报指同一段中此前出现过该音。全对要求没有漏报和误报，另列未确认。延迟从已知起点到算法给出匹配事件的音频块末端，不含声卡与渲染。离线连续送块天然不丢样。')
def detailed(rows):
 table('分类 段数 目标数 旧F1% 新F1% 漏报 误报 未确认 错八度 复奏漏报 全对率 未确认占输出 均延迟ms P95ms',rows)
detailed([compare(k,lambda i:i==k) for k in ['single','octave','chord2','chord3','chord4','chord5','chord6']]+[compare(str(s)+'次/秒',lambda i:i.startswith(str(s)+'-')) for s in [4,6,8,10,12]])
text('工程目标依次为单音 98%、双音 97%、八度 96%、三音 95%、四音 92%、每秒 8 组 96%、每秒 12 组 93%。独立八度遍历 A0 至 C7 为根音，含同时及相差 19 ms 且强弱不均两类。随机双音与专项八度分列。每秒速率按音组计算。')
detailed([compare(k,lambda i:i.endswith('-'+k)) for k in ['repeat','alternate','octaves','mixed','bass','arpeggio','pedal']]+[compare(k,lambda i:i==k) for k in ['AC','fan','page','echo']])
text('AC 使用公开空调声，fan 和 page 为模拟风扇与短促翻页干扰，有音组约 20 dB 信噪比。echo 为三路延迟叠加。各含一条无起音负例，echo 对应静音。踏板组延长琴音尾部。')
detailed([compare(k[5:],lambda i:i==k) for k in dict.fromkeys(r['kind'] for r in b if r['kind'].startswith('work-'))])
text('曲目测试每首从实际谱中取连续 16 组作输入。土耳其进行曲从首个目标八度前三组开始，81 BPM、右手。K.545 从第 5 小节开始，其他取开头。此处不代表全曲实弹。')
text('## 独立判定测试')
rows=[]
for name,t in [('1.1.1',a),('1.1.2',b)]:
 q=[r['result'] for r in t if 'result' in r]
 pending=sum(x[0] in ['和弦缺音','遗漏音符','待确认'] for x in q)
 wrong=sum(x[0]!='正确' for x in q)-pending
 rows.append([name,len(q),wrong,percent(wrong/len(q)),pending,sum(x[1]=='正确' for x in q)])
table('版本 例数 正确输入冲突数 冲突率 缺项或无输出 错谱通过数',rows)
text('只取 666 个孤立单音及和弦，将确认事件整段交给同一严格判定器，145 ms 窗。每例另将首音换为相邻非目标键优先的错误谱面。缺音与无输出单列。冲突包含多余音、八度、音高和起音过散，是界面进一步区分不确定事件之前的统计。错误接受目标 ≤1.5%，正确误判目标 ≤2%。并非任意演奏的错误概率。')
text('## 八度误报复核')
def conflicts(data):
 rows=[]
 for r,old,case in zip(data,oldread('current'),read('extended')):
  if case['kind'] not in ['single','double','triad','four','five','sixPlus']:continue
  prev={m for m,t,p,d,state in old['hits'] if state=='confirmed'}
  rows.extend(m-12 in case['keys'] for m,t,p,d,state in r['hits'] if state=='confirmed' and m not in prev and m not in case['keys'])
 return [len(rows),sum(rows)]
table('旧扩展集 相对原版新增的冲突音 其中高于实弹键一个八度',[[name,*conflicts(read(key))] for name,key in [('首轮','initialChord'),('修订','current')]])
text('只统计原版未确认过该音高的新增冲突，不是全部误报。所有漏报和误报见下方扩展集。')
text('## 旧快速回归集 · 开发对照')
def rapid(a,b):
 assert all(x['ref']==y['ref'] for x,y in zip(a,b)) and len(a)==len(b)
 stats=[]
 for field in ['ms','mode']:
  for value in dict.fromkeys(x[field] for x in a):
   scores=[]
   for dataset in [a,b]:
    sub=[x for x in dataset if x[field]==value]
    n=sum(len(x['ref']) for x in sub)
    tp=sum(x['tp'] for x in sub)
    count=sum(len(x['hits']) for x in sub)
    pending=sum(len(x['unknown']) for x in sub)
    scores.append(round(200*tp/(n+count),2))
   label={'repeat':'同音复奏','stairs':'级进','pedal':'长尾级进','pairs':'双音复奏','chord':'三和弦复奏','alternating':'半音交替','hands':'双手同奏','mixed':'和弦与单音交替','air':'空调叠加'}.get(value,{250:'4次/秒',167:'90BPM',125:'120BPM',100:'150BPM',83:'180BPM'}.get(value))
   stats.append([label,n,*scores,tp,n-tp,count-tp,percent((n-tp)/n),percent((count-tp)/count),percent(pending/(count+pending))])
 table('十六分音符或类型 目标音 旧F1% 新F1% 新命中 新漏音 新误音 漏音率 误音率 未确认占输出',stats)
rapid(oldread('fast111'),read('fast112'))
text('## 补充混合演奏')
text('两版额外比较同一批 140 段、1,680 音。7 个起始位置，交替半音、双手同步、和弦与单音交替、叠加 30 dB 信噪比空调声的级进。单列本组，避免改变旧基准权重。')
rapid(oldread('mixed111'),read('mixed112'))
text('## 1,642 组扩展测试')
text('使用 Salamander Grand Piano 和 Iowa Steinway 的单键录音，包含多档力度、44.1 与 48 kHz、纯净输入与叠加低频及宽带噪声。792 次单音含 88 键各 9 次。延音组用保留的旧音尾音与新和弦混合，不是实测踏板。连续和弦两组起点相距 340 毫秒。')
original=s.read
s.folder=str(v)+'/'
s.read=lambda x:original('extended' if x=='cases' else x)
s.folder='validation/v111/'
old=s.summary('current')
assert original('extended')==read('extended')
s.folder=str(v)+'/'
new=s.summary('current')
assert new['all'][0]==len(read('extended'))==len(read('current'))==1642
def percent(x):return f'{100*x:.2f}%'
labels={'single':'单音','double':'双音','octave':'其中八度','triad':'三音','four':'四音','five':'五音','sixPlus':'六至八音','pedalMix':'余音干扰','consecutive':'连续和弦','all':'合计'}
rows=[]
corpus=read('extended')
for k,name in labels.items():
 b=old[k];a=new[k];n,tp,fp,fn,p,r,f,exact=a[:8]
 take=[x for x in read('current') if k=='all' or corpus[int(x['id'])]['kind']==k or k=='octave' and corpus[int(x['id'])]['kind']=='double' and np.ptp(corpus[int(x['id'])]['keys'])==12]
 assert len(take)==n
 uncertain=sum(any(hit[4]!='confirmed' for hit in x['hits']) for x in take)
 rows.append([name,n,b[6],f,p,r,percent(b[7]/n),percent(exact/n),percent(fn/(tp+fn)),percent(fp/(tp+fp)),percent(uncertain/n)])
table('类别 组数 旧F1% 新F1% 精确率% 召回率% 旧整组正确 新整组正确 漏音率 误音率 有待确认事件',rows)
table('单音音区 次数 原F1% 新F1% 新整组正确',[[label,new[k][0],old[k][6],new[k][6],percent(new[k][7]/new[k][0])] for k,label in [('bass','21–44'),('mid','45–84'),('treble','85–108')]])
clean=[x['id'] for x in corpus if x['kind']=='single' and x['noise']==0]
hits=[x for x in read('current') if x['id'] in clean]
s.read=lambda x:corpus if x=='cases' else hits
quiet=s.summary('current')['single']
text(f'无外加噪声的 {len(clean)} 例旧单音集 F1 为 {quiet[6]}%。此批键样也用于模型开发，不能作独立验收。')
text('按同一 MIDI 音高和起音相差不超过 90 ms 一对一配对。漏音率为漏报除以应弹音，误音率为误报除以已确认音。整组正确要求没有漏报、误报，待确认列单独统计有未确认输出的样例比例。只统计已确认事件计算 F1，未确认不替代真值。')
text('## 严格集合判定')
rows=[]
for version,pairs in read('verdicts').items():
 for k in ('single','double','triad','four','all'):
  p=[x for x in pairs if k=='all' or corpus[int(x['id'])]['kind']==k]
  n=len(p)
  wrong=sum(x['feedback'] not in ['正确','待确认','遗漏音符'] for x in p)
  unknown=sum(x['feedback'] in ['待确认','遗漏音符'] for x in p)
  accepted=sum(x['negativeVerdict']=='正确' for x in p)
  rows.append([version,labels[k],n,percent(wrong/n),percent(unknown/n),percent((wrong+unknown)/n),accepted,percent(accepted/n)])
table('版本 类别 例数 正确被判错 待确认或无输出 正确未通过 错误接受数 错误接受率',rows)
text('每个单组样例各配一次正确谱面与一次替换首音的错误谱面，首选半音或八度错位。将整例事件交给同一 145 ms 麦克风判定 practiceVerdict，缺项或低置信度冲突待确认，含待确认，排除连续及余音组。统计口径与逐音 F1、实际在线分组不同，不能外推为任意错音的通过率。')
text('## 家庭噪声混合试验')
text('Microsoft MS-SNSD noise_test（fe61c4b，MIT）。每种均按各版两秒环境分析估计基线，旧版使用存档输出，各混入 188 组有音目标，另测 20 段一秒纯背景。单键混音与真实房间的频响、回声不同。')
x=read('rooms')
rows=[]
for env in dict.fromkeys(z['env'] for z in x):
 for variant in ['old','next']:
  tp=fp=fn=exact=empty=0
  for r in x:
   if r['env']!=env:continue
   h=[(m,t) for m,t,c in r[variant] if c=='confirmed']
   if not r['keys']:empty+=len(h);continue
   k=len(h);ok=0
   for m,t in zip(r['keys'],r['times']):
    p=next((a for a in h if a[0]==m and abs(a[1]-t)<=90),None)
    if p:h.remove(p);tp+=1;ok+=1
    else:fn+=1
   fp+=len(h);exact+=k==len(r['keys'])==ok

  pending=sum(any(c!='confirmed' for m,t,c in r[variant]) for r in x if r['env']==env and r['keys'])
  rows.append([env,{'AirConditioner':30,'Neighbor':20}.get(env,10),'1.1.1' if variant=='old' else '1.1.2',round(200*tp/(2*tp+fp+fn),2),tp,fp,fn,percent(exact/188),percent(pending/188),empty])
table('录音 信噪比dB 版本 F1% 匹配 误报 漏报 整组正确 含不确定 纯背景误报数',rows)
text('弱干扰下仍可能漏音。强环境声下不能据此对学生的技巧作确定性判断。')
text('## 沿用的 1,099 例')
s.read=original
s.folder='validation/v111/'
old=s.summary('new')
assert s.read('cases')==read('cases')
s.folder=str(v)+'/'
new=s.summary('new')
table('类别 样例 旧F1% 新F1% 旧全对数 新全对数',[[name,new[k][0],old[k][6],new[k][6],old[k][7],new[k][7]] for k,name in [('single','单音'),('double','双音'),('triad','三音'),('complex','四音以上'),('repeat','重复音'),('all','总体')]])
text('## 候选模型与持续运行')
models=[]
for key,title in [('cost111','1.1.1'),('cost112','1.1.2'),('bp','Basic Pitch TS'),('mag','Magenta O&F'),('kong','Kong ONNX')]:
 d=s.summary(key,subset=True)
 assert d['all'][0]==74
 raw=read(key)
 if key.startswith('cost'):mem=max(x['rss'] for x in raw)/2**20
 elif key=='kong':mem=max(x['rssKiB'] for x in raw)/1024
 else:mem=max(x['heap'] for x in raw)/2**20
 models.append([title,*[d[k][6] if k in d else '—' for k in ('single','double','triad','all')],*d['all'][7:10],round(mem,1)])
table('配置 单音F1% 双音F1% 三音F1% 总F1% 全对数 均时ms P95ms 内存MiB',models)
text('同一 74 例逐一输入。琴序为 Node 流式分块，Spotify Basic Pitch TS、Magenta 是 Chromium 离线推理，Kong 为补零至 10 秒的第三方 ONNX 转换和独立解码。均时为整例处理墙钟耗时。浏览器为 JS 堆，Node 与 Python 为进程 RSS，不能直接横比。外部模型没有在设备上完成持续流式验证，不在产品中加载。')
rows=[]
for k in ('111','112'):
 d=read('stream'+k)
 rows.append([k,d['blocks'],round(d['elapsed']/1000,2),round(d['p95'],2),d['overBudget'],*[round(x/2**20,1) for x in [d['memory'][0],max(d['memory']),d['memory'][-1]]]])
table('版本 512点块数 整段耗时秒 每块P95ms 超时块数 初始RSSMiB 最高RSSMiB 末次RSSMiB',rows)
text('同一 180 秒等量音频不重置检测器，按 44.1 kHz 的 11.61 ms 块预算统计。超时不等于丢样，队列可以吸收短时积压。新模型增加了计算负担。此处不是硬件长测。')
rows=[]
for ver,x in [('1.1.1',oldread('browser')),('1.1.2',read('browser'))]:
 assert x['cases']==oldread('browser')['cases']
 ms=[r['ms'] for r in x['traces']]
 rows.append([ver,len(ms),round(np.mean(ms),1),round(np.percentile(ms,95),1),round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
table('版本 确认批 平均反馈ms P95反馈ms FPS 丢样 间隙',rows)
text('Linux Chromium 文件麦克风 33.6 秒，同序号样本。估计起音至收到分析结果后两次绘制回调，不含外部设备输入或后续和弦判定等待。存档基线与本次负载不同。')
text('## 功能回归和发布判断')
text('生产构建成功，Node 自动化测试 61 项全部通过。16 份乐谱与 168 个章节的范围、分手筛选、完整与缺一个音的集合判定已检查。模拟 MIDI 等待跟弹跑完 16 首，不能替代声音测试。')
text('开发构建的 Chromium 回归覆盖权限拒绝、输入中断、环境采集及推进、88 键、触点与踏板、聆听与谱面、队列、续播、嵌入兼容性及旧存档。详情见 regression.txt。没有重新验证真实锁屏或耳机控制。操作系统后台行为、iPad 远近摆位、不同钢琴、实踩踏板及真实家庭环境仍待实机验收。')
text('结论：候选分支保留供复核。独立集多音组有额外误报，压力输入仍可能错分，暂不合并、打正式标签或替换线上站点。下一步需要独立琴型、真实力度和连续共鸣样本，重点检查重复低音与多个琴弦共同泛音的冲突。')
md='\n'.join(results)+'\n'
Path('validation/V112.md').write_text(md)
from html import escape
page=Path('public/report-111.html').read_text().split('<body>')[0].replace('1.1.1','1.1.2')+'<body><main><a href="./">返回琴序</a>　<a href="report-111.html">上版测试</a>　<a href="https://github.com/rockybean/pages-hub/tree/feature/pianora-1.1.2/Pianora/source/validation/v112">逐条数据</a>'
inside=False
for line in results:
 if line.startswith('|'):
  if '---' in line:continue
  key='td' if inside else 'th'
  if not inside:page+='<div class="scroll"><table>';inside=True
  page+='<tr>'+''.join(f'<{key}>{escape(c)}</{key}>' for c in line[1:-1].split('|'))+'</tr>'
 else:
  if inside:page+='</table></div>';inside=False
  if line:
   h='h2' if line.startswith('##') else 'h1' if line.startswith('#') else 'p'
   page+=f'<{h}>{escape(line.lstrip("# "))}</{h}>'
Path('public/report.html').write_text(page+'</main></body></html>')
