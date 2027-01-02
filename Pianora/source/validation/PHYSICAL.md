# 实体钢琴练习专项 · physical-1

沿用 V1.0.3 的谱本、采样、模型、课程和旧存储。基线是 c5b4d61。没有加入新的第三方模型、音乐或依赖。[授权说明](../THIRD_PARTY.md) · [上版教学与模型调研](TEACHING.md) · [本次逐项结果与截图](https://rockybean.github.io/pages-hub/Pianora/report.html?build=physical-1)。

## 识音与跟谱的证据边界

- 直接比较相邻分析窗的振幅，可能会把落在持续泛音上的新起音抵消。保留复数频谱的中心相位，按两个分析窗实际采样间隔推算旧分量，再检查差值。只有谐波分解与分类器指向同一个候选、有原始证据且没有冲突强音时才采用。输入不含乐谱。轻量模式不启用这次额外计算。
- 试验时最高音 C8 在 44.1 kHz 下多报 MIDI 29。短窗不足以区分慢速波动与周期信号，105 ms 中不足 6 个周期的低频不允许用该复核路径改判。原低音检测仍参与。原始 44.1 和 48 kHz 回归均重新通过。
- 开发样本 1,099 例，沿用 [此前的样本定义](teaching/cases.json)和时间容差。前后逐音 F1 93.97% 和 93.99%，整例完全正确 928 和 929。改进来自分解和弦少报一个额外音。三和弦完全正确 109/160，四音及以上 12/40，八度 27/40。只有 4 个纯负例，不能外推真实房间误触发率。没有为这次更新复训分类器。
- 三首连续 PCM 来自仓库中的公版谱与同音源采样。相同输入和节奏下，巴赫前奏曲完整组从 529 增至 544，总计 545 组。末和弦少了 C5。此为同音色开发集，不能作为独立录音验收。起音时间由采样播放开始计，不等同机械击弦。
- 浏览器使用文件作为麦克风来源，经实际采集接口、AudioWorklet、识别线程和前端交互。前两首采用等待模式，第三首采用自适应模式。初测与复测有并发负载差异，不能用单轮结果证明普遍改善。等待模式不能跳过漏掉的音组，整曲连续测试不会停下来纠错，位置覆盖和错组数可能与脱离跟谱的音高识别差异很大。自适应模式重复回到一处时，匹配次数可大于唯一位置数。
- 连续重定位只用附近两小节的完整音高集合，保留最近八组实际输入，包括未能定位的组。快速弹奏时一次重复不自动回退。独立匹配测试从第 12 组起每 23 组删一组，从第 14 组起每 31 组前重复前一组，每 16 组改变速度，每 71 组加入一次长停顿。结果见 [alignment.json](physical/alignment.json)。《致爱丽丝》定位正确 551→707，共 749 组。额外接收 1→3 次，三次均与当时的候选目标音高相同，不能靠统一加长重复音间隔排除，否则也会阻止正确的快速重复音。
- 麦克风和 MIDI 对照使用浏览器单调时钟，按同高、时间差不超过 90 ms 和时间顺序一一对应。非确认音不作命中，缺少可靠结果的参考音计入漏检。P95 从 MIDI 输入到识别消息抵达主线程，包含设备时钟和传输差异。课堂报告中待确认组不计用户错误。对照数据仅存在内存中，离开诊断时销毁。
- 七日时长按本地午夜拆分。课堂错误按曲目、手别、小节累计。未确认和跟谱位置不明不产生复习建议。练习片段不能清除整小节的困难项。旧报告缺失的逐音信息不回填。

## 复现

使用 Linux、Chromium、Node、Python、NumPy、FFmpeg。工作目录为 Pianora/source。候选集准备见 [复现说明](../scripts/candidates/README.md)。在独立检出目录运行会写入测试结果的脚本。上版连续试验在原探测器上使用相同 continuous.js 并附加参数 baseline。

```sh
npm ci
npm test
python scripts/auditTeaching.py
python scripts/editions/verify.py
npm audit --omit=dev
npm run build
WAV=1 node scripts/continuous.js
node scripts/replayPhysical.js /tmp/cand/pcm
node scripts/alignment.js
node scripts/sequence.js
python -m http.server 8950 --bind 127.0.0.1 --directory dist
```

另一个终端运行以下脚本。麦克风测试、硬件触摸与 MIDI 均使用浏览器测试来源。旧脚本的截图默认输出到原测试目录，本轮将截图路径改到 physical 以保留旧结果。

```sh
export URL=http://127.0.0.1:8950/
export RESULTS=validation/physical
for t in keys103 path103 teachingFlow mastery lab lesson gallery103 listener output vertical range imports e2e adaptive precise isolation diagnostic microphone permission reviewBook referencePath micPath feedback
do
  SEQUENCE=1 node scripts/$t.js || exit 1
done
PAIR=1 node scripts/micPath.js
python scripts/reportPhysical.py
```

## 尚未通过的验收

实体三角琴、立式琴、数码钢琴扬声器与真实 MIDI 同步录音，环境噪声、不同距离、弱音、踩踏板与复杂和弦的人工标注盲测，iPad Air 11 实机和 30 分钟压力测试，钢琴教师对指法和章节的复核均待完成。其余 25 首保留原状，未用摘录补足曲目数。

## 生产构建回归

23 项 Node 测试通过。针对开发过程中的生产构建共执行 18 个原有浏览器脚本，另外执行 reviewBook、permission、referencePath 和从 c5b4d61 升级的同源存储测试。各轮的控制变量和结果详见脚本及在线报告。

- 五首按 Verovio 时间轴模拟 MIDI 输入，完整匹配 42、62、545、783、274 组。测试用 MIDI 与当前乐谱同源，主要验证接口与跟谱逻辑。独立 MusicXML 结构检查和两份旧谱对照另行运行，装饰音时值限制见上版报告。
- 检查 8 个 SVG、6 个 MusicXML、90 个 MP3 的解析或解码。生产依赖审计未报告已知漏洞。Verovio 的独立模块仍较大，初次开谱需等候。
- 验证了 Chromium 权限拒绝、五组快速校准、模拟 MIDI 精密校准及 CC64、设备中断、示范隔离、录音和回放、导入、触点和 88 键。用故意错误的 MIDI 参考音与麦克风文件对照，未收到 MIDI 时不出分。
- 在第一小节的右手练习中错弹两次、正确三次。命中 3 音，额外和缺少各 2 音，刷新仍在第四组。手机视口下档案可进入该小节右手半速循环。测试截图来自隔离会话。
- 第一轮跟谱的 42、42、213 是匹配次数。加入重定位和低频保护后复测 41、30、491 次。前两首等待跟弹有退步，末首自适应位置覆盖从 20% 到 90%。不能把不同轮次的差异全部归因于代码修改。
- 独立的反馈计时共 39 批，单音 21 批，P95 为 264 ms，多音 18 批，P95 为 186 ms。单音两次较慢，分别为 264 ms 和 389 ms，对应最后一帧推理约 80.1 ms 与 8.6 ms。不能简单归因于模型耗时。上次存档的单音 P95 为 207.8 ms。该次测试约 34 秒，监测到 0 个丢样点，不能替代长测。
- 停止并发测试后，前两首单独复测分别达到 42/42 和 62/62 组，但分别出现 5 次和 2 次错误判定。有波动时建议先核对设备、降速、分手或改用 MIDI。
