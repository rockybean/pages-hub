# 识别重生 · 故障审计与复测

[全部统计](V112.md) · [逐次记录](v112) · [测试与训练源码](../scripts/recognition112) · [依赖许可](../THIRD_PARTY.md)

## 从 F♯4 和 F♯5 向前追踪

- **输入与缓存**　V1.1.1 的 capture.js 已连续采集，独立通道传给 Worker。每块 512 点。检查时没有发现以动画帧采样或环形缓冲正常运行时提前覆盖分析窗口。实际发现 worker.js 会丢弃比最近同步时钟落后超过 250 ms 的输入。audio.js 兼容转发也会丢弃迟到块，界面会忽略超过 320 ms 的分析结果。短暂积压有可能变成永久缺口。现在按顺序处理并计数，收到重复块去重，真实断层清除受影响的上下文。测试人工注入 650 ms 积压以及 512 点缺口。这不能检测硬件在送入浏览器之前的失真。
- **波形与频谱**　继续读取实际采样率、设备实际采用的音频处理选项、校准音高和环境噪声，沿用弱直流过滤与多窗口频谱。没有依据表明弱音被高通滤波器直接删除。旧版在高音晚 34 ms 时已得到高音候选，却没有传出这个音。上次低音活跃时，旧路径的八度恢复条件会阻止部分候选；弱高音为 30% 的样例在更早阶段就丢失候选。见 probe111.json 的 audit。只有下键时也有上键频率，不能将此频率直接当作上键。
- **瞬态与复奏**　旧版 onset.js 的 72/94 ms 间隔带例外，tracker.js 有 102 ms 内的重复抑制与高音余响抑制。旧版并非完全串行，但共用瞬态漏检后后级无从找回。保留该频谱路径识别极端音区，增加不依赖全局起音通过的逐键路径。没有改动 MIDI 映射或扩大音准容差。
- **新路径**　dsp.js 与 engine/keyStream.js 同步使用 54、105 ms 频谱分析与约 70 ms 汉宁窗，按 512 点推进。在 13 帧上下文内取 7 个时点、23 条键位及泛音相关频带和 9 个音区特征，用共享的 170→96→48→20→1 网络估计每键新起音。以相邻两侧帧找局部峰。短窗辅助范围为 MIDI 35–96，原频谱路径覆盖 21–108。最外侧音区不能据此宣称也受益于该网络。
- **泛音分离**　engine/octaveAttack.js 用条件分类器与低键独有分音拟合，检验四次观测中仍不能由低键解释的上方能量。模型训练只包含根音及其八度。首轮旧扩展集复盘发现新增的 47 个冲突音都高于一个实弹音 12 个半音。修订后，如频谱路径还确认了其他同时起音的键，禁止这个双音专用估计单独增补上键。普通复音路径仍可确认完整和弦。代价是多音遮蔽时仍可能漏掉八度。
- **事件**　engine/fusion.js 以音频时间合并相近的双路径提案，44 ms 内同键对齐。52 ms 的去重仅作用于同一键。持续、衰减、复击与结束按键管理，松键时刻仅估算声音衰减。原有伸缩调音支持保留。engine/eventStream.js 按击键时间与 MIDI 去重，音符结束沿用事件 ID。延迟代价在报告中单列。队列积压是依据 125 ms 时钟同步的估计，不是操作系统队列长度。
- **乐谱与反馈**　识别器不接收谱面目标。studio.jsx 按已分析完毕的音频时间推进麦克风归组，避免渲染等待使一组被提前截断。match.js 的严格集合不补音。缺音或置信度不足的额外音在麦克风反馈中待确认。自由速度仍以相邻完整组重定位，等待模式仍需正确完成。展开谱与原谱小节数不可混用。分手跟弹由 parts.js 过滤。练习区只保留必要状态与等待模式重试，其余收进更多面板。
- **定位现场**　设置中的高级识别诊断展示实时设备和输入质量。内存仅保留本次最近 512 个起音和 256 条谱面判定，可主动导出或清除。导出不含原始波形、私人录音、设备名或硬件 ID。模型置信度为算法证据强度，未经真琴概率校准。

## 调研及数据边界

