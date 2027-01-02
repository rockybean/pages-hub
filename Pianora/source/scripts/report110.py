"""Compare complete takes and individual notes on identical source events."""
from pathlib import Path
from html import escape
import json, numpy as np,stats103 as s
v=Path("validation/v110")
read=lambda x:json.loads((v/(x+'.json')).read_bytes())
results=[]
def table(names,rows):
 results.extend(['','|'+'|'.join(names.split())+'|','|'+'---|'*len(names.split())]+['|'+'|'.join(map(str,row))+'|' for row in rows])
def text(data):
 results.extend(['',data])
results.append('# 琴序 V'+json.loads(Path('package.json').read_text())['version']+' · 琴序新纪元验证手记')
text('V1.0.9 d05bc3b 与 V1.1.0。测试使用 Linux Chromium、录制的单琴键、程序混音、文件麦克风和模拟 MIDI。没有使用学生的演奏录音。未在真实房间、iPad 或实体 MIDI 键盘上验收。')
text('## 快速连续演奏')
text('每段 8 次击键，12 个起始音、5 种音型和 5 档间隔。用 44.1 kHz 的单键录音叠加，保留释放尾音，延音条件延长至 520 ms。300 段中共有 3840 个目标音。允许起音差为 55 ms 和间隔的 48% 中较小者，按绝对 MIDI 和时间一对一配对。每组 F1 使用所有目标、已确认输出和命中数。未确认不会增加命中。')
a,b=read('fast109'),read('fast110')
assert all(x['ref']==y['ref'] for x,y in zip(a,b)) and len(a)==len(b)==300
stats=[]
for field in ['ms','mode']:
 for value in dict.fromkeys(x[field] for x in a):
  scores=[]
  for dataset in [a,b]:
   sub=[x for x in dataset if x[field]==value]
   n=sum(len(x['ref']) for x in sub)
   tp=sum(x['tp'] for x in sub)
   count=sum(len(x['hits']) for x in sub)
   scores.append(round(200*tp/(n+count),2))
  label=dict(repeat='同音复奏',stairs='级进',pedal='长尾级进',pairs='双音复奏',chord='三和弦复奏').get(value,str(value)+' ms')
  stats.append([label,n,*scores,tp,n-tp,count-tp])
