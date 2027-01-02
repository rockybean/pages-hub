"""Compare complete takes and individual notes on identical source events."""
from pathlib import Path
from html import escape
import json, numpy as np,stats103 as s
v=Path("validation/v109")
read=lambda x:json.loads((v/(x+'.json')).read_bytes())
results=[]
def table(names,rows):
 results.extend(['','|'+'|'.join(names.split())+'|','|'+'---|'*len(names.split())]+['|'+'|'.join(map(str,row))+'|' for row in rows])
def text(data):
 results.extend(['',data])
results.append('# 琴序 V'+json.loads(Path('package.json').read_text())['version']+' · 象牙之美验证手记')
text('与 V1.0.8 正式版 aa4df03 对照。数据来自开发回归集和 Linux Chromium。真实钢琴、家庭录音链路和 iPad 仍待实机验证。')
text('## 两秒后为什么没有继续')
text('旧版 Setup 已经显示底噪时，在测试中进度为满且继续按钮已启用。但按钮在说明与设置下方，首屏看不到。另一个独立问题是用界面电平消息计时，间隔超过 180 ms 会重置，零输入或上四分位 RMS 超过 0.025（约 −32 dBFS）也会反复重测。用户描述的 −49.4 dBFS 低于这道门限，没有证据表明当时是噪声过大。')
table('视口 原按钮下缘px 新按钮下缘px',[[x,round(y,1),round(z,1)] for x,y,z in [('1180×820',868.66,490.44),('1024×700',856.30,459.97),('820×1180',1003.75,521.16),('390×750',834.8,444.81),('844×390',837.09,319.19)]])
text('engine/roomNoise.js 和 worker.js 在输入稳定 120 ms 后按采样点计时。44.1 / 48 kHz 各取 88,200 / 96,000 点。按 20 ms RMS 的第 40 百分位与上四分位、100 ms 频谱中位数和四个频段估计环境。正常背景声只影响评价，持续全零、过载、断流和损坏数据会提示检查。audio.js、main.jsx、Environment.jsx 和 collection.css 将授权、初始化、连接、采集、分析、完成和异常分开。连接后 8 秒仍未完成可重试或换设备，快速与精密入口都移到详情之前。')
text('文件麦克风测试覆盖权限拒绝、初始化挂起、静音中断、转入后台、切换设备和两类校准。首次连续五组回放在最后一次三和弦出现缺音，未通过。复跑五组与录音回放通过。两秒检测在两次试验中均成功，后续识音仍会漏检。另有一次后台中断复测的重试按钮尺寸归零。固定保留操作区，并让设备详情由用户展开后，四次中断与重试均通过。')
text('## 原有曲库与琴房')
text('沿用 13 份曲谱和 131 节曲目课。下表列出上版新增五首作品的演奏顺序、音符与教学分段。本次未更改版本或重新校订谱本。')
table('曲目 展开小节 起音 课程 最大时差格数 教学重点',[[title,r[3],r[1],n,r[5],topic] for title,n,topic,line in zip(['G小调小步舞曲','旋律','坦率','E小调前奏曲','土耳其进行曲'],[10,9,9,10,14],['三拍与换段','两对一与呼吸','长和弦与短音弧线','共同音与和声下行','弱起、装饰音、八度及尾声'],Path('validation/v108/scores.txt').read_text().splitlines()) for r in [line.split()]])
import re
vertical=re.findall(r'已匹配 (\d+) / (\d+) 组', (v/'vertical.txt').read_text())
assert len(vertical)==13 and all(int(n)>0 and n==m for n,m in vertical)
text('下表使用 Verovio 输出的完整模拟 MIDI 事件，与浏览器内等待跟弹的报告核对。播放检查逐首启动音频、查看键盘和谱面并暂停。录音与导入为代表性流程，未对每首曲目与所有输入逐项交叉验证。')
table('作品 课程入口 模拟MIDI匹配 预期音组',[[label,n,*pair] for label,n,pair in zip('小星星 欢乐颂 C大调前奏曲 致爱丽丝 G大调小步舞曲 快乐的农夫 阿拉伯风格曲 月光第一乐章 G小调小步舞曲 旋律 坦率 E小调前奏曲 土耳其进行曲'.split(),[8,9,9,12,10,9,10,12,10,9,9,10,14],vertical)])
text('浏览器实际操作测试使用两个屏幕起音和一次延音，暂停后续录、回放并解析导出 MIDI 的 Note On、Note Off 与 CC64。用 C4 钢琴单音文件作为浏览器麦克风，读取输入波形、识音和音分估计，实际调用 MediaRecorder 录制并播放。五组校准及随谱录音另用合成的测试输入。未采集用户数据。')
text('实测 MusicXML、MXL、MIDI、双轨选择和双页 PDF 的翻页、标记及阅读位置。PDF 只阅读，MIDI 自动转换为音名时间轴。三种音色共用同一个三角琴，暖色和柔和改变滤波，不声称有独立立式琴采样。')
text('## 数字输出')
b=read('after')
a=json.loads(Path('validation/v108/after.json').read_bytes())
assert len(b)==19 and all(b[k]['truePeak']<=-1 for k in b)
table('名称 起音数 原LUFS 新LUFS 真峰值dBTP 响度范围LU',[[label,b[k]['notes'],a.get(k,{}).get('lufs','—'),b[k]['lufs'],b[k]['truePeak'],b[k]['lra']] for k,label in zip(b,'小星星 欢乐颂 C大调前奏曲 致爱丽丝 G大调小步舞曲 快乐的农夫 阿拉伯风格曲 月光第一乐章 G小调小步舞曲 旋律 坦率 E小调前奏曲 土耳其进行曲 单键 双键 三键 四键 六键 十键'.split())])
text('Chromium 离线音频上下文，双声道 44.1 kHz，全曲及固定 1.1 秒触键，主音量和对应通道均设为 100%。FFmpeg ebur128 真峰值模式。LUFS 为综合响度，dBTP 为真峰值，LRA 为响度范围。短触键的 LRA 不具代表性。系统语音和扬声器不经过此测量。')

