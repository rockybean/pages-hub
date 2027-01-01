"""Build the teaching supplement from the recorded events, not fixed scores."""
import stats103 as s
from pathlib import Path
import numpy as np
import json,shutil
from html import escape
src=Path('validation/teaching')
out=Path('public/results/teaching')
out.mkdir(parents=True,exist_ok=True)
def table(head,rows):
    def row(tag,cols):
        return '<tr>'+''.join(f'<{tag}>{escape(str(cell))}</{tag}>' for cell in cols)+'</tr>'
    return '<div class="scroll"><table>'+row('th',head.split())+''.join(row('td',cols) for cols in rows)+'</table></div>'
old=s.summary('new')
assert s.read('cases')==json.loads((src/'cases.json').read_bytes())
s.folder=str(src)+'/'
new=s.summary('new')
assert len(s.read('new'))==len(s.read('cases'))==1099
fields=dict(single='单音',bass='低音 21–44',mid='中音 45–84',treble='高音 85–108',pp='极弱 pp',double='双音',octave='其中八度',triad='三音',complex='四音及以上',spread='错开起音',arpeggio='分解',rolledBass='低音滚奏',repeat='重复音',repeat500='500 ms',repeat250='250 ms',repeat125='125 ms',repeat95='95 ms',pedalMix='余音混合',negative='干扰与静音',all='全部')
rows=[]
for k,title in fields.items():
    if k not in new:continue
    m=new[k]
    rows.append([title,m[0],*[f'{v:.2f}%' if k!='negative' else '—' for v in [old[k][6],m[6],m[4],m[5]]],old[k][7],m[7],m[2],m[3]])
metrics=table('类别 样例 原版F1 专项F1 精确率 召回率 原版全对 专项全对 误报 漏报',rows)
models=[]
cases=s.read('cases')
for name,key in [('琴序专项','new'),('Basic Pitch TS','bp'),('Magenta O&F','mag'),('Kong ONNX 音符头','kong')]:
    m=s.summary(key,subset=True)
    assert m['all'][0]==74
    assert {int(r['id']) for r in s.read(key) if cases[int(r['id'])]['compare']}=={int(r['id']) for r in s.read('cases') if r['compare']}
    models.append([name,*[f'{m[k][6]:.2f}%' if k in m else '—' for k in ('single','double','triad','repeat','pedalMix','all')],*m['all'][8:10]])
