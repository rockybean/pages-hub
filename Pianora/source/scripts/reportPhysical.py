"""Build the physical piano report from the recorded events, not fixed scores."""
import stats103 as s
from pathlib import Path
import numpy as np
import json,shutil
from html import escape
src=Path('validation/physical')
s.folder='validation/teaching/'
out=Path('public/results/physical')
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
fields=dict(single='单音',bass='低音 21–44',mid='中音 45–84',treble='高音 85–108',pp='极弱 pp',double='双音',octave='其中八度',triad='三音',complex='四音及以上',spread='错开起音',arpeggio='分解',rolledBass='低音滚奏',tails='持续共鸣',repeat='重复音',repeat500='500 ms',repeat250='250 ms',repeat125='125 ms',repeat95='95 ms',pedalMix='余音混合',negative='干扰与静音',all='全部')
rows=[]
for k,title in fields.items():
    if k not in new:continue
    m=new[k]
    rows.append([title,m[0],*[f'{v:.2f}%' if k!='negative' else '—' for v in [old[k][6],m[6],m[4],m[5]]],old[k][7],m[7],m[2],m[3]])
metrics=table('类别 样例 上版F1 专项F1 精确率 召回率 上版全对 专项全对 误报 漏报',rows)
titles=dict(star='小星星',ode='欢乐颂',bach='C 大调前奏曲',elise='致爱丽丝',minuet='G 大调小步舞曲')
def read(name):
    return json.loads((src/(name+'.json')).read_bytes())
a,b=read('baseline'),read('current')
assert len(a)==len(b)==3
stream=[]
for before,after in zip(a,b):
    x=before['summary']
    y=after['summary']
    assert (x['id'],x['bpm'],x['expected'])==(y['id'],y['bpm'],y['expected'])
    stream.append([titles[y['id']], y['bpm'],y['expected'],x['f1'],y['f1'],x['exact'],y['exact'],y['groups'],y['fp'],y['miss'],y['onsetMAE']])
continuous=table('曲目 BPM 音符 上版F1% 专项F1% 上版全对组 专项全对组 总组 误报 漏检 起音MAE毫秒',stream)
session=[]
for label,key in [('初测','browser-initial'),('复测','browser-path'),('单独复测','browser-pair')]:
    group=read(key)
    assert [x['id'] for x in group]==(['star','ode'] if key=='browser-pair' else ['star','ode','bach'])
    for x in group:
        session.append([titles[x['id']],label,'自适应' if x['id']=='bach' else '等待',x['matched'],x['total'],x['wrong'],x['pending'],x['coverage']+'%',x['restoredBar'],x['restoredIndex']+1])
integration=table('曲目 轮次 模式 匹配次数 目标组 错误 待确认 位置覆盖 恢复小节 恢复组号',session)
pos=[]
for r in read('alignment'):
    x,y=r['prior'],r['next']
    pos.append([titles[r['id']],r['performed'],x['hit'],y['hit'],x['displaced'],y['displaced'],r['inserted'],x['extra'],y['extra']])
place=table('曲目 保留组 上版定位 专项定位 上版错位 专项错位 插入组 上版接收 专项接收',pos)
timing=[]
for title,path in [('上版存档','teaching/browser'),('本次复测','physical/browser')]:
    x=json.loads(Path('validation/'+path+'.json').read_bytes())
    t=x['traces']
    timing.append([title,len(t),*[round(np.percentile([v['ms'] for v in t if (len(v['keys'])>1)==multi],95),1) for multi in [False,True]],round(x['fps'],1),x['latest']['samplesLost'],x['latest']['gaps']])
browser=table('Linux浏览器 确认批 单音P95毫秒 多音P95毫秒 FPS 丢样 间隙',timing)
shots={'reference':'隔离测试中故意给出错误参考音','notebook':'演奏档案 · 测试数据','after-studio':'实体钢琴练习','after-library':'现有曲库'}
photos=''
for file,label in shots.items():
    shutil.copy(src/(file+'.jpg'),out)
    path=f'./results/physical/{file}.jpg'
    photos+=f'<a href="{path}">{label}<img loading="lazy" alt="{label}" src="{path}"></a>'