text('浏览器实播测试中，主音量 100%、50%、0% 对应单键采样峰值约为 0.462、0.181、0。和弦、节拍器、交互声和音乐试听均有输出。十触点触发十个独立声源。讲解时压低钢琴与音乐，系统语音单独依主音量与语音设置发声。')
text('## 识音与误判')
text('3.4 继续使用本地 Worker 的多窗频谱、谐波拟合、时序分类和起音跟踪。engine/unison.js 只复核具有独立频谱拟合证据的八度候选，比较起音、全窗和尾段的谐波变化，不读取乐谱。浅层梯度提升树用两个开发采样层构造 50,000 组合，前 44,000 用于训练。测评存在同源录音和调参，不是盲测。')
text('dsp.js 在校准后区分起音门限与弱音保留门限。无活跃音符且背景持续稳定时才缓慢更新基线。studio.jsx 记录未确认的麦克风和弦，保留定位和重试入口，不用系统缺音给能力降级。')
text('## 1,642 组扩展测试')
text('使用 Salamander Grand Piano 和 Iowa Steinway 的单键录音，包含多档力度、44.1 与 48 kHz、纯净输入与叠加低频及宽带噪声。792 次单音含 88 键各 9 次。延音组用保留的旧音尾音与新和弦混合，不是实测踏板。连续和弦两组起点相距 340 毫秒。')
original=s.read
s.folder=str(v)+'/'
s.read=lambda x:original('extended' if x=='cases' else x)
s.folder='validation/v108/'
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

text(f'无外加噪声的 {len(clean)} 例单音 F1 为 {quiet[6]}%。双音仍低于 95%。八度双音整组全对由 25 增至 28。六音以上整组正确率低，建议使用 MIDI。')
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
text('## 家庭噪声混合试验')
text('微软 MS-SNSD 的 noise_test 录音（版本 fe61c4b，MIT）分别取空调、邻居背景、人群、关门。每个场景用 188 组单音至八音，另测 20 段一秒纯背景。音频在 44.1 kHz 按整段 RMS 混合，旧版用分块上四分位模拟底噪，新版实跑两秒分析。两种方法对同一输入逐音计数。')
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
  rows.append([env,{'AirConditioner':30,'Neighbor':20}.get(env,10),'1.0.8' if variant=='old' else '1.0.9',round(200*tp/(2*tp+fp+fn),2),tp,fp,fn,percent(exact/188),percent(pending/188),empty])
table('录音 信噪比dB 版本 F1% 匹配 误报 漏报 整组正确 含不确定 纯背景误报数',rows)
text('同一噪声录音的不同片段存在相关性。初版在邻居纯背景中误报两个音，均发生在第 46 毫秒。启动和断流恢复时，采满五帧起音历史前只给出待确认。重跑四类纯背景共 80 段没有确认事件。刚开始监听就弹的音可能需要重弹。邻居背景与钢琴混合时漏报减少，误报从 20 增至 31。强干扰下仍有大量漏检与误报，建议换位置或使用 MIDI。不能用这些结果推算真实房间准确率。')
text('## 沿用的 1,099 例')
s.read=original
s.folder='validation/v108/'
old=s.summary('new')
assert s.read('cases')==read('cases')
s.folder=str(v)+'/'
new=s.summary('new')
table('类别 样例 旧F1% 新F1% 旧全对数 新全对数',[[name,new[k][0],old[k][6],new[k][6],old[k][7],new[k][7]] for k,name in [('single','单音'),('double','双音'),('triad','三音'),('complex','四音以上'),('repeat','重复音'),('all','总体')]])
models=[]
for key,title in [('new','琴序3.4'),('bp','Basic Pitch TS'),('mag','Magenta O&F'),('kong','Kong ONNX')]:
 s.folder=str(v)+'/' if key=='new' else 'validation/v108/'
 d=s.summary(key,subset=True)
 assert d['all'][0]==74
 models.append([title,*[d[k][6] if k in d else '—' for k in ('single','double','triad','all')],*d['all'][7:10]])