modeltable=table('实现 单音 双音 三音 连击 余音混合 总F1 平均耗时 P95耗时',models)
timing=[]
for title,path in [('原版归档','v103/browser'),('本次首测','teaching/browser-initial'),('本次复测','teaching/browser-second'),('顺序对照 · 原版','teaching/browser-baseline'),('顺序对照 · 专项','teaching/browser')]:
    x=json.loads(Path('validation/'+path+'.json').read_bytes())
    t=x['traces']
    timing.append([title,len(t),*[round(np.percentile([v['ms'] for v in t if (len(v['keys'])>1)==multi],95),1) for multi in [False,True]],round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
browser=table('Chromium 确认批 单音P95 多音P95 FPS 丢样 间隙',timing)
shots={'after-library':'五首曲目','after-teaching':'本课目标','actions':'动作慢放','after-studio':'谱面与键盘','elise':'致爱丽丝','minuet':'G 大调小步舞曲','lab':'音符识别测试','mastery':'两次独奏复核'}
photos=''
for file,label in shots.items():
    shutil.copy(src/(file+'.jpg'),out)
    path=f'./results/teaching/{file}.jpg'
    photos+=f'<a href="{path}">{label}<img loading="lazy" alt="{label}" src="{path}"></a>'
links=''
for n in ['cases','new','bp','mag','kong','browser-initial','browser-second','browser-baseline','browser']:
    shutil.copy(src/(n+'.json'),out)
    links+=f'<a href="./results/teaching/{n}.json">{n}</a>　'
base=Path('public/report-103-initial.html').read_text().split('<body>')[0]
repo='https://github.com/rockybean/pages-hub/blob/v1.0.3-teaching.1/Pianora/source/'
page=base+f'''<body><main><a href="./">返回琴序</a>　<a href="./report-103-initial.html">首版 1.0.3 报告</a>　<a href="{repo}validation/TEACHING.md">研究与核谱说明</a>
<h1>指尖琴境 · 核心教学重建</h1>
<p>V1.0.3 · teaching-1 预发布。五首 48 课，17 项自动测试通过。屏幕钢琴和识别流程在 Linux Chromium 验证。实体钢琴、真实 MIDI 硬件、iPad Air 11 和钢琴教师终审仍待完成。</p>
<h2>五份曲谱 · 2,156 个起音</h2>
<p>独立解析 MusicXML 并核对 Verovio 音高、左右手、时间与末小节。五处装饰音与主音采用排版器的时间分配，详见核谱说明。按整曲时间轴注入模拟 MIDI，核对音组匹配与曲尾。下表是自动化验证数据。</p>
{table('曲目 课数 小节 起音数 完整匹配组', [['小星星',8,12,64,'42 / 42'],['欢乐颂',9,16,94,'62 / 62'],['BWV 846',9,35,549,'545 / 545'],['致爱丽丝',12,127,1041,'783 / 783'],['G 大调小步舞曲',10,64,408,'274 / 274']])}
<p>浏览器检查了五张封面解码、刷新和回退，五首课内与播放器入口、输出总线、88 键音名与变调、10 个触点、滑奏、延音、切换输入、六键定位、短段重练、两次独奏、旧档案升级。录音回放、授权拒绝和校准使用文件输入。截图均为自动测试会话。一轮并发测试未捕获短促的界面触击声，原测试重跑通过，仍需关注高负载时的首触体验。</p>
<section>{photos}</section>
<h2>实体输入算法 · 同一批 1,099 例</h2>
<p>基线为 f45e948。使用同一份 Salamander、Iowa 单音及混合音频，包含不同力度与余音干扰。音色和训练集有重合，本集参与调试，属于开发集。没有加入用户录音，也不能据此推算真实琴房准确率。</p>
{metrics}
<p>仅统计已确认起音，按完整音高和时间一一匹配。通常容差为 ±90 ms，125 和 95 ms 连击分别为 ±58 和 ±44 ms。F1 按音符计算。三音整组全对由 {old['triad'][7]}/160 增至 {new['triad'][7]}/160。和弦漏音和极弱音仍需改进。</p>
<h2>同一子集的模型复测</h2>
{modeltable}
<p>共 74 段。耗时单位为每段毫秒，计时含并发负载，无法直接等同实时延迟。Basic Pitch TS 与 Magenta.js 在独立 Chromium WASM 环境运行，Kong 使用第三方 ONNX 转换与音符头，补零到 10 秒。结果仅代表本次配置。网页实时链路使用本地分类器与起音窗复核，未加载这三个离线对照模型。</p>
<h2>浏览器诊断页反馈</h2>
{browser}
<p>使用文件模拟麦克风，从估计起音计至诊断反馈后的动画帧，单位为毫秒。按确认音符数区分单音与多音，漏检没有进入延迟统计。前两轮多音延迟相对归档上升。最后两行是在同一主机先后重跑原版和专项版。各轮全部保留，过程中没有丢弃较慢的确认批。系统负载与环境有差异，不能据此认定 iPad 性能达标。</p>
<h2>可复查数据</h2><p><a href="./results/v103/new.json">原版事件</a>　{links}</p>
<p><a href="{repo}scripts/reportTeaching.py">统计程序</a>　<a href="./Pianora-1.0.3-teaching.1.zip">专项源码包</a>　<a href="{repo}THIRD_PARTY.md">许可说明</a></p></main></body></html>'''
Path('public/report.html').write_text(page)
print(*rows,*models,*timing,sep='\n')
