"""Run from Pianora/source. Public report uses aggregate results and test fixtures only."""
from stats103 import summary, read, np
from pathlib import Path
import json, shutil
from html import escape
folder=Path('validation/v103')
public=Path('public/results/v103')
public.mkdir(exist_ok=True)
def table(head,rows):
    def row(tag,cols):
        return '<tr>'+''.join(f'<{tag}>{escape(str(cell))}</{tag}>' for cell in cols)+'</tr>'
    return '<div class="scroll"><table>'+row('th',head.split())+''.join(row('td',cols) for cols in rows)+'</table></div>'
old,new=summary('base'),summary('new')
fields=dict(single='单音',bass='低音 21–44',mid='中音 45–84',treble='高音 85–108',pp='极弱 pp',double='双音',octave='其中八度',triad='三音',complex='四音及以上',spread='错时进入',repeat='同键连击',repeat500='500 ms',repeat250='250 ms',repeat125='125 ms',repeat95='95 ms',arpeggio='分解',rolledBass='低音滚奏',pedalMix='叠加余音',tails='尾音干扰',quietNoise='低噪',replay48='48 kHz 重采样',all='全部')
metrics=table('场景 例数 旧F1 新F1 新精确率 新召回率 旧全对 新全对 误报 漏报',[
 [label,new[k][0],*(f'{v:.2f}%' for v in (old[k][6],new[k][6],new[k][4],new[k][5])),old[k][7],new[k][7],new[k][2],new[k][3]] for k,label in fields.items()])
models=[]
for name,id in [('1.0.2','base'),('1.0.3','new'),('Basic Pitch TS','bp'),('Magenta O&F','mag'),('Kong ONNX 音符头','kong')]:
    m=summary(id,subset=True)
    assert m['all'][0]==74
    models.append([name,*[f'{m[k][6]:.2f}%' if k in m else '—' for k in ('single','double','triad','repeat','pedalMix','all')],*m['all'][8:10]])
candidates=table('模型 单音 双音 三音 连击 余音混合 总F1 平均用时 P95',models)
rows=[]
for label,file in [('1.0.2 留存','v102/browser-check'),('1.0.3 缓存前','v103/browser-initial'),('1.0.3 缓存后','v103/browser-second'),('1.0.3 单独复测','v103/browser')]:
    x=json.loads(Path('validation/'+file+'.json').read_text())
    ts=x['traces']
    rows.append([label,len(ts),*[round(np.percentile([v['ms'] for v in ts if (len(v['keys'])>1)==multi],95),1) for multi in [False,True]], round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
browser=table('浏览器运行 确认批 单音P95 多音P95 FPS 丢样 间隙',rows)
long=read('long-new')
points=long['points']
imgs=[('102','after-studio','1.0.2 跟弹'),('103','after-studio','1.0.3 跟弹'),('102','after-library','1.0.2 图书馆'),('103','after-library','1.0.3 图书馆'),('103','elise','致爱丽丝'),('103','minuet','G 大调小步舞曲'),('103','after-calibration','琴键校准'),('103','playing-1180','触屏演奏')]
photos=''
for v,file,label in imgs:
    path=f'./results/v{v}/{file}.jpg'
    photos+=f'<a href="{path}">{label}<img loading="lazy" alt="{label}" src="{path}"></a>'
    if v=='103':shutil.copy(folder/(file+'.jpg'),public)
links=''
for n in ['cases','base','new','bp','mag','kong','browser-initial','browser-second','browser','long-new']:
    shutil.copy(folder/(n+'.json'),public)
    links+=f'<a href="./results/v103/{n}.json">{n}</a>　'
style=Path('public/report-102.html').read_text().split('<style>')[1].split('</style>')[0]
html=f'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>琴序 1.0.3 · 验证手记</title><style>{style}</style></head>
<body><main><a href="./">返回琴序</a>　<a href="./report-102.html">1.0.2 原报告</a>　<a href="https://github.com/rockybean/pages-hub/tree/v1.0.3/Pianora/source/validation">复测记录</a>
<h1>指尖琴境 · 1.0.3 验证手记</h1>
<p>预发布。本版主要提升出现在快速重复音。三音和弦只多识别出一个有效起音，160 组中完全正确 105 组。高音、极弱音、八度和低音滚奏仍需改善。实琴与 iPad Air 11 尚待验证。</p>
<h2>同一批 1,099 例音频</h2>
<p>1.0.2 基线为 6d856eb，重放结果与上版归档逐事件一致。使用 Salamander 与 Iowa 的授权单键录音生成混音、不同间隔和余音条件。部分音色与训练重合，此开发集参与调优。无独立真实房间盲测。单音与三音的逐音 F1 在本集达到 95% 和 90% 的目标。</p>
{metrics}
<p>只计已确认起音。按完整 MIDI 音高一对一匹配，容差 ±90 ms，125 和 95 ms 连击分别收紧到 ±58 和 ±44 ms。F1 = 2TP / (2TP + FP + FN)。全对要求整段无误报也无漏报。各子集可能重叠。静音、风扇、碰撞、合成人声各一条，旧版和新版均无确认误报。95 ms 仅 8 段，共 32 次击键，录音按间隔截短，未覆盖实际踏板下所有重复音。</p>
<h2>候选引擎复测</h2>
<p>同样 74 段音频，F1 按音计算，时间为每段完整计算的毫秒数。候选模型采用独立环境、各自的重采样与解码，未打包进应用。各个处理窗口不同，这些耗时不能换算为实时跟弹延迟。</p>
{candidates}
<p>Spotify TypeScript 与 Magenta 使用浏览器 WASM。Kong 为钢琴专用的第三方 ONNX 转换，补零到十秒，无踏板头。继续使用 Worker 内的流式声学模型，补充短中长窗口起音复核、谐波排除与缓存。模型看不到乐谱。<a href="./source/THIRD_PARTY.md">许可及来源</a></p>
<h2>浏览器反馈和长序列</h2>
{browser}
<p>Linux Chromium 文件麦克风，按每批已确认的音符数分类，统计估计起音到诊断页两次动画帧的毫秒数。调度和批次会变动，单音尾延迟出现上升。表中保留缓存改动前后结果。未测设备声学回环，未计完整和弦最终判分时间。</p>
<p>Node 加速处理 1,800 秒循环 PCM，{long['blocks']:,} 块，耗时 {long['elapsed']/1000:.1f} 秒，时标间隙 {long['gaps']}。主动回收后的 JS 堆从第 300 秒的 {points[1]['heapUsed']/1048576:.2f} MiB 到末尾的 {points[-1]['heapUsed']/1048576:.2f} MiB。同期进程 RSS 从 {points[1]["rss"]/1048576:.1f} 升至 {points[-1]["rss"]/1048576:.1f} MiB，无法排除长期增长。平板长时间运行、温度和真实丢帧仍待测。</p>
<h2>乐谱与键盘</h2>
<p>五首作品的封面解码、标题回退、教学入口、聆听与音频输出已在 Chromium 检查。完整时间轴模拟 MIDI 分别匹配 42、62、545、783、274 组。两首新增谱按左右手与 Mutopia 参考 MIDI 对照起音组。88 个键逐个检查音名、采样启动、变调倍率、触点和松开事件，另测三指、滑奏、延音、缺音不放行和切换输入保持位置。模拟设备不等同实机验收。</p>
<section>{photos}</section>
<h2>原始结果</h2><p>{links}</p><p><a href="./Pianora-1.0.3.zip">下载完整项目源码</a></p></main></body></html>'''
Path('public/report.html').write_text(html)
print(rows)
