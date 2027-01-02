"""Compare complete takes and individual notes on identical source events."""
from pathlib import Path
from html import escape
import json, numpy as np,stats103 as s
v=Path("validation/v111")
read=lambda x:json.loads((v/(x+'.json')).read_bytes())
results=[]
def table(names,rows):
 results.extend(['','|'+'|'.join(names.split())+'|','|'+'---|'*len(names.split())]+['|'+'|'.join(map(str,row))+'|' for row in rows])
def text(data):
 results.extend(['',data])
results.append('# 琴序 V'+json.loads(Path('package.json').read_text())['version']+' · 琴声不息验证手记')
text('本报告比较 V1.1.0（742d0d0）和 V1.1.1。在 Linux Chromium 上验证原生媒体、模拟触控、文件麦克风和模拟 MIDI。识音采用独立琴键采样与可重复混音。无学生录音。')
text('快速音符的命中率提升，但密集复奏、强弱不均与多音和弦仍会漏检。未达到本次全部工程目标。没有在真钢琴旁、iPad 或手机上测试。建议高速练习优先使用 MIDI。')
text('## 后台音乐实测')
text('旧版每 24 毫秒调度 Web Audio 音符，页面隐藏会断开演奏音频。现将 16 首完整演奏渲染成原生媒体，单一 HTMLAudioElement 保持跨页面播放。教学示例与实时演奏仍走 Web Audio。面板与乐谱读取真实媒体时钟，后台停止绘制，恢复时重新同步。')
text('桌面 Chromium 156.0.8078.79，原生窗口的无显示输出模式，系统声音静音。用真实音频时长测试，无跳进度和时钟加速。取消 Playwright 对后台节流的豁免，并在临时测试驱动中关闭强制焦点模拟。实测两页 document.hidden 同时为 true。依据媒体事件与时间验证解码进度，无法验证实际扬声器听感。')
rows=[json.loads(row.split('check111 ')[1]) for row in (v/'background.txt').read_text().splitlines() if row.startswith('list check111 ')]
ends=[x for x in rows if x[0]=='ended' and x[1]=='hidden']
assert len(ends)==5
table('隐藏页自然播放 结束位置秒 下一首 切换间隔毫秒',[[x[2],x[3],y[2],y[-1]-x[-1]] for x in ends for y in [next(r for r in rows if r[0]=='playing' and r[-1]>x[-1])]])
loops=sum(row.startswith('loop check111 ["playing","hidden"') for row in (v/'background.txt').read_text().splitlines())
text(f'另一隐藏页使用原生 loop，观察到 {loops} 次回到曲首并继续播放。回到前台，首个页面显示《旋律》，媒体进度与当前曲目匹配。详细事件见 background.txt。')
text('曲库和设置切换保持播放。验证了收藏队列、清空与指定下一首、睡眠本曲结束、刷新后按用户操作续播、进入设备配置暂停、网络请求失败后重试。通过直接调用已注册 Media Session 回调测试播放、暂停、上一首、下一首和定位，未测试耳机实体键或锁屏面板。')
text('同源 iframe 中禁用 Media Session 后，旧版存档、收藏、续播与短绝对截止时间停播通过。关闭后台偏好后以模拟可见性事件检查暂停。系统完全挂起脚本时，跨曲切换和定时可能延迟。进程被结束后需要重新打开并手动播放。')
table('平台 实测范围 待验证',[
['桌面 Chromium','原生媒体、隐藏标签、连续五曲、循环、恢复','30分钟锁屏、耳机及系统中断'],
['嵌入页面','本地同源 iframe 的接口降级','Pages Hub 宿主后台及跨应用'],
['iPad Air 11','1180×820、820×1180 视口模拟','Safari、主屏幕应用、锁屏、切后台、扬声器'],
['iPhone Safari','390×844、320×620 和 844×390 视口模拟','真机锁屏和系统控制'],
['安卓浏览器','未实测','系统面板、耳机、后台切歌']])
text('## 快速连续演奏')
text('旧检测器在相邻击弦不足 94 ms、同音仍在衰减时容易合并事件。现在检测短窗频谱相位的二阶变化与多个局部上升分量，再用击弦前、约 63 ms 与完整窗的谐波一致性确认仍在发声的琴键。试验中过度依赖相位会重报低音，已放弃该方案。延续独立音频工作线程的连续采集、带时间戳的 Worker 事件与按键去重。识音不读取目标谱。')
text('自由速度匹配在同一批输入跨过旧目标时重算新目标的音组窗口，快速单音等待不超过当前组窗或 38 ms。仅用实际确认的完整音组重定位。麦克风缺失证据记待确认，MIDI 明确遗漏单列。')
text('每段 8 次击键，12 个起始音、5 种音型和 5 档间隔。用 44.1 kHz 的单键录音叠加，保留释放尾音，延音条件延长至 520 ms。300 段中共有 3840 个目标音。允许起音差为 55 ms 和间隔的 48% 中较小者，按绝对 MIDI 和时间一对一配对。每组 F1 使用所有目标、已确认输出和命中数。未确认不会增加命中。')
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
def percent(x):return f'{100*x:.2f}%'
oldread=lambda x:json.loads((Path('validation/v110')/(x+'.json')).read_bytes())
rapid(oldread('fast110'),read('fast111'))
text('125、83 毫秒对应每秒 8 次和约 12 次。未确认占本次输出的比例与漏音率分别计算，未确认不能填补漏音。120 和 180 BPM 的 95% 和 92% 目标均未达到。')
text('## 补充混合演奏')
text('两版额外比较同一批 140 段、1,680 音。7 个起始位置，交替半音、双手同步、和弦与单音交替、叠加 30 dB 信噪比空调声的级进。单列本组，避免改变旧基准权重。')
rapid(read('mixed110'),read('mixed111'))
text('## 1,642 组扩展测试')
text('使用 Salamander Grand Piano 和 Iowa Steinway 的单键录音，包含多档力度、44.1 与 48 kHz、纯净输入与叠加低频及宽带噪声。792 次单音含 88 键各 9 次。延音组用保留的旧音尾音与新和弦混合，不是实测踏板。连续和弦两组起点相距 340 毫秒。')
original=s.read
s.folder=str(v)+'/'
s.read=lambda x:original('extended' if x=='cases' else x)
s.folder='validation/v110/'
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
  rows.append([env,{'AirConditioner':30,'Neighbor':20}.get(env,10),'1.1.0' if variant=='old' else '1.1.1',round(200*tp/(2*tp+fp+fn),2),tp,fp,fn,percent(exact/188),percent(pending/188),empty])
