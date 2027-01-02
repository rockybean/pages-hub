"""Compare complete takes and individual notes on identical source events."""
from pathlib import Path
from html import escape
import json, numpy as np,stats103 as s
v=Path("validation/v105")
read=lambda x:json.loads((v/(x+'.json')).read_bytes())
results=[]
def table(names,rows):
 results.extend(['','|'+'|'.join(names.split())+'|','|'+'---|'*len(names.split())]+['|'+'|'.join(map(str,row))+'|' for row in rows])
def text(data):
 results.extend(['',data])
results.append('# 琴序 V'+json.loads(Path('package.json').read_text())['version']+' · 循序渐进验证手记')
text('基线 56ea03b 是保留的 V1.0.4 本地代码。下列均为开发环境测试，不能据此认定真实钢琴或 iPad 达标。部分混音用于选择算法参数，不能视为独立盲测。')
text('## 1,642 组扩展测试')
text('使用 Salamander Grand Piano 和 Iowa Steinway 的单键录音，包含多档力度、44.1 与 48 kHz、纯净输入与叠加低频及宽带噪声。792 次单音含 88 键各 9 次。延音组用保留的旧音尾音与新和弦混合，不是实测踏板。连续和弦两组起点相距 340 毫秒。')
original=s.read
s.folder=str(v)+'/'
s.read=lambda x:original('extended' if x=='cases' else x)
old=s.summary('before');new=s.summary('current')
assert new['all'][0]==len(read('extended'))==len(read('before'))==1642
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
text(f'无外加噪声的 {len(clean)} 例单音 F1 为 {quiet[6]}%。单音合计与三音达到数值目标，无外加噪声子集略低于 97%，双音低于 95%，四音低于 88%。六音以上整组命中率仍很低，建议用 MIDI 或屏幕钢琴核对。')
text('按同一 MIDI 音高和起音相差不超过 90 ms 一对一配对。漏音率为漏报除以应弹音，误音率为误报除以已确认音。整组正确要求没有漏报、误报，待确认列单独统计有未确认输出的样例比例。只统计已确认事件计算 F1，未确认不替代真值。')
text('## 沿用的 1,099 例与候选模型')
s.read=original
s.folder='validation/physical/'
old=s.summary('new')
assert s.read('cases')==read('cases')
s.folder=str(v)+'/'
new=s.summary('new')
table('类别 样例 旧F1% 新F1% 旧全对数 新全对数',[[name,new[k][0],old[k][6],new[k][6],old[k][7],new[k][7]] for k,name in [('single','单音'),('double','双音'),('triad','三音'),('complex','四音以上'),('repeat','重复音'),('all','总体')]])
text('重复间隔 95 与 125 ms 分别采用 44 与 58 ms 容差。原三音集合的逐音 F1 有提升，但全对数减少两组。静音等四个负例不足以推出真实环境误触率。')
models=[]
for key,title in [('new','琴序3.1'),('bp','Basic Pitch TS'),('mag','Magenta O&F'),('kong','Kong ONNX')]:
 d=s.summary(key,subset=True)
 assert d['all'][0]==74
 models.append([title,*[d[k][6] if k in d else '—' for k in ('single','double','triad','all')],*d['all'][7:10]])
table('配置 单音F1% 双音F1% 三音F1% 总F1% 全对数 均时ms P95ms',models)
text('同一 74 例比较。琴序在 Node 分块输入，Spotify Basic Pitch TS 与 Magenta 在 Chromium 中离线处理，Kong 为 CPU 双线程、补零至 10 秒的第三方 ONNX 转换和独立解码。各耗时为处理整例的墙钟时间，不能直接当作反馈延迟或论文结果。外部模型只用于比较，未装入产品。')
text('## 浏览器和连续音频')
timing=[]
for ver,folder in [('1.0.4','physical'),('1.0.5','v105')]:
 x=json.loads(Path('validation/'+folder+'/browser.json').read_bytes())
 timing.append([ver,len(x['traces']),*[round(np.percentile([r['ms'] for r in x['traces'] if (len(r['keys'])>1)==many],95),1) for many in (False,True)],round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
table('版本 确认批 单音P95ms 多音P95ms FPS 丢样 间隙',timing)
text('Linux Chromium 使用文件作为输入源。按实际确认批次的键数分类，从检测到的起音至两次动画帧回调计时，不含真实硬件链路和练习结算等待。旧版为历史运行。两次负载和确认批数有差异，不能据此断言所有设备达标。')
table('作品 目标音 漏音 多余 待确认 全对组 总组 F1% 起音MAE毫秒',[[x['id'],*[x[k] for k in ('expected','miss','fp','uncertain','exact','groups','f1','onsetMAE')]] for item in read('streams') for x in [item['summary']]])
text('整曲压力测试由 Verovio 时间线与 Salamander 同音色采样合成，固定速度，未加入真实房间声学。高密度素材的相邻起音可能同时落在 ±90 ms 窗口，整组统计比逐音匹配更苛刻。')
text('## 教学与交互')
text('八首作品 79 课。三首新增教学谱按起音、时间、谱表与 LilyPond 的参考导出比对，352、480、1144 个起音一致。对照同一转录，不代替教师对历史版本与指法的逐项复核。23 个基础练习和 13 个实验室练习逐组核对谱面和目标。')
text('浏览器核对八首封面、音频总线、切曲静音和完整模拟 MIDI 跟弹。屏幕键盘逐键检查 88 个采样起点和移调。十个合成触点启动十个声源，本轮总线采样峰值约 0.402，松键后回落。仅为一次浏览器测试，不能证明真实触摸延迟、扬声器音质或所有和弦均不削波。校准缺区重试、学习位置恢复与谱面导入通过。')
text('真实立式与三角钢琴、不同麦克风距离、CC64 踏板、iPad Air 11 多点触控及长时间稳定性待验证。')
md='\n'.join(results)+'\n'
Path('validation/V105.md').write_text(md)
from html import escape
page=Path('public/report-104.html').read_text().split('<body>')[0].replace('1.0.4','1.0.5')+'<body><main><a href="./">返回琴序</a>　<a href="report-104.html">上版测试</a>　<a href="https://github.com/rockybean/pages-hub/tree/main/Pianora/source/validation/v105">逐条数据</a>'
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