查阅 [Basic Pitch](https://github.com/spotify/basic-pitch) 的重叠窗和音符后处理、[TS 实现](https://github.com/spotify/basic-pitch-ts) 的分帧与音符解码、[ByteDance](https://github.com/bytedance/piano_transcription) 与 [推理实现](https://github.com/qiuqiangkong/piano_transcription_inference) 的起音、释放与踏板回归、[Magenta.js](https://github.com/magenta/magenta-js) 的 Onsets and Frames。复跑 TS、Magenta 和 Kong 系列转换模型，见 [隔离测试说明](../scripts/candidates/README.md)。Python 与 TS 没有作为两种独立模型重复计数。Kong 转换版不能代表官方在线推理。整段模型的拼窗、未来上下文与内存要求不能简单移植到实时回调。没有把第三方权重放进发布包。

本次网络以公开单键样本训练，非用户录音。训练使用 Salamander 力度层 4、8、14 和 Iowa 的 pp、mf、ff，随机错开、力度、复击、重叠与尾音。10,500 个短混音，PyTorch CPU、AdamW、18 轮。八度分类器为 scikit-learn HistGradientBoostingClassifier。频谱模板、旧扩展集、旧快速集、F♯ 专项及 74 例比较与训练存在同源样本，**只作回归与定位**。首次留出集使用 6、10、12 层，查看结果后定位了旧扩展集中的错误。修订后另用 5、9、13 层、另一随机种子和互换采样率作最终留出对照。仍有相同钢琴、采样移调和类似乐型的局限。未实测声学钢琴、真实 iPad、真实翻谱与摆位。旧版基线的训练史无法证明与所有公开音色完全无交集。

## 复测

在 Pianora/source 执行。Node 24、FFmpeg、Python 3 + NumPy / SciPy。按 [旧基准](METHOD109.md) 和 [比较器](../scripts/candidates/README.md) 准备原始 PCM。BASE 指向从 74bb21c 单独检出的绝对 dsp.js 路径，安装同版 npm 依赖。EXT 为 1642 组扩展集，PCM 为基础集，NOISE 包含 MS-SNSD 公开环境声，TEMP 为仓库外临时目录。VEL 为 @audio-samples/piano-mp3-velocity{5,6,9,10,12,13} 1.0.5 各包的 audio 目录合并。不要把素材或私人文件提交到 Git。

```sh
npm ci
npm run build
npm test
R=scripts/recognition112
V=validation/v112
# 启动独立 Vite 开发服务器 8962 和预览服务器 8892 后运行
node $R/score.js "$TEMP/scores.json"
python $R/holdout.py "$VEL" "$TEMP/blind" "$TEMP/scores.json" "$NOISE/AirConditioner.wav" --independent
BASE="$OLD/dsp.js" node $R/eval.js "$TEMP/blind" "$V/blind111.json"
node $R/eval.js "$TEMP/blind" "$V/blind112.json"
# 去掉 --independent 可重建首批留出输入，输出为 hold111、hold112
for name in probe alignment cost stream; do
  BASE="$OLD/dsp.js" node "$R/$name.js" "$PCM" "$V/${name}111.json"
  node "$R/$name.js" "$PCM" "$V/${name}112.json"
done
node scripts/replay112.js "$EXT" current extended
node scripts/verdict112.js
node scripts/replay112.js "$PCM" new
node scripts/fast110.js "$EXT" "$V/fast112.json"
node scripts/mixed111.js "$EXT" "$V/mixed112.json" "$NOISE/AirConditioner.wav"
BASE="$OLD/dsp.js" CACHE=validation/v111/rooms.json node scripts/rooms112.js "$EXT" "$NOISE"
URL=http://localhost:8892/ RESULTS="$V" node scripts/feedback.js "$PCM"
node $R/turca.js "$PCM" "$TEMP/turca.wav"
python scripts/report112.py
```

turca.js 在临时目录写入合成输入和逐次导出，若多一次判定即失败。runs.json 保留各轮音高、时间、结果与丢样计数。压力试验和单次复跑的系统负载不能保证一致。训练复核可运行 train.py、octave.py 和 reference.py，依次传入 EXT，train.py 另需新的缓存文件名，最后传输出 JSON。输出请存放在临时目录。部署时浏览器只加载已生成的本地参数，不依赖 Python 服务。

运行 turca.js 时为三个负载组各生成 3 份 WAV，临时文件名依次使用 load1.wav 至 load3.wav、ready1.wav 至 ready3.wav、single1.wav 至 single3.wav。脚本会在严格断言之前写入同名 .wav.json，可用 `python scripts/recognition112/runs.py "$TEMP"` 汇总（需保留对应的 dist/version.json）。运行 `python scripts/recognition112/check.py` 检查目标与浏览器门槛。本次预期以非零状态退出，详见 [门槛结果](v112/gates.txt)。门槛未通过不创建版本标签。
