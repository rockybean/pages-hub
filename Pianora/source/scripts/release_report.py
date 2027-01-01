"""Render public validation with all displayed metrics computed from raw predictions."""
import metrics
metrics.folder='validation/v101/'
from metrics import summary,read
from pathlib import Path
import json,shutil,numpy as np
dest=Path('public/results/v101')
dest.mkdir(parents=True,exist_ok=True)
for file in Path('validation/v101').glob('*.*'):shutil.copy(file,dest)
names={'old':'0.2.0 基线','new':'Engine 2.0','light':'2.0 轻量','bp':'Basic Pitch TS','mag':'Magenta.js','kong':'Kong ONNX'}
models={k:summary(k,subset=True) for k in names}
data={k:summary(k) for k in ['old','new','light']}
def table(cols,rows):
 return '<div class="scroll"><table><thead><tr>'+''.join('<th>'+k+'</th>' for k in cols.split())+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+str(v)+'</td>' for v in row)+'</tr>' for row in rows)+'</tbody></table></div>'
def scores(k):
 x,y,z=[m[k] for m in data.values()]
 return [x[0],*x[4:7],*y[4:7],z[6],f'{x[7]} → {y[7]}',str(x[10])+' → '+str(y[10])]
def comparison(k):
 v=models[k];r=read(k)
 if k in ['old','new','light']:
  memory=round(max(p['rss'] for p in read('long-'+('new' if k=='light' else k))['points'])/1048576,1) if k!='light' else None
  label=f'{memory} RSS¹' if memory else '未单测'
 elif k=='kong':label=str(round(max(o['rssKiB'] for o in r)/1024,1))+' RSS'
 else:label=str(round(max(o['heap'] for o in r)/1048576,1))+' JS 堆'
 return [names[k]]+[v[z][6] for z in ['single','double','triad','repeat','tails','all']]+[v['all'][8],v['all'][9],label]
def stress(k):
 a=read('long-'+k)
 return [names[k],a['blocks'],round(a['elapsed']/1000,1)]+[round(a['points'][i]['heapUsed']/1048576,2) for i in (0,1,-1)]+[round(max(v['rss'] for v in a['points'])/1048576,1)]
def browser():
 values=[]
 for key,title in [('browser-before-port','经主线程转发'),('browser-check','直连复测一'),('browser','直连复测二')]:
  a=read(key)
  for single in (True,False):
   xs=[r['ms'] for r in a['traces'] if (len(r['keys'])==1)==single]
   if xs:values.append([title,'单音输出' if single else '多音输出',len(xs),round(np.mean(xs),1),round(np.percentile(xs,95),1),max(xs),round(a['fps'],1),a['latest']['gaps'],a['latest']['late'] if 'late' in a['latest'] else '—'])
 return table('路径 结果 帧数 均值 P95 最慢 FPS 断点 过期块',values)+f"""<p>Linux Chromium {a['version']}，1180 × 820，AudioWorklet 文件输入。三轮均使用同一批 {len(a['cases'])} 条单音及和弦混合用例。按每帧实际确认的音数分组，统计估计起音至消息送达后第二次 requestAnimationFrame 的音频时钟差，单位 ms。含错触发，漏音没有耗时。FPS 为整次运行值。第一轮使用同一新版检测器，经主线程转发。最后两轮启用消息端口直连、模板预热及音频时钟同步。这些变化和系统负载都会影响结果。</p>
 <p>开发中一次中断发生于序列后部，复查发现原有跨时钟过期检测在音频时钟变慢时可能连续丢弃后续块。另一次中间构建的最后消息止于约 11.58 秒。中间构建记录 browser-interrupted 与 browser-drift 保留在下方，不用于最终延迟汇总。现改为只比较同源音频时标，并校验最后收到的帧距测试结束不超过 400 ms。测量不含真实声学传播、硬件缓冲、跟弹聚合等待或物理屏幕响应，无法验收 iPad 的 250 / 400 ms 目标。</p>"""