table('录音 信噪比dB 版本 F1% 匹配 误报 漏报 整组正确 含不确定 纯背景误报数',rows)
text('弱干扰下仍可能漏音。强环境声下不能据此对学生的技巧作确定性判断。')
text('## 沿用的 1,099 例')
s.read=original
s.folder='validation/v110/'
old=s.summary('new')
assert s.read('cases')==read('cases')
s.folder=str(v)+'/'
new=s.summary('new')
table('类别 样例 旧F1% 新F1% 旧全对数 新全对数',[[name,new[k][0],old[k][6],new[k][6],old[k][7],new[k][7]] for k,name in [('single','单音'),('double','双音'),('triad','三音'),('complex','四音以上'),('repeat','重复音'),('all','总体')]])
models=[]
for key,title in [('new','琴序4.1'),('bp','Basic Pitch TS'),('mag','Magenta O&F'),('kong','Kong ONNX')]:
 s.folder=str(v)+'/'
 d=s.summary(key,subset=True)
 assert d['all'][0]==74
 models.append([title,*[d[k][6] if k in d else '—' for k in ('single','double','triad','all')],*d['all'][7:10]])
table('配置 单音F1% 双音F1% 三音F1% 总F1% 全对数 均时ms P95ms',models)
text('同一 74 例比较。四种配置均复跑，运行时负载不同。琴序在 Node 分块输入，Spotify Basic Pitch TS 与 Magenta 在 Chromium 中离线处理，Kong 为 CPU 双线程、补零至 10 秒的第三方 ONNX 转换和独立解码。各耗时为处理整例的墙钟时间，不能直接当作反馈延迟或论文结果。外部模型只用于比较，未装入产品。')
text('重复间隔 95 与 125 ms 分别采用 44 与 58 ms 容差。静音等四个负例不足以推出真实环境误触率。')
text('同题运行的内存记录分属不同平台。Basic Pitch TS 取浏览器 JS 堆峰值 %.1f MiB，Magenta %.1f MiB，Kong 取 Python 进程最大常驻内存 %.1f MiB。JS 堆不含完整 WASM 内存，三者均未做真机长时测试。选择保留现有流式引擎。'%(max(r['heap'] for r in read('bp'))/2**20,max(r['heap'] for r in read('mag'))/2**20,max(r['rssKiB'] for r in read('kong'))/1024))
text('## 浏览器和连续音频')
timing=[]
for ver,x in [('1.1.0',oldread('browser')),('1.1.1',read('browser')),('1.1.1并发测试',read('parallel'))]:
 assert x['cases']==oldread('browser')['cases']
 timing.append([ver,len(x['traces']),*[round(np.percentile([r['ms'] for r in x['traces'] if (len(r['keys'])>1)==many],95),1) for many in (False,True)],round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
table('版本 确认批 单音P95ms 多音P95ms FPS 丢样 间隙',timing)
text('在 Chromium 的文件麦克风上，从估计起音到两次绘制回调计时。按确认批内音符数分组，包含分析与线程开销，不含外部硬件及后续和弦等待。批次数不同，单轮差异不证明所有设备提速。并发测试同时执行其他浏览器回归，保留结果以显示系统负载影响。')
st=read('stability')
text('Node 按 512 样本一块送入 30 分钟等量音频，%d 块，检测到 %d 个间隙，耗时 %.1f 秒。进程 RSS 首末 %.1f / %.1f MiB，末端 JS 堆 %.1f MiB。此为加速回放，不能替代锁屏测试或证明没有泄漏。'%(st['blocks'],st['gaps'],st['elapsed']/1000,st['points'][0]['rss']/2**20,st['points'][-1]['rss']/2**20,st['points'][-1]['heapUsed']/2**20))
text('## 16 首曲目及输出')
text('从项目现有教学谱和获许可的 Salamander 音色渲染 44.1 kHz 立体声、192 kbps MP3。FFmpeg ebur128 检查解码后的完整文件。保留原曲动态和乐句呼吸。音乐响度与系统扬声器声压不同。音乐与主音量乘积只做一次听感映射，不经过演奏合成器的二次衰减。主音量 100% 时音乐 50% 的媒体增益实测约 0.392，0% 静音。')
aud=read('output')
lessons=read('lessons')
assert len(aud)==len(lessons)==16 and sum(len(r['lessons']) for r in lessons)==168
titles='小星星 欢乐颂 C大调前奏曲 致爱丽丝 G大调小步舞曲 快乐的农夫 阿拉伯风格曲 月光奏鸣曲 G小调小步舞曲 旋律 坦率 E小调前奏曲 土耳其进行曲 天真烂漫 梦幻曲 K.545第一乐章'.split()
table('曲名 课程 起音 渲染秒 LUFS dBTP 动态范围LU',[[name,len(r['lessons']),d['notes'],round(d['samples']/44100,2),d['lufs'],d['truePeak'],d['lra']] for name,r in zip(titles,lessons) for d in [aud[r['id']]]])
text('全部 16 首逐首验证开始播放、琴键点亮、乐谱出现、暂停及纯聆听零麦克风请求。逐课检查 168 节谱面与目标，模拟 MIDI 跑完整谱。使用已有 3:4 SVG 等比导出 512 像素方形系统封面。未逐秒人工审听。')
text('## 回归与交互')
text('57 项 Node 测试通过。文件麦克风完成两秒有效音频后自动进入快速校准，查看详情或选择精密模式保留手动入口。覆盖初始化超时、权限拒绝、中断、换设备、无输入与重试。一次重连返回了持续零值，界面显示输入异常，使用连续有信号的文件验证了后续流程。')
text('88 键逐键起音与音名、十触点、滑奏、延音、和弦缺音、输入切换与旋转通过自动化检查。桌面模拟十键并发音源，峰值约 0.807。五种视口测试了最后一张卡片与迷你栏、完整控制栏与导航的相对边界。短横屏收起重复顶栏，紧凑纵屏缩减封面留白。')
text('统一象牙纸色、墨绿、焦点与按压反馈。播放栏展开 260 ms，收起到迷你栏 220 ms，队列 220 ms，封面 220 ms，播放状态 140 ms。保留独立键程与减弱动画选项。新增展开及队列音效，重新调整轻触、确认、纸张、返回、收藏、校准、课程完成与失败提示的频带和时长。聆听时抑制普通点击，保留的反馈降低音量。拾音时屏蔽干扰。')
text('回归覆盖 MusicXML、MXL、MIDI 及选轨、PDF 翻页与书签、录音暂停和回放、含踏板的 MIDI 导出、文件麦克风实际录制和回放、音高仪表和 76 BPM 节拍时钟。麦克风录音只在临时测试浏览器内保存。')
text('长尾级进 F1 从 83.42% 回落到 82.79%。严格集合表中，正确被判错包含缺少和弦分量的情况，课堂对麦克风缺音会显示待确认，不计作已完成。单音的严格误判率达标，但所有组混合后未达标。')
md='\n'.join(results)+'\n'
Path('validation/V111.md').write_text(md)
from html import escape
page=Path('public/report-110.html').read_text().split('<body>')[0].replace('1.1.0','1.1.1')+'<body><main><a href="./">返回琴序</a>　<a href="report-110.html">上版测试</a>　<a href="https://github.com/rockybean/pages-hub/tree/main/Pianora/source/validation/v111">逐条数据</a>'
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
for key in ['concert-1180','mini-1180','concert-820','concert-390','mini-390','concert-320','concert-844','queue','preferences','after-noise1180','after-noise390','after-room','after-performance','after-pressed','pulse','take','pdf','pitch','mic-take','screen390','screen820']:
 path=v/(key+'.jpg')
 assert path.exists()
 page+=f'<a href="source/{path}"><img loading="lazy" style="max-width:100%;max-height:78vh" src="source/{path}" alt="{key}"></a>'
Path('public/report.html').write_text(page+'</main></body></html>')