table('配置 单音F1% 双音F1% 三音F1% 总F1% 全对数 均时ms P95ms',models)
text('同一 74 例比较。外部模型沿用上版保存的输出与耗时。本次只重跑琴序。琴序在 Node 分块输入，Spotify Basic Pitch TS 与 Magenta 在 Chromium 中离线处理，Kong 为 CPU 双线程、补零至 10 秒的第三方 ONNX 转换和独立解码。各耗时为处理整例的墙钟时间，不能直接当作反馈延迟或论文结果。外部模型只用于比较，未装入产品。')
text('重复间隔 95 与 125 ms 分别采用 44 与 58 ms 容差。静音等四个负例不足以推出真实环境误触率。')
text('1,099 例中双音改善，三音全对减少一组。两组回归集的音源、音区和配比不同，不合并计算。')
text('## 浏览器和连续音频')
timing=[]

for ver,file in [('1.0.8','browser-old'),('1.0.9','browser')]:
 x=read(file)
 timing.append([ver,len(x['traces']),*[round(np.percentile([r['ms'] for r in x['traces'] if (len(r['keys'])>1)==many],95),1) for many in (False,True)],round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
table('版本 确认批 单音P95ms 多音P95ms FPS 丢样 间隙',timing)

text('在 Chromium 的文件麦克风上，从估计起音到两次绘制回调计时。按确认批内音符数分组，包含分析与线程开销，不含外部硬件及后续和弦等待。批次数不同，单轮差异不证明所有设备提速。')
text('## 回归与设备边界')
text('48 项自动化单元与集成测试通过。完整模拟 MIDI 输入逐首走过 13 份乐谱的跟弹和报告。软件测试还涉及 88 键音高与音频启动、十个触点、滑奏、部分和弦、切换输入、播放隔离、拒绝授权、分级建议和同路径跨版保存。')
text('曲库在 340、390、820、1180、1520 px 五档宽度下，十三张卡片均高 244 px。检测同组封面、标题、控制位置及横向溢出。截图展示真实浏览器视口，曲库全览为隐藏固定导航后的内容区。')
text('13 张 240×320 无字封面以统一索引加载，在 30、48、96、160、240 px 五档各解码为 13 份不同像素内容。图标使用 24×24 圆角线条。琴键按下改变厚度与反光，收藏填充可逆，翻页保留纸边，录音波形和检测环随输入变化。播放器进度条曾拦截点击，已缩小垂直命中范围。')
text('14 个交互音效分别为木触、重要确认、返回、展开、收起、收藏、取消收藏、翻页、录音开始、停止、保存、校准完成、课程完成、操作失败。使用独立通道、短促包络与不同摩擦或共振参数。麦克风监听期间抑制普通提示声。')
text('待实机验证的项目包括 iPad Air 11 扬声器与耳机、Safari 和主屏幕模式同音量 A/B、系统语音自然度、录音路由恢复、教室回声、真实钢琴与同步 MIDI 对照、十指触摸和长时热稳定性。')
md='\n'.join(results)+'\n'
Path('validation/V109.md').write_text(md)
from html import escape
page=Path('public/report-108.html').read_text().split('<body>')[0].replace('1.0.8','1.0.9')+'<body><main><a href="./">返回琴序</a>　<a href="report-108.html">上版测试</a>　<a href="https://github.com/rockybean/pages-hub/tree/main/Pianora/source/validation/v109">逐条数据</a>'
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
 for ver,file in [('V1.0.8','before'),('V1.0.9','after')]:
  path=v/(file+'-'+suffix+'.jpg')
  assert path.is_file()
  page+=f'<p>{ver}</p><a href="source/{path}"><img loading="lazy" style="display:block;width:100%;max-height:85vh;object-fit:contain" src="source/{path}" alt="{ver} {label}"></a>'
for key in ['collection','mini-1180','mini-390','pulse','pitch','take','pdf','mic-take','screen390','screen820']:
 path=v/(key+'.jpg')
 page+=f'<a href="source/{path}"><img loading="lazy" style="max-width:100%;max-height:78vh" src="source/{path}" alt="{key}"></a>'
Path('public/report.html').write_text(page+'</main></body></html>')
