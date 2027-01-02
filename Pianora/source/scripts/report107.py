"""Compare complete takes and individual notes on identical source events."""
from pathlib import Path
from html import escape
import json, numpy as np,stats103 as s
v=Path("validation/v107")
read=lambda x:json.loads((v/(x+'.json')).read_bytes())
results=[]
def table(names,rows):
 results.extend(['','|'+'|'.join(names.split())+'|','|'+'---|'*len(names.split())]+['|'+'|'.join(map(str,row))+'|' for row in rows])
def text(data):
 results.extend(['',data])
results.append('# 琴序 V'+json.loads(Path('package.json').read_text())['version']+' · 因材施教验证手记')

text('与 V1.0.6 正式版 25292d3 对照。下列数值来自开发回归集和 Linux Chromium，不代表真实房间、真实学生或 iPad 实测。')
text('## 钢琴声音从哪里变小')
text('逐一解码 90 个 Salamander 采样。相同中力度层的前 500 ms，C4 为 −20.40 dBFS，A7 为 −39.14 dBFS。高音衰减快，且旧版对不同音区使用相同的触键补偿。聆听时作品本身的配平也不同，旧版最轻和最响相差 3.7 LU。满量程下两个音量节点均为 1，没有发现重复衰减或低质量备用音源。')
samples=read('samples')
assert len(samples)==90
table('力度层 样本数 起音最小dBFS 起音中位dBFS 起音最大dBFS 最高峰dBFS',[[j,len(l),min(l),round(np.median(l),2),max(l),max(q['peak'] for q in rec)] for j in [4,8,14] for rec in [[x for k,x in samples.items() if k.endswith('v'+str(j))]] for l in [[x['attack'] for x in rec]]])
text('屏幕琴键力度 0.68，取平方根乘以中层系数 0.72。固定补偿从 6.5 提到 9.6 dB，C4 单音增益约从 1.25 提到 1.79。高于 C5 每半音再补 0.14 dB，最多 5 dB。聆听按下表作品顺序分别补偿 7、4.7、4.2、4.4、6.3、2.1、2.1、7.4 dB。保留原始力度、分句和衰减。独立通道与主输出各取滑块的 1.35 次方，最后经过二倍过采样软限幅。')
a,b=read('before'),read('after')
assert list(a)==list(b) and len(b)==14 and all(b[k]['truePeak']<=-1 for k in b)
table('名称 起音数 原LUFS 新LUFS 原dBTP 新dBTP 原LRA 新LRA',[[label,b[k]['notes'],*[r[k][f] for f in ['lufs','truePeak','lra'] for r in [a,b]]]for k,label in zip(b,'小星星 欢乐颂 前奏曲 致爱丽丝 小步舞曲 快乐的农夫 阿拉伯风格曲 月光第一乐章 单键 双键 三键 四键 六键 十键'.split())])
text('Chromium 离线音频上下文，双声道 44.1 kHz，全曲及固定 1.1 秒触键，主音量和对应通道均设为 100%。FFmpeg ebur128 真峰值模式。LUFS 为综合响度，dBTP 为真峰值，LRA 为响度范围。短触键的 LRA 不具代表性。系统语音和扬声器不经过此测量。')

text('浏览器实播测试中，主音量 100%、50%、0% 对应单键采样峰值约为 0.462、0.181、0。和弦、节拍器、交互声和音乐试听均有输出。十触点触发十个独立声源。讲解时压低钢琴与音乐，系统语音单独依主音量与语音设置发声。')
text('支持 Audio Session 的浏览器在采集前改为自动路由，停止麦克风后申请播放路由，设置页可查看状态。此举针对录音后可能滞留通话通道的问题。无法从数字波形确定用户设备是否实际发生路由问题。')
text('## 个性化练习验证')
text('三个隔离浏览器环境通过触摸事件演奏，读取正式练习报告生成建议。没有直接写入成绩。初学者依次完成找键、换键和重复起音，刷新后保留三项进度。延期、跳过、进入无提示复习通过。')
for label,msg in read('recommendations').items():text(('和弦组' if label=='chord' else '节奏组')+'　'+' '.join(msg.split()))
text('和弦组两次只按两键。逐音找到三个键后建议回到慢速合奏，未记作和弦过关。节奏组八组音高都匹配，但第一小节四次偏离节拍。以上是自动化测试输入，尚未衡量真实学生学习效果。')
text('能力依据最近八次同输入方式的相关记录。跳过、未确认、中断不扣能力。稳定掌握一课需同输入、间隔至少一天的两次干净独奏。跟弹后安排当日巩固，独奏后按 1、3、7、14 天调整，出错缩短间隔。复习可主动调整。跨日规则以测试时钟验证。')
table('作品 训练入口与调整',[
 ['小星星','反复起音与定位，已有基础可直接独奏'],['欢乐颂','停顿后回到乐句连接'],['前奏曲','分解和弦、相邻和声衔接'],['致爱丽丝','主题交替音与后段快速音型分开'],['小步舞曲','节拍不稳时回到三拍练习'],['快乐的农夫','先练左手旋律，再加右手和弦'],['阿拉伯风格曲','按实际无误结果在五档速度间调整'],['月光第一乐章','内声部、声部组合与和弦专项']])
