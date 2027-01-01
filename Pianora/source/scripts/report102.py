"""Build the public regression report from saved PCM and Chromium traces."""
import json, shutil
from pathlib import Path
import numpy as np
import metrics as m
root=Path('validation')
dest=Path('public/results/v102')
dest.mkdir(parents=True,exist_ok=True)
for p in (root/'v102').glob('*.json'):shutil.copy(p,dest/p.name)
for p in (root/'views').glob('*.jpg'):shutil.copy(p,dest/p.name)
def load(version,key):
 return json.loads((root/version/(key+'.json')).read_text())
def scores(version,key='new',subset=False):
 m.folder='validation/'+version+'/'
 return m.summary(key,subset=subset)
def tag(row,cell):
 return '<tr>'+''.join(f'<{cell}>{v}</{cell}>'for v in row)+'</tr>'
def grid(cols,rows):
 return '<div class="scroll"><table>'+tag(cols.split(),'th')+''.join(tag(r,'td') for r in rows)+'</table></div>'
old=scores('v101')
new=scores('v102')
assert load('v101','cases')==load('v102','cases')
a,b=(load(v,'new') for v in ('v101','v102'))
same=sum((x['id'],x['hits'])==(y['id'],y['hits']) for x,y in zip(a,b))
keys={'all':'全部','single':'单音','bass':'低音 21–44','mid':'中音 45–84','treble':'高音 85–108','pp':'Iowa 弱奏','double':'双音','octave':'八度','triad':'三音','complex':'四至五音','spread':'错开进入','arpeggio':'分解','repeat':'重复音','repeat125':'125 ms','repeat95':'95 ms','tails':'保留尾音','pedalMix':'和弦叠响','negative':'干扰'}
rows=[]
for k,label in keys.items():
 v=new[k]
 rows.append([label,v[0],old[k][6] if k!='negative' else '—',*(v[4:7] if k!='negative' else ['—']*3),v[7],v[2],v[3],v[10] or '—'])
models=[]
for k,label in [('new','琴序实时引擎'),('bp','Spotify Basic Pitch TS'),('mag','Magenta Onsets & Frames'),('kong','Kong ONNX 音符头')]:
 x=scores('v102',k,True)
 assert x['all'][0]==74
 models.append([label]+[x[i][6] for i in ['single','double','triad','repeat','tails','all']]+x['all'][8:10])
browser=[]
for k,label in [('replay101-busy','1.0.1 同机并行'),('replay101','1.0.1 复测'),('browser-blur','1.0.2 初稿'),('browser','1.0.2 修订'),('browser-check','1.0.2 复测')]:
 if not (root/'v102'/(k+'.json')).exists():continue
 x=load('v102',k)
 assert x['cases']==load('v101','browser')['cases']
 perf=x['latest']
 def p95(n):return round(np.percentile([r['ms']for r in x['traces']if (len(r['keys'])==1)==n],95),1)
 browser.append([label,len(x['traces']),p95(True),p95(False),round(x['fps'],1),perf['samplesLost'],perf['gaps'],perf['late']])