links=''
for n in ['cases','new','baseline','current','browser-initial','browser-path','browser-pair','alignment','browser']:
    shutil.copy(src/(n+'.json'),out)
    links+=f'<a href="./results/physical/{n}.json">{n}</a>　'
base=Path('public/report-teaching.html').read_text().split('<body>')[0]
repo='https://github.com/rockybean/pages-hub/blob/v1.0.3-physical.1/Pianora/source/'
page=base+f'''<body><main><a href="./">返回琴序</a>　<a href="./report-teaching.html">上版测试与选型</a>　<a href="{repo}validation/PHYSICAL.md">方法与复现</a>
<h1>实体钢琴练习 · 验证记录</h1>
<p>V1.0.3 · physical-1 预发布。保留五首曲目与 48 课。另 25 首仍在规划中。没有进行实体琴、真实 MIDI 硬件、iPad 或教师终审。以下数据不能用来推断家庭环境中的准确率。</p>
<h2>浏览器内的完整练习</h2>
<p>先试听，再用 Chromium 的文件麦克风输入整首测试音频，经过 AudioWorklet、Worker、实际跟谱和演奏报告。开头静音检查光标，结束刷新检查进度。初测发生在加入多音组重定位之前。前两轮有其他测试并发运行，另外单独复测两首等待跟弹曲目。浏览器输入存在波动，不作严格的单变量比较。</p>
{integration}
<p>匹配次数包括重复匹配。位置覆盖按不同目标组计。等待模式下漏掉一个目标，后面即使识音正确也可能停在原位。自适应模式可能折返或跳过漏音。结束后光标回到起点，途中暂停保留下一组。各轮均没有用预期音补齐结果。另一次《小星星》排查中仅匹配 14 组，刷新时退到第 1 小节，已修复恢复位置的问题。另一轮匹配全部 42 组但出现一次多余高音。</p>
<h2>同一组样本 · 逐音复测</h2>
<p>与 teaching-1 对照。同一份 1,099 例测试数据，来自钢琴采样、叠加音和干扰样本。由已确认起音计算精确率、召回率和 F1。按完整音高在 ±90 ms 内一一匹配，125 ms 及 95 ms 重复音分别使用 ±58 ms、±44 ms。全对要求零漏检且零误报。子集有交叠。</p>
{metrics}
<p>单音及常见和弦按音符统计的 F1 达到样本集目标，未看到同集基础和弦改善。三音全对 109/160，四音及以上全对 12/40。极弱音、高音、八度和低音滚奏仍需改进。</p>
<h2>连续音频 · 离线检测器</h2>
<p>按现有核验谱面渲染 44.1 kHz 单声道 PCM，逐 512 样本送入检测器，不提供预期音。该测试与应用使用同系列钢琴采样，用于开发回归。此处不包含麦克风传输与页面交互。</p>
{continuous}
<p>巴赫末尾五音和弦漏检 C5。起音 MAE 为配对成功音的平均绝对偏差。离线事件和浏览器端结果分开保留。</p>
<h2>有意漏音、重复、变速与停顿</h2>
<p>直接测试匹配逻辑。在五首曲目中按同一规则删去音组、插入上一组、切换局部速度并加入长停顿。只有音高集合与原位置都相同才记为正确定位。额外接收单独列出。</p>
{place}
<p>《致爱丽丝》重定位改善，同时接收了更多额外起音。这三次输入恰好与当时目标音同高，其中两次位于连续同音处。自由速度模式无法仅凭音高区分有意重弹和多弹。</p>
<h2>诊断页反馈时间</h2>
{browser}
<p>本次单音 P95 为 264 ms，高于上版的 207.8 ms，也超过 250 ms 目标。单音共 21 批，其中两次为 264 ms 和 389 ms。计时从音频起音估计到 Worker 消息后第二个动画帧，按确认批次统计，不含真实设备采集延迟与跟弹等待时间。FPS 是该段运行的平均值。没有完成 iPad 30 分钟压力测试。</p>
<h2>界面记录</h2><section>{photos}</section>
<h2>原始数据</h2><p>{links}</p><a href="{repo}validation/teaching/new.json">上版同集输出</a>
</main></body></html>'''
Path('public/report.html').write_text(page)