text('## 识音与误判')
text('保留已有 Worker 和时序模型，补充对竞争音高的二次判断。对少数强弱候选并存的输出，比较早期与稳定频谱中的独立起音、谐波和高音相邻半音证据。多个弱音并存时跳过该过滤，避免把真和弦删掉。处理过程看不到目标谱面。使用过部分测试输入进行调试，非盲测。')
text('## 1,642 组扩展测试')
text('使用 Salamander Grand Piano 和 Iowa Steinway 的单键录音，包含多档力度、44.1 与 48 kHz、纯净输入与叠加低频及宽带噪声。792 次单音含 88 键各 9 次。延音组用保留的旧音尾音与新和弦混合，不是实测踏板。连续和弦两组起点相距 340 毫秒。')
original=s.read
s.folder=str(v)+'/'
s.read=lambda x:original('extended' if x=='cases' else x)
s.folder='validation/v106/'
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
clean=[x['id'] for x in corpus if x['kind']=='single' and x['noise']==0]
hits=[x for x in read('current') if x['id'] in clean]
s.read=lambda x:corpus if x=='cases' else hits
quiet=s.summary('current')['single']

text(f'无外加噪声的 {len(clean)} 例单音 F1 为 {quiet[6]}%。双音仍低于 95%，复杂和弦整组命中率很低，推荐使用 MIDI。八度、三音以上、余音和连续和弦的 F1 没有提高。')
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
text('## 沿用的 1,099 例')
s.read=original
s.folder='validation/v106/'
old=s.summary('new')
assert s.read('cases')==read('cases')
s.folder=str(v)+'/'
new=s.summary('new')
table('类别 样例 旧F1% 新F1% 旧全对数 新全对数',[[name,new[k][0],old[k][6],new[k][6],old[k][7],new[k][7]] for k,name in [('single','单音'),('double','双音'),('triad','三音'),('complex','四音以上'),('repeat','重复音'),('all','总体')]])
text('重复间隔 95 与 125 ms 分别采用 44 与 58 ms 容差。静音等四个负例不足以推出真实环境误触率。')
text('## 浏览器和连续音频')
timing=[]

for ver,file in [('1.0.6','browser-old'),('1.0.7','browser')]:
 x=read(file)
 timing.append([ver,len(x['traces']),*[round(np.percentile([r['ms'] for r in x['traces'] if (len(r['keys'])>1)==many],95),1) for many in (False,True)],round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
table('版本 确认批 单音P95ms 多音P95ms FPS 丢样 间隙',timing)

text('在 Chromium 的文件麦克风上，从估计起音到两次绘制回调计时。按确认批内音符数分组，包含分析与线程开销，不含外部硬件及后续和弦等待。批次数不同，单轮差异不证明所有设备提速。')
text('## 回归与设备边界')
text('八首曲目 79 课，逐首检查教学入口和封面，验证分级策略的范围与手别，并对八首运行完整模拟 MIDI 跟弹。测试 88 键、十个合成触点、滑奏、延音、播放隔离、权限拒绝、校准、录音回放、导入及听歌。用相同站点路径从旧版切换至新版，核对原 IndexedDB 演奏记录与继续练习位置。')
text('曲库在 340、390、820、1180、1520 px 五档宽度下，八张卡片均高 244 px。检测同组封面、标题、控制位置及横向溢出。截图展示真实浏览器视口，曲库全览为隐藏固定导航后的内容区。')
text('待实机验证的项目包括 iPad Air 11 扬声器与耳机、Safari 和主屏幕模式同音量 A/B、系统语音自然度、录音路由恢复、教室回声、真实钢琴与同步 MIDI 对照、十指触摸和长时热稳定性。')
md='\n'.join(results)+'\n'
Path('validation/V107.md').write_text(md)
from html import escape
page=Path('public/report-106.html').read_text().split('<body>')[0].replace('1.0.6','1.0.7')+'<body><main><a href="./">返回琴序</a>　<a href="report-106.html">上版测试</a>　<a href="https://github.com/rockybean/pages-hub/tree/main/Pianora/source/validation/v107">逐条数据</a>'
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

for suffix,label in [('home','琴房'),('1180','曲库'),('lesson','学习'),('score','跟弹'),('listen','聆听'),('detail','曲目详情'),('history','档案'),('settings','设置'),('portrait','竖屏'),('mobile','手机'),('welcome','欢迎')]:
 page+='<h2>'+label+'</h2>'
 for ver,file in [('V1.0.6','before'),('V1.0.7','after')]:
  path=v/(file+'-'+suffix+'.jpg')
  assert path.is_file()
  page+=f'<p>{ver}</p><a href="source/{path}"><img loading="lazy" style="display:block;width:100%;max-height:85vh;object-fit:contain" src="source/{path}" alt="{ver} {label}"></a>'
Path('public/report.html').write_text(page+'</main></body></html>')