table('间隔或类型 目标音 旧F1% 新F1% 新命中 新漏音 新误音',stats)
text('短时能量和高频瞬态共同判断连续起音。已响的键在新旧谐波能量、短窗和长窗一致时允许重新起音。事件按音频钟排序并去重。83 ms 和密集复奏仍有明显漏音，建议高速作品优先采用 MIDI。不能将快速混音成绩换算为现场准确率。')
text('## 环境与设备')
text('两秒环境采集只按实收样本推进。44.1 和 48 kHz 均覆盖，真实波形来自输入块。八秒内无连续数据提供重试。权限拒绝、后台、断流、设备变化、快速校准五组、精密校准入口和麦克风录音回放已用浏览器测试源检查。四音和快速连弹另有逻辑回归，未在真琴上跑完 88 键精密校准。')
text('## 曲目与课程')
assert sum(len(r['lessons']) for r in read('lessons'))==168
text('逐课读取 168 个片段的声部、音组及目标，逐组移除一音后不能获判正确。三首新谱与 LilyPond 回读对照分别为 414、456、2576 起音。反复展开后分别为 32、33、146 个位置。装饰音前后借时有差异。指法仅作提示，未逐课经钢琴教师审定。')
import re
vertical=re.findall(r'已匹配 (\d+) / (\d+) 组', (v/'vertical.txt').read_text())
assert len(vertical)==16 and all(int(n)>0 and n==m for n,m in vertical)
text('下表使用 Verovio 输出的完整模拟 MIDI 事件，与浏览器内等待跟弹的报告核对。播放检查逐首启动音频、查看键盘和谱面并暂停。录音与导入为代表性流程，未对每首曲目与所有输入逐项交叉验证。')
table('作品 课程入口 模拟MIDI匹配 预期音组',[[label,n,*pair] for label,n,pair in zip('小星星 欢乐颂 C大调前奏曲 致爱丽丝 G大调小步舞曲 快乐的农夫 阿拉伯风格曲 月光第一乐章 G小调小步舞曲 旋律 坦率 E小调前奏曲 土耳其进行曲 天真烂漫 梦幻曲 K.545'.split(),[8,9,9,12,10,9,10,12,10,9,9,10,14,9,12,16],vertical)])
text('浏览器实际操作测试使用两个屏幕起音和一次延音，暂停后续录、回放并解析导出 MIDI 的 Note On、Note Off 与 CC64。用 C4 钢琴单音文件作为浏览器麦克风，读取输入波形、识音和音分估计，实际调用 MediaRecorder 录制并播放。五组校准及随谱录音另用合成的测试输入。未采集用户数据。')
text('实测 MusicXML、MXL、MIDI、双轨选择和双页 PDF 的翻页、标记及阅读位置。PDF 只阅读，MIDI 自动转换为音名时间轴。三种音色共用同一个三角琴，暖色和柔和改变滤波，不声称有独立立式琴采样。')
text('## 数字输出')
a=json.loads(Path('validation/v109/after.json').read_bytes())
b={**a,**read('after')}
text('本次完整渲染新增三首。原十三首与复音压力测试引用 V1.0.9 离线响度记录，混音配置沿用。本版另测实时音量通道。')
assert len(b)==22 and all(b[k]['truePeak']<=-1 for k in b)
table('名称 起音数 原LUFS 新LUFS 真峰值dBTP 响度范围LU',[[label,b[k]['notes'],a.get(k,{}).get('lufs','—'),b[k]['lufs'],b[k]['truePeak'],b[k]['lra']] for k,label in zip(b,'小星星 欢乐颂 C大调前奏曲 致爱丽丝 G大调小步舞曲 快乐的农夫 阿拉伯风格曲 月光第一乐章 G小调小步舞曲 旋律 坦率 E小调前奏曲 土耳其进行曲 单键 双键 三键 四键 六键 十键 天真烂漫 梦幻曲 K.545'.split())])
text('Chromium 离线音频上下文，双声道 44.1 kHz，全曲及固定 1.1 秒触键，主音量和对应通道均设为 100%。FFmpeg ebur128 真峰值模式。LUFS 为综合响度，dBTP 为真峰值，LRA 为响度范围。短触键的 LRA 不具代表性。系统语音和扬声器不经过此测量。')
text('浏览器实播测试中，主音量 100%、50%、0% 对应单键采样峰值约为 0.462、0.181、0。和弦、节拍器、交互声和音乐试听均有输出。十触点触发十个独立声源。讲解时压低钢琴与音乐，系统语音单独依主音量与语音设置发声。')
text('## 识音与误判')
text('琴序 4.0 沿用本地谐波字典、时序分类器、八度复核与 Worker，新增连续击弦复核与事件队列。乐谱只在后续独立比对。对麦克风输入，未确认的和弦和跳过的音组不计掌握，在能力档案中不作为可靠错音。')
text('## 1,642 组扩展测试')
text('使用 Salamander Grand Piano 和 Iowa Steinway 的单键录音，包含多档力度、44.1 与 48 kHz、纯净输入与叠加低频及宽带噪声。792 次单音含 88 键各 9 次。延音组用保留的旧音尾音与新和弦混合，不是实测踏板。连续和弦两组起点相距 340 毫秒。')
original=s.read
s.folder=str(v)+'/'
s.read=lambda x:original('extended' if x=='cases' else x)
s.folder='validation/v109/'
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

text(f'无外加噪声的 {len(clean)} 例单音 F1 为 {quiet[6]}%。双音仍低于 95%。八度双音整组全对 28 组。六音以上整组正确率低，建议使用 MIDI。')
text('按同一 MIDI 音高和起音相差不超过 90 ms 一对一配对。漏音率为漏报除以应弹音，误音率为误报除以已确认音。整组正确要求没有漏报、误报，待确认列单独统计有未确认输出的样例比例。只统计已确认事件计算 F1，未确认不替代真值。')
text('## 严格集合判定')
rows=[]
for version,pairs in read('verdicts').items():
 for k in ('single','double','triad','four','all'):
  p=[x for x in pairs if k=='all' or corpus[int(x['id'])]['kind']==k]
  n=len(p)
  wrong=sum(x['verdict'] not in ['正确','待确认','遗漏音符'] for x in p)
  unknown=sum(x['verdict'] in ['待确认','遗漏音符'] for x in p)
  accepted=sum(x['negativeVerdict']=='正确' for x in p)
  rows.append([version,labels[k],n,percent(wrong/n),percent(unknown/n),percent((wrong+unknown)/n),accepted,percent(accepted/n)])
