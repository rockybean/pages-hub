"""Compare complete takes and individual notes on identical source events."""
from pathlib import Path
from html import escape
import json, numpy as np,stats103 as s
v=Path("validation/v106")
read=lambda x:json.loads((v/(x+'.json')).read_bytes())
results=[]
def table(names,rows):
 results.extend(['','|'+'|'.join(names.split())+'|','|'+'---|'*len(names.split())]+['|'+'|'.join(map(str,row))+'|' for row in rows])
def text(data):
 results.extend(['',data])
results.append('# 琴序 V'+json.loads(Path('package.json').read_text())['version']+' · 象牙焕新验证手记')
text('基线 cca1845 对应正式版 V1.0.5。下列均为开发环境测试，不能据此认定真实钢琴或 iPad 达标。部分混音用于选择算法参数，不能视为独立盲测。')
text('## 识音链路与修复')
text('512 个原生采样一块进入 Worker，经噪声、瞬态与相位残差分析后，原系统只对至少两个强候选启动联合复核。弱声部被压低后，这个条件会挡住后续复核。新版在已有可信锚点时比较约 54 与 105 ms 两帧的双模板独立贡献，引入 162 棵树对局部半音与上下泛音竞争做判别。单独高频线不能扩展孤立琴音。旧音未消退又无间隔证据时保留原先的残差判定。')
text('首轮宽松扩展使双音 F1 降至 90.67%，主要新增错误来自高次泛音。最终方案限制缺乏独立证据的向上扩展，代价是部分真实八度仍会漏掉。当前实琴引擎未使用下列第三方转录权重。')
text('音高编码统一以 MIDI 60 表示 C4。固定节拍的时间格曾可收下相距过久的键，现在另查和弦跨度。演奏事件按编号去重，保留置信度、起音、原始和复核输出、过滤结果、目标及判定。现场没有同步 MIDI 时无法获知真实按键。')
text('## 1,642 组扩展测试')
text('使用 Salamander Grand Piano 和 Iowa Steinway 的单键录音，包含多档力度、44.1 与 48 kHz、纯净输入与叠加低频及宽带噪声。792 次单音含 88 键各 9 次。延音组用保留的旧音尾音与新和弦混合，不是实测踏板。连续和弦两组起点相距 340 毫秒。')
original=s.read
s.folder=str(v)+'/'
s.read=lambda x:original('extended' if x=='cases' else x)
s.folder='validation/v105/'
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
text(f'无外加噪声的 {len(clean)} 例单音 F1 为 {quiet[6]}%。单音总体未变。三音、四音达到开发集数值目标，无外加噪声单音略低于 97%，双音低于 95%。六音以上整组命中率仍很低，建议用 MIDI 或屏幕钢琴核对。')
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
text('## 沿用的 1,099 例与候选模型')
s.read=original
s.folder='validation/v105/'
old=s.summary('new')
assert s.read('cases')==read('cases')
s.folder=str(v)+'/'
new=s.summary('new')
table('类别 样例 旧F1% 新F1% 旧全对数 新全对数',[[name,new[k][0],old[k][6],new[k][6],old[k][7],new[k][7]] for k,name in [('single','单音'),('double','双音'),('triad','三音'),('complex','四音以上'),('repeat','重复音'),('all','总体')]])
text('重复间隔 95 与 125 ms 分别采用 44 与 58 ms 容差。静音等四个负例不足以推出真实环境误触率。')
models=[]
for key,title in [('new','琴序3.2'),('bp','Basic Pitch TS'),('mag','Magenta O&F'),('kong','Kong ONNX')]:
 d=s.summary(key,subset=True)
 assert d['all'][0]==74
 models.append([title,*[d[k][6] if k in d else '—' for k in ('single','double','triad','all')],*d['all'][7:10]])