rows={'single':'单音','nonbank':'非模板力度层','bass':'A0–G♯2','mid':'A2–C6','treble':'C♯6–C8','pp':'Iowa pp','mf':'Iowa mf','ff':'Iowa ff','4':'Salamander v4','8':'Salamander v8','14':'Salamander v14','replay48':'48 kHz 弱化重放','double':'双音','octave':'八度子集','triad':'三音','complex':'四至五音','spread':'三音错开 21 ms','rolledBass':'四音错开 30 ms','arpeggio':'分解和弦','repeat500':'重复 500 ms','repeat250':'重复 250 ms','repeat125':'重复 125 ms','repeat95':'重复 95 ms','tails':'保留余音','pedalMix':'连续两组和弦叠响','quietNoise':'衰减输入加底噪','all':'全部测试'}
def exact(k):
 r=data['new'][k];return f'{r[7]} / {r[0]}（{100*r[7]/r[0]:.1f}%）'
def err(k):
 r=data['new'][k];return [rows[k],r[1],r[2],r[3],exact(k)]
source='https://github.com/rockybean/pages-hub/tree/main/Pianora/source'
report=f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>琴序 · 1.0.1 精准识音验证报告</title>
<style>*{{box-sizing:border-box}}body{{margin:0;color:#302b24;background:#f4efe4;font:16px/1.8 system-ui,sans-serif}}main{{padding:30px clamp(16px,5vw,68px) 66px;max-width:1180px;background:#fffdf5;margin:auto;box-shadow:0 4px 44px #6445180a}}header{{display:flex;justify-content:space-between;gap:10px;color:#807568}}h1,h2,h3{{font-family:Georgia,'Noto Serif CJK SC',serif;font-weight:600;line-height:1.4}}h1{{font-size:clamp(26px,4vw,40px);margin-top:46px}}h2{{margin-top:38px}}a,strong{{color:#395b4e}}.scroll{{overflow:auto}}table{{border-collapse:collapse;width:100%;font-size:14px;white-space:nowrap;font-variant-numeric:tabular-nums}}th,td{{text-align:right;padding:9px 11px;border-bottom:1px solid #e4dbc8}}th{{background:#ede6d8;font-weight:500}}th:first-child,td:first-child{{text-align:left;position:sticky;left:0;background:#f5efe2}}.lead{{padding-left:16px;border-left:3px solid #b29a70}}small{{color:#807568}}p{{overflow-wrap:anywhere}}@media(max-width:550px){{body{{font-size:14px}}th,td{{padding:7px}}}}</style>
<main><header><a href="./">返回琴序 Pianora</a><span>V1.0.1　·　精准识音</span></header>
<h1>实体钢琴识音验证报告</h1>
<p class="lead">本次为开发集复测。单音、双音与三音的逐音指标在这批样本上达到目标。三音整组完全正确为 {exact('triad')}，复杂和弦为 {exact('complex')}。iPad Air 11、真实房间拾音和踏板实测仍待完成。<strong>本版标为预发布。</strong></p>
<h2>同一批音频，新旧引擎逐项比对</h2>
<p>旧版为已部署的 0.2.0，源码提交 0b6bd78。未找到独立的 1.0.0 版本。P 是精确率，R 是召回率，F1 是两者的调和平均，数值单位为 %。整组要求无漏音、无多音且时间匹配。最后一列是命中音从参考起音到检测输出的音频时间，单位 ms。表格可横向滚动。</p>
{table('情景 组数 旧P 旧R 旧F1 新P 新R 新F1 轻量F1 整组正确数 输出P95',[[v,*scores(k)]for k,v in rows.items()])}
<p>每个样本的目标仅用于事后核对。音高须为相同 MIDI 编号，起音偏差至多 90 ms，125 / 95 ms 重复音分别收窄至 58 / 44 ms。一对一就近匹配。旧版以 0.60 计数，新版只统计已确认事件。无法确认不算命中，未命中的目标均计入漏音。界面还会因待确认事件暂停，整组统计不等于实际跟弹通过率。</p>
{table('组别 命中 多报 漏报 整组全对',[err(k)for k in ['single','double','triad','complex','octave','tails','pedalMix','repeat95']])}
<p>95 ms 连击仍有明显漏检。分解和弦小样本比旧版多报 1 音，48 kHz 弱化重放也多报 1 音。延音只用保留原始衰减尾音和相隔 300 ms 的两组三和弦叠加来近似，无法复现制音器、弦间共振及真实踏板动作。高音弱奏及同时进入的密集声部仍建议用 MIDI。标准模式对错开和弦延后复核，轻量模式降低刷新频率并关闭该复核。单音输出 P95 从 {data['old']['single'][10]} ms 变为 {data['new']['single'][10]} ms，准确率提高有延迟代价。</p>
<h3>反向测试</h3>
{table('输入 旧版误触发数 新版误触发数',[[v,data['old'][k][2],data['new'][k][2]]for k,v in [('silence','静音'),('fan','50 Hz 嗡声与噪声'),('impact','衰减噪声冲击'),('speech','合成语音')]])}
<p>每种干扰各一例，无法外推实际误触发率。等待跟弹单元检查包含静音、旧音、错八度、部分和弦、低置信度。合成语音不代表现场人声。真实拍手、空调、麦克风距离、软件外放回声和长时间安静房间测试待完成。</p>
<h2>开源方案选型</h2>
<p>同源 74 条子集，含 26 条单音、8 条双音、8 条三音、8 条连击、16 条余音，以及错开、复杂和弦和干扰。各模型输入均由相同 PCM 转换，未按结果删样本。下表为逐音 F1 及整段平均计算时间和 P95，单位 ms。通用音频模型运行于 Chromium TF.js WASM；Kong 在 Python ONNX Runtime CPU 上运行；自有引擎通过 Node 分块喂入。运行时和系统负载不同，整段耗时不等于流式反馈延迟。</p>
{table('方案 单音 双音 三音 重复 余音 总F1 平均 P95 内存MiB',[comparison(k)for k in names])}
<p>内存栏口径不同。¹ 为连续测试时 Node 进程 RSS 采样峰值，含 PCM 和运行时。Kong 记录进程最大 RSS。浏览器为每段结束时采样的 JS 堆最大值，未计全部 WASM 和渲染进程占用，不能直接排名。</p>
<p><strong>选择本地 Engine 2.0。</strong> 这批子集的总 F1 与逐块输出支持实时跟弹。Magenta 在双音、三音或余音等单项具备优势，但当前测试走的是整段转录接口。候选外部模型都没有证明可在 iPad 上满足实时目标。没有把论文数字作为本次实测。以下日期为 GitHub API 返回的 pushed_at，包含非代码推送，未归档不等于持续维护。</p>
<ul><li><a href="https://github.com/spotify/basic-pitch">Spotify Basic Pitch</a>（2025-11-13）与 <a href="https://github.com/spotify/basic-pitch-ts/blob/main/src/inference.ts">TS</a>（2023-05-23）均未归档，Apache-2.0。通用多音模型使用起音、帧和轮廓输出。TS 包 1.0.1 权重约 0.71 MiB，随包提供，未核实独立再发布条款。输入 22,050 Hz，43,844 点窗、30 帧重叠并裁边。逐窗回调仍需上下文。采用官方默认音符解码，未验证因果流式输出。</li>
<li><a href="https://github.com/bytedance/piano_transcription">ByteDance</a>（2023-08-18）已归档，未找到代码许可。<a href="https://github.com/qiuqiangkong/piano_transcription_inference">推理工具</a>（2026-11-12）未归档，MIT。钢琴专用 CRNN 回归起音、结束与力度，原实现按 16 kHz、10 秒、50% 重叠处理，并含踏板预测。原权重地址返回 403。本次用 <a href="https://huggingface.co/baroned/musicnote-ondevice-models">baroned 转换版</a>，标注 CC BY 4.0，音符头约 95 MiB，未含踏板头。Kong 等原模型，转换版自编峰值解码，不能等同官方全模型或其踏板表现。移植需要因果化、量化及重新验证，未在浏览器运行。</li>
<li><a href="https://github.com/magenta/magenta">Magenta</a>（2026-01-06）已归档，<a href="https://github.com/magenta/magenta-js">Magenta.js</a>（2026-06-22）未归档，代码 Apache-2.0。钢琴专用 Onsets and Frames 用新起音区分重复音和持续帧。使用 <a href="https://github.com/magenta/magenta-js/blob/master/music/checkpoints/README.md">onsets_frames_uni</a>，16 kHz，约 60 MiB，权重单独许可未明确。单向模型仍以 AudioBuffer 批量调用。依赖原本针对旧版 TF.js，本次隔离环境统一到 4.22.0。npm audit 报告 6 项高危、3 项严重，未集成到产品。应用生产依赖审计为 0 项已知问题。</li>
<li><a href="https://github.com/pymatchmaker/matchmaker">Matchmaker</a>（2026-12-16）未归档，Apache-2.0。参考其在线时间规整和 HMM 的局部速度与跳位设计。实际使用本地短历史对齐，无转录权重。</li></ul>
<h2>浏览器与 iPad 验收边界</h2>
{browser()}
{table('连续回放 数据块 实耗秒 初始堆MiB 5分堆MiB 结束堆MiB 峰值RSS',[stress('old'),stress('new')])}
<p>连续 PCM 测试将 74 段循环至约 30 分钟音频长度，按 512 点加速送入同一检测器，每五分钟主动 GC 后采样。并非在浏览器中持续练习 30 分钟，不能据此验收 iPad 内存、发热和电池。实机测试需记录设备型号、系统、输入类型、延迟补偿值，用同步 MIDI 与麦克风采集、三角及立式手工复标，复测横竖屏、后台恢复与蓝牙断开。</p>
<p>Chromium 自动测试包括 1180 × 820 和 390 × 844 诊断页面、快速麦克风校准、权限拒绝、录音和回放、模拟 MIDI 精密校准及 CC64。按原谱生成 MIDI 测试输入的《小星星》《欢乐颂》与 BWV 846 分别匹配 42、62、545 组。这验证谱面与时间轴自洽，无法表示声学准确率。核实到三份内置 MusicXML 和 21 节课程，其余 27 首无源谱可测。</p>
<h2>数据、方法与复核</h2>
<p><a href="https://theremin.music.uiowa.edu/MISpiano.html">Iowa MIS</a> 的 Steinway B 单音由 Lawrence Fritts 录制。<a href="https://archive.org/details/SalamanderGrandPianoV3">Salamander Grand Piano</a> 由 Alexander Holm 录制，CC BY 3.0。每个力度层 30 个实际采样键，其余 58 个按最近录音移调。按高通后能量建立参考起音，原信号送测，未使用真机 MIDI 对时。共 524 个 44.1 kHz 单音，另有 88 个 48 kHz 衰减重放。每键合计至少 5 个输入，含相关重放，不能视为五次独立真人击键。</p>
<p>谱模板与 95 棵提升树只用 v8 和 mf 音源。训练混合 5,500 组，阈值开发另用 1,000 组。低中音门限 0.55，高音 0.65；多窗复核会调整候选分数，分数不等于概率。非模板层指 v4、v14、pp 和 ff。测试过程中看过误差并反复调整规则，全部属于开发集，尚无独立盲测。保留了极端音区疑似标注偏差样本。新增和弦由单键混合，不能替代真实合奏。</p>
<p><a href="{source}/validation/AUDIT.md">旧版 14 项检查</a>　<a href="{source}/scripts/candidates">复现实验</a>　<a href="{source}/THIRD_PARTY.md">许可与来源</a>　<a href="./report-020.html">历史报告</a></p>
<p>{'　'.join('<a href="./results/v101/'+p.name+'">'+p.name+'</a>'for p in sorted(dest.glob('*')))}</p>
</main></html>"""
Path('public/report-101.html').write_text(report)