table('版本 类别 例数 正确被判错 待确认或无输出 正确未通过 错误接受数 错误接受率',rows)
text('每个单组样例各配一次正确谱面与一次替换首音的错误谱面，首选半音或八度错位。将整例事件交给同一 145 ms 严格集合判定，含待确认，排除连续及余音组。统计口径与逐音 F1、实际在线分组不同，不能外推为任意错音的通过率。')
text('错误接受的三例分别是 A0 识别为 A♯0、B0 识别为 C1、C8 识别为 B7。保留原始识别，不按目标更正。实际现场频率、力度、设备和演奏顺序会影响结果。')
text('## 家庭噪声混合试验')
text('Microsoft MS-SNSD noise_test（fe61c4b，MIT）。每种录音在两版均使用相同两秒实采分析器估计基线，各混入 188 组有音目标，另测 20 段一秒纯背景。单键混音与真实房间的频响、回声不同。')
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
  rows.append([env,{'AirConditioner':30,'Neighbor':20}.get(env,10),'1.0.9' if variant=='old' else '1.1.0',round(200*tp/(2*tp+fp+fn),2),tp,fp,fn,percent(exact/188),percent(pending/188),empty])
table('录音 信噪比dB 版本 F1% 匹配 误报 漏报 整组正确 含不确定 纯背景误报数',rows)
text('弱干扰下仍可能漏音。强环境声下不能据此对学生的技巧作确定性判断。')
text('## 补充干扰压力测试')
text('每类 22 个单键，风扇与低频为合成稳态信号，翻页为短促噪声包络，回声为两条延时路径，机械声用高频冲击近似。用于复测算法，不能当作现场录音。')
rows=[]
for tag,label in zip(['fan','rumble','page','echo','action'],['风扇','低频','翻页','回声','击键机械声']):
 tests=[x for x in read('house') if x['tag']==tag]
 row=[label,len(tests)]
 for version in ['old','next']:
  pred=tp=0
  for trial in tests:
   notes=[n for n in trial[version] if n[2]=='confirmed']
   pred+=len(notes)
   tp+=any(m==trial['m'] and abs(t-trial['t'])<=.09 for m,t,c in notes)
  row.append(round(200*tp/(len(tests)+pred),2))
 rows.append(row)
table('合成条件 次数 旧F1% 新F1%',rows)
text('## 沿用的 1,099 例')
s.read=original
s.folder='validation/v109/'
old=s.summary('new')
assert s.read('cases')==read('cases')
s.folder=str(v)+'/'
new=s.summary('new')
table('类别 样例 旧F1% 新F1% 旧全对数 新全对数',[[name,new[k][0],old[k][6],new[k][6],old[k][7],new[k][7]] for k,name in [('single','单音'),('double','双音'),('triad','三音'),('complex','四音以上'),('repeat','重复音'),('all','总体')]])
models=[]
for key,title in [('new','琴序4.0'),('bp','Basic Pitch TS'),('mag','Magenta O&F'),('kong','Kong ONNX')]:
 s.folder=str(v)+'/'
 d=s.summary(key,subset=True)
 assert d['all'][0]==74
 models.append([title,*[d[k][6] if k in d else '—' for k in ('single','double','triad','all')],*d['all'][7:10]])