table('配置 单音F1% 双音F1% 三音F1% 总F1% 全对数 均时ms P95ms',models)
text('同一 74 例比较。琴序在 Node 分块输入，Spotify Basic Pitch TS 与 Magenta 在 Chromium 中离线处理，Kong 为 CPU 双线程、补零至 10 秒的第三方 ONNX 转换和独立解码。各耗时为处理整例的墙钟时间，不能直接当作反馈延迟或论文结果。外部模型只用于比较，未装入产品。')
text('## 浏览器和连续音频')
timing=[]
for ver,file in [('1.0.5','browser-old'),('1.0.6','browser'),('1.0.6 中间版','browser-intermediate'),('1.0.6 开发压力轮','browser-load')]:
 x=read(file)
 timing.append([ver,len(x['traces']),*[round(np.percentile([r['ms'] for r in x['traces'] if (len(r['keys'])>1)==many],95),1) for many in (False,True)],round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
table('版本 确认批 单音P95ms 多音P95ms FPS 丢样 间隙',timing)
text('Linux Chromium 使用文件作为输入源。按实际确认批次的键数分类，从检测到的起音至两次动画帧回调计时，不含真实硬件链路和练习结算等待。同一环境对照，旧版、两次独立优化与并发压力轮分别保留。中间版仅在和弦复核间复用，最终把初判也纳入特征复用。压力轮与其它任务并发，出现丢样与长延迟。之后复用两轮识音之间的稳态特征、降低诊断页面刷新频率，1,642 例确认与待确认输出保持一致。单次测试的负载、批数有差异，不能归因于单一改动。一次测量恰逢重建 dist，Worker 请求返回 404，未产生有效数据，使用稳定构建复测。')
table('作品 目标音 漏音 多余 待确认 全对组 总组 F1% 起音MAE毫秒',[[x['id'],*[x[k] for k in ('expected','miss','fp','uncertain','exact','groups','f1','onsetMAE')]] for item in read('streams') for x in [item['summary']]])
text('整曲压力测试由 Verovio 时间线与 Salamander 同音色采样合成，固定速度，未加入真实房间声学。高密度素材的相邻起音可能同时落在 ±90 ms 窗口，整组统计比逐音匹配更苛刻。')
text('## 输出校准')
text('旧版虚拟键力度 0.68 对应采样增益约 0.594，100% 设置仍有力度层补偿。聆听和琴键共享用户音量，但只有聆听有总线。默认 70% 再衰减约 3.1 dB。实测八曲满量程差达 6.8 LU。未发现重复乘以用户音量。无法由数字输出推断 iPad 的实际声压或硬件路由。')
text('保留 Salamander 三层采样、原演奏的力度与节奏。键盘与练习示范补偿 6.5 dB，聆听按作品固定补偿 1.4 至 5.6 dB。主输出采用二倍过采样软限幅，低电平线性，无随时间抽动的压缩包络。主音量与各分量均按滑块位置的 1.35 次方映射。中文讲解为独立系统语音，读取主音量和语音音量，朗读时压低音乐。')
a,b=read('before'),read('after')
assert list(a)==list(b) and len(b)==14 and all(b[k]['truePeak']<=-1 for k in b)
table('名称 起音数 原LUFS 新LUFS 原dBTP 新dBTP 原LRA 新LRA',[[label,b[k]['notes'],*[r[k][f] for f in ['lufs','truePeak','lra'] for r in [a,b]]]for k,label in zip(b,'小星星 欢乐颂 前奏曲 致爱丽丝 小步舞曲 快乐的农夫 阿拉伯风格曲 月光第一乐章 单键 双键 三键 四键 六键 十键'.split())])
text('Chromium 离线音频上下文，双声道 44.1 kHz，全曲及固定 1.1 秒触键，主音量和对应通道均设为 100%。FFmpeg ebur128 真峰值模式。LUFS 为综合响度，dBTP 为真峰值，LRA 为响度范围。短触键的 LRA 不具代表性。系统语音和扬声器不经过此测量。')
text('## 教学与交互')
text('五指、连奏、断奏与踏板新增结合乐谱事件的动作提示。课程回归曾发现一个手指提示引用超出组件作用域。修正后在平板竖屏尺寸逐一检查左右手五指、连奏、断奏与踏板动作，重新检查多音课程入口。')
text('八首作品 79 课。本次沿用八首原谱，未改写乐谱或教学进度格式。23 个基础练习和 13 个实验室练习逐组核对谱面和目标。')
text('浏览器核对八首封面、音频总线、切曲静音和完整模拟 MIDI 跟弹。屏幕键盘逐键检查 88 个采样起点和移调。十个合成触点启动十个声源，本轮总线采样峰值约 0.719，松键后回落。仅为一次浏览器测试，不能证明真实触摸延迟、扬声器音质或所有和弦均不削波。校准缺区重试、学习位置恢复与谱面导入通过。')
text('播放量测试以单键采样检查主音量 100%、50%、0%，单声道合并峰值约 0.323、0.127、0。钢琴、节拍器、交互音效和音乐试听有实际波形。最初音乐测试未等到乐谱加载，改为等待试听状态后复测。系统中文语音的自然度与输出待验证。')
text('首次播放器回归中，连续跳转后未在测试窗口继续推进。改为在当前音频时钟上重排事件并定位采样偏移。复测跳转、刷新恢复、收藏、队列、全屏及 7 种视口通过。窗口模拟不能验证真机安全区与触控能力。')
text('真实立式与三角钢琴、不同麦克风距离、CC64 踏板、iPad Air 11 多点触控及长时间稳定性待验证。')
text('五个视口的八张卡片均高 244 px。三列时余下两张居中，屏幕键盘按压 50 ms、回弹 95 ms。下图为同一宽度的曲库区域，截图时隐藏固定导航，完整视口与其它宽度见逐条数据。')
md='\n'.join(results)+'\n'
Path('validation/V106.md').write_text(md)
from html import escape
page=Path('public/report-105.html').read_text().split('<body>')[0].replace('1.0.5','1.0.6')+'<body><main><a href="./">返回琴序</a>　<a href="report-105.html">上版测试</a>　<a href="https://github.com/rockybean/pages-hub/tree/main/Pianora/source/validation/v106">逐条数据</a>'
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
for title,file in [('V1.0.5','before'),('V1.0.6','after')]:
 page+=f'<h2>{title} · 1180 px</h2><img style="width:100%" src="source/validation/v106/{file}-1180.jpg" alt="{title} 曲库">'
Path('public/report.html').write_text(page+'</main></body></html>')