long=load('v102','long-new')
proof='https://github.com/rockybean/pages-hub/tree/v1.0.2/Pianora/source'
html=f'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>琴序 1.0.2 · 验证手记</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#f5f0e5;color:#302c25;font:16px/1.8 system-ui}}main{{max-width:1080px;margin:auto;padding:4vw}}h1,h2,h3{{font-family:Georgia,"Songti SC",serif;color:#365b4c;line-height:1.4}}h2{{margin-top:2em;border-top:1px solid #c2af89;padding-top:1em}}a{{color:#365b4c;text-underline-offset:4px}}.scroll{{overflow:auto}}table{{background:#fffdf6;border-collapse:collapse;width:100%;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}}th,td{{text-align:right;padding:8px 12px;border-bottom:1px solid #ded6c7}}th{{background:#dde8dc}}td:first-child,th:first-child{{text-align:left}}section{{display:grid;grid-template-columns:1fr 1fr;gap:16px}}img{{display:block;width:100%;margin:10px 0;border:1px solid #ded6c7}}small{{color:#776b5d}}@media(max-width:650px){{section{{grid-template-columns:1fr}}}}</style></head>
<body><main><a href="./">返回琴序</a>　 <a href="./report-101.html">1.0.1 原报告</a>　<a href="{proof}">源码与脚本</a><h1>琴语新生 · V1.0.2 验证手记</h1>
<p>预发布验证记录。基线是 v1.0.1 的 e2a0433。本次保留实时声学模型，重做校准判定、交互和播放流程。下列数字来自自动化开发测试，无法推断某台实体钢琴的准确率。</p>
<h2>同源音频对照</h2><p>逐条比对 {len(a)} 个相同测试用例，其中 {same} 条的完整起音预测完全相同（含音高、时间、置信度、输出时刻和状态）。两版单音算法输出 P95 分别为 {old['single'][10]} 和 {new['single'][10]} ms。表内精确率 P、召回率 R、F1 单位为 %。全对表示无多音或缺音的完整用例数。</p>
{grid('场景 组数 旧F1 新P 新R 新F1 全对 误报 漏报 输出P95(ms)',rows)}
<p>沿用授权独立琴键录音、移调、错位混音、保留余音、噪声和合成语音。仅 confirmed 起音按完整 MIDI 编号一对一匹配，容差通常为 90 ms，125 和 95 ms 连击分别用 58 和 44 ms。单音覆盖 88 键。部分来源与训练同源，有复用录音，不属于盲测。四条干扰样本不能代表所有真实房间。高音、极弱奏、快速连击及复杂和弦仍需改进。</p>
<h2>候选模型复测</h2><p>各方案同用 74 段 PCM。后两列为每段完整计算用时，单位 ms。不同处理窗口和后端的整段时间不可当作实时跟弹反馈延迟。Basic Pitch 与 Magenta 在 Chromium TF.js WASM 下运行，Kong 使用 CPU 双线程 ONNX 和自编峰值解码器，无踏板头。外部候选权重未部署。</p>
{grid('路径 单音F1 双音F1 三音F1 连击F1 余音F1 总F1 平均 P95',models)}
<h2>浏览器反馈与连续输入</h2>
{grid('构建 输出帧 单音P95 多音P95 FPS 丢采样 断点 过期块',browser)}
<p>Linux Chromium，1180 × 820，35 个音频用例，约 33.7 秒。单音与多音按每个确认帧的实际输出数分组。计时从估算起音到主线程收到事件后的第二次动画帧，单位 ms，未包含硬件延迟或完整和弦评分。帧数变化可能来自浏览器文件输入的采样时序。第一轮旧版与其他任务并行，另列。新版初稿出现掉帧，随后移除动态背景模糊并隔离诊断层。</p>
<p>Node 加速回放 1,800 秒 PCM，{long['blocks']:,} 个块，记录 {long['gaps']} 个时标断点。每五分钟主动垃圾回收，首个五分钟至末次 JS 堆为 {long['points'][1]['heapUsed']/1048576:.2f} 至 {long['points'][-1]['heapUsed']/1048576:.2f} MiB。无 iPad、同步 MIDI 参照录音或声学回环设备，真机 30 分钟、蓝牙、真实人声、实际踏板和扬声器串音均待测试。</p>
<h2>校准、课程和交互</h2>
<p>旧版统计把 C3、C5 都计入了中音区。校准改用 21–48、49–71、72–108，独立于上表的历史评测分区。每组需两次起音。跳过、半个和弦、重复时间戳均不能完整通过。旧截图中 C3 被认作 C♯1 的现场音频缺失，无法断言声学误判已经排除。</p>
<p>浏览器脚本验证免授权聆听、搜索与收藏、队列、跳转、恢复播放位置，文件麦克风校准、录音与回放，测试 MIDI 的逐键校准、错音重试、分手合奏及位置恢复。录音脚本首次失败时在静音段就提前结束，改为等待判定事件后通过。并行测试期间另有一次麦克风校准超时，单独重跑通过，未定位确切原因。另通过 Web Audio 输出总线检查界面触击、三首曲目的实际音频输出、音量归零和暂停。一次在本地测试过程中更新构建导致旧哈希资源 404，固定构建后课程复测通过。三首谱面的 MIDI 自洽性检查为 42、62 和 545 组。屏幕测试包含 1180 × 820、820 × 1180、1366 × 768、600 × 640、390 × 844、320 × 620 和 844 × 390。系统语音可用性和听感依赖本机，未做真人听感验收。</p>
<p>本版可演奏 3 首，共 21 个曲目章节，另有 10 类技术练习。其余 27 首仅保留教学规划。<a href="{proof}/validation">查看完整记录</a>　<a href="{proof}/THIRD_PARTY.md">曲谱、采样与模型许可</a></p>
<h2>页面对照</h2><p>固定画幅 1180 × 820。点击图片查看原图。</p>'''
def shot(n,label):
 path='./results/v102/after-'+n+'.jpg'
 return f'<a href="{path}">{label}<img loading="lazy" alt="{label}" src="{path}"></a>'
for key,label in [('setup','选择钢琴'),('home','琴房'),('library','图书馆'),('studio','跟弹')]:
 html+='<h3>'+label+'</h3><section>'+shot(key,'1.0.1').replace('after-','before-')+shot(key,'1.0.2')+'</section>'
html+='<h3>新增体验</h3><section>'+''.join(shot(k,n)for k,n in [('welcome','首次启动'),('listen','专注聆听'),('calibration','独立起音'),('verified','补测报告'),('teaching','课程引导')])+'</section>'
html+='<h2>原始验证记录</h2><p>'+'　'.join(f'<a href="./results/v102/{p.name}">{p.name}</a>'for p in sorted(dest.glob('*.json')) )+'</p></main></body></html>'
Path('public/report.html').write_text(html)
print(browser)