table('配置 单音F1% 双音F1% 三音F1% 总F1% 全对数 均时ms P95ms',models)
text('同一 74 例比较。四种配置均复跑，运行时负载不同。琴序在 Node 分块输入，Spotify Basic Pitch TS 与 Magenta 在 Chromium 中离线处理，Kong 为 CPU 双线程、补零至 10 秒的第三方 ONNX 转换和独立解码。各耗时为处理整例的墙钟时间，不能直接当作反馈延迟或论文结果。外部模型只用于比较，未装入产品。')
text('重复间隔 95 与 125 ms 分别采用 44 与 58 ms 容差。静音等四个负例不足以推出真实环境误触率。')
text('1,099 例回放中漏音数持平，额外确认增加 3 音。1,642 组扩展集也有轻微回退。连续击弦改进集中在快速段，不能宣称全面提高准确率。')
text('## 浏览器和连续音频')
timing=[]

for ver,file in [('1.0.9','browser-old'),('1.1.0','browser')]:
 x=read(file)
 timing.append([ver,len(x['traces']),*[round(np.percentile([r['ms'] for r in x['traces'] if (len(r['keys'])>1)==many],95),1) for many in (False,True)],round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
table('版本 确认批 单音P95ms 多音P95ms FPS 丢样 间隙',timing)

text('在 Chromium 的文件麦克风上，从估计起音到两次绘制回调计时。按确认批内音符数分组，包含分析与线程开销，不含外部硬件及后续和弦等待。批次数不同，单轮差异不证明所有设备提速。')
text('## 回归与设备边界')
text('53 项自动化测试通过。16 首模拟 MIDI 走完整谱 7,900 组。三首新曲首课听辨分别核对了 A5 到 G5、C4 到 F4、C5 到 E5 的方向和答错后的再次尝试。')
text('并发运行多套浏览器测试时，曾出现跟谱等待超时和节奏专项被归类为重复音困难。分开复测后五组校准和实际录音回放通过。测试脚本按音频预备拍调度触控后，和弦缺音两次得到逐键定位建议，节奏偏差四次得到先练稳音再跟拍的建议。初次超时未能证明唯一原因，高负载风险仍需监测。保留原版数据键，在同一来源打开 V1.0.9 的档案并升级，复查本地档案和位置。')
text('340、390、820、1180、1520 px 五档宽度检查 16 张卡片，统一高度 244 px，封面及控制行对齐。16 张 SVG 分别解码为 30、48、96、160 和 240 px 五种宽度。以下上版截图来自 V1.0.9 回归和本轮基线，新版来自 V1.1.0 开发构建。')
text('待实机验证的项目包括 iPad Air 11 扬声器与耳机、Safari 和主屏幕模式同音量 A/B、系统语音自然度、录音路由恢复、教室回声、真实钢琴与同步 MIDI 对照、十指触摸和长时热稳定性。')
md='\n'.join(results)+'\n'
Path('validation/V110.md').write_text(md)
from html import escape
page=Path('public/report-109.html').read_text().split('<body>')[0].replace('1.0.9','1.1.0')+'<body><main><a href="./">返回琴序</a>　<a href="report-109.html">上版测试</a>　<a href="https://github.com/rockybean/pages-hub/tree/main/Pianora/source/validation/v110">逐条数据</a>'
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

for suffix,label in [('noise1180','环境检测'),('noise390','环境检测 · 手机'),('room','自由琴房'),('performance','屏幕钢琴'),('pressed','同一白键按下'),('home','琴房'),('1180','曲库'),('lesson','学习'),('score','跟弹'),('listen','聆听'),('detail','曲目详情'),('history','档案'),('settings','设置'),('portrait','竖屏'),('mobile','手机'),('welcome','欢迎')]:
 page+='<h2>'+label+'</h2>'
 for ver,file in [('V1.0.9','before'),('V1.1.0','after')]:
  path=v/(file+'-'+suffix+'.jpg')
  assert path.is_file()
  page+=f'<p>{ver}</p><a href="source/{path}"><img loading="lazy" style="display:block;width:100%;max-height:85vh;object-fit:contain" src="source/{path}" alt="{ver} {label}"></a>'
for key in ['collection','ear-13','ear-14','ear-15','mini-1180','mini-390','pulse','pitch','take','pdf','mic-take','screen390','screen820']:
 path=v/(key+'.jpg')
 page+=f'<a href="source/{path}"><img loading="lazy" style="max-width:100%;max-height:78vh" src="source/{path}" alt="{key}"></a>'
Path('public/report.html').write_text(page+'</main></body></html>')
