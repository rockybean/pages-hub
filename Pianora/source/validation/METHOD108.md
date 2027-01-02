# 自由琴房 · 复测记录

对照基线是 v1.0.7 的 2a9bd54。使用独立的 Chromium 配置，没有使用用户浏览器或私人文件。[汇总表与测量范围](V108.md) · [谱源和许可](../THIRD_PARTY.md) · [测试目录](v108/)

## 谱面与课程

- 在隔离的临时目录准备 [清单](../scripts/editions108/sources.txt) 中的 LilyPond 文件，保留文件名。来源为 MutopiaProject 的 0aa3694357e5ff0b18b5de7ba5e8d1506d1f6731。运行脚本目录 editions108 下的 prepare.py。回到源码目录运行 `python scripts/editions108/convert.py 临时目录` 和 `node scripts/editions108/verify.js`。脚本依赖 LilyPond、Python 和 mido。
- [逐曲音符对照](v108/scores.txt) 各列为曲目标识、参考与输出起音数、展开小节数、总四分音符拍数、最大时间差和非零差值数。比较单位为四分音符的 1/24。装饰音分配时间不同，允许最多 6 格。参考来自同一转录的 LilyPond MIDI 和人工指定的反复顺序，检验转换完整性，不能证明与历史版所有音乐记号完全一致。
- 运行 npm ci、npm test 和 npm run build。测试包含每节新课起止范围及指定声部的起音是否存在。vertical108.js 从每首 MusicXML 在 Verovio 产生的音符向模拟 MIDI 端口发送整曲事件，核对跟弹报告。只测事件传递与判定，不能代替演奏者视奏。concert108.js 检查播放器实际启动采样、亮键、谱面和暂停，逐首点开新增作品衔接课程的动作与分段页面。
- 旧版与新版部署目录分别用 8980 和 8981 本地静态端口提供。导出 URL=http://127.0.0.1:8981/、RESULTS=validation/v108，以 Node 运行 scripts 下的 smoke108、room108、imports、keys108、upgrade108、isolation、microphone108（SEQUENCE=1）。后两项使用旧版测试流程生成的 /tmp/sequence.wav。gallery108 与 visual108 依次传入 before 或 after 和对应网址。测试使用 /usr/bin/chromium。
- [琴房前](v108/before-room.jpg) · [琴房后](v108/after-room.jpg) · [旧键按压](v108/before-pressed.jpg) · [新键按压](v108/after-pressed.jpg) · [机械节拍器](v108/pulse.jpg) · [音高检测](v108/pitch.jpg) · [录音](v108/mic-take.jpg) · [PDF](v108/pdf.jpg)
- 截图记录静态状态。按下改为改变前端厚度、反光与阴影，松开单键独立回弹。按练习谱翻页时纸边缓和进入，实时演奏关闭该效果。教学慢放标示各手起落，录音图由采样数据绘制，机械摆杆读取音频时钟。尚未在 iPad 实机测量触感和帧率。

## 识音与音频

1. 按 [原始数据流程](METHOD106.md) 构造输入。replay108.js 分别以扩展集目录和 current extended、沿用集目录和 new 为参数。基线用 BASE 指向旧版 dsp.js 并另存为 baseline 与 baselineCommon。对比已存的 V107 逐事件输出。运行 verdict108.js 复核同一严格匹配器。
2. 训练表由 train108.js 读取既有 PCM 目录的两档单键录音并构造 36000 组。标准输出重定向到临时 CSV，fit108.py 用前 31500 组训练，最后 4500 组输出候选诊断。模型文件为 engine/partials.json。训练、调参与回归有相同音源。谐波竞争分数仅用于有多音证据的起音，不能用于推断演奏水平。
3. 74 例外部模型对照沿用 [既有流程](METHOD106.md)。[GitHub 元数据](v108/models.jsonl) 依次为项目、最后推送时间、是否归档和 GitHub 识别的许可证。Spotify 的 Python 和 TS 为同一技术路线，实跑浏览器 TS。ByteDance 已归档，使用 Kong 第三方 ONNX 音符版。没有向产品分发这些权重。分析时间按单例完整音频处理，与串流延迟不同。Magenta 的双音和三音在这个小子集上表现突出，未证明能满足实时跟弹。
4. 以 RESULTS 指向结果目录，运行 feedback.js。浏览器文件麦克风输入通过 AudioWorklet 和 Worker。两轮确认批数不同，延迟只计返回事件，不能用来证明漏报消失。实际设备延迟也会受输入驱动影响。
5. 在 Vite 开发服务器上运行 loudness108.js after 及 effects108.js，分别传入服务器地址。保存全曲 FFmpeg 真峰值和 LUFS、[实际声道峰值](v108/effects.txt)、[音量与播放器](v108/bus.txt)。所有测试原始音频只在本机临时目录使用，未包含测试录音。
6. 运行 report108.py 生成网页，正式构建后运行 check108.py 核对提交、SVG、谱面、90 个音频文件和部署副本。自动识音回归在未来版本继续沿用这两组样本，另需要增加独立房间录音。

## 已知限制

- 录音和谱夹存于本域 IndexedDB。浏览器本地存储估算含同域其他应用，隐私模式和清站会导致数据消失。没有云端副本。手机录音格式由 MediaRecorder 决定。屏幕演奏导出标准 MIDI，音色滤波参数不写入 MIDI。
- 变速 MusicXML 的练习按起始速度。反复、装饰音、跳转及跨谱表编排可能存在差异，导入页给出核对提示。MIDI 依轨道或中央 C 估算分手，PDF 仅供阅读。节拍器在麦克风识音时只显示视觉节拍。节拍器由 AudioContext 预排，浏览器挂起时不追补已错过的声音。
- 真实 iPad、外接 MIDI、扬声器与麦克风串音、实体琴同时多音、钢琴教师终审与长时稳定性待验证。低置信度和弦建议分音复核或改用 MIDI。
