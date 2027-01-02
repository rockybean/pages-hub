# 琴序新纪元 · 识音与回归方法

## 先找出漏音的位置

对照为 V1.0.9 d05bc3b。该版本已经通过 AudioWorklet 的 MessagePort 把实际采样率和连续块传给 Worker，不依赖页面动画。旧版普通起音需相隔 94 ms，短静音也需 72 ms，同一键在 102 ms 内还有额外抑制。谱面匹配前即可能丢掉 83 ms 音型。另一方面，长窗会混入新旧击弦，简单释放所有冷却会把低音的能量上升反复计入。在扩展集上，较早的无序列保护版本使单音 F1 由 97.67% 降至 96.69%，没有采用。

- 4 秒环形缓冲记录时钟区间。工作线程接收连续块，Monitor 记录重复块、迟到块、缺样和时钟断点。采样率由 AudioContext 提供。检测器直接在本地采样率构造频率坐标，无需把 48 kHz 假装成 44.1 kHz。
- 连续乐句中比较短时能量谷、高频击弦与频谱通量，65 ms 后在有独立瞬态证据时可另开起音。新候选可在前一组等待约 105 ms 长窗时取自己的短窗。前两个起音仍采用较保守的保护，所以刚开始的快速连续击键仍会漏掉。
- strike.js 比较上次活跃键、攻击前与起音后的谐波能量、模型和独立频谱分解。结合每键的活跃和衰减状态处理复奏，不把全部倍频一刀切掉。EventStream 按声学时间排序，去重并关联同一音的结束事件。频率为相对调音基准的估计，麦克风结束时间代表声音消退。
- match.js 只比较已识别音组。在邻近谱位用连续完整音组作锚点，允许一次插入或遗漏。按相邻谱面起点和速度缩短分组窗口，单音目标另限制收集时长。缺音不能通过。自由速度跳过的麦克风音组保留待确认。固定节拍与无提示考核单独保留。
- 环境测量沿用 120 ms 预热与两秒连续样本、分频底噪、短时稳健分位及 8 秒故障处理。输入波形为每块 48 个分区的有符号峰值，设备或采样率改变后不复用旧噪声谱。没有新增登录、上传或录音权限。

## 候选调查

技术链接和许可见 [第三方说明](../THIRD_PARTY.md) 与 [复测依赖](../scripts/candidates/README.md)。查阅 Spotify 两仓的输入窗口、重采样与重叠裁边，ByteDance 的回归起止、帧、力度和踏板分支及 Kong 的分段推理，以及 Magenta.js 的频谱、卷积、循环网络和起音门控。核对各仓技术说明中的评测条件。公开 MAESTRO 或跨乐器转录成绩不能预测网页等待时间。

- [Basic Pitch](https://github.com/spotify/basic-pitch) 和 [网页实现](https://github.com/spotify/basic-pitch-ts) 为通用复音与起音、音高轮廓检测。实测 TS 1.0.1，22.05 kHz，约两秒输入窗，跨窗重叠裁边。Python 版作为同体系参考，未另报一份独立成绩。
- [ByteDance](https://github.com/bytedance/piano_transcription) 与 [推理参考](https://github.com/qiuqiangkong/piano_transcription_inference) 钢琴专用，16 kHz、多任务。这里测第三方 ONNX 转换与独立解码，补足十秒，用 CPU 双线程。没有把离线窗口当作实时检测。
- [Magenta.js](https://github.com/magenta/magenta-js) 测 music 1.23.1 的钢琴 Onsets and Frames，16 kHz，调用网页整段转录。与 Basic Pitch 均用隔离的 TFJS 测试环境，不把未核实独立权重许可的模型加入发行包。
- 74 例同源样本四组均实际复跑，均时与 P95 含各实现处理整例的耗时，不同后端与负载不可直接等同实际画面延迟。选择本地 Worker 的依据是当前测试的综合表现和可连续输入，不能证明其在 iPad 上最优。npm audit --omit=dev 结果为零条已知问题，只涉及应用锁文件。

## 可复测范围

1. npm ci、npm test、npm run build、python scripts/check108.py。音源检查需 FFmpeg。上一版与新版 dist 各自作为本地 HTTP 根目录，设置 BEFORE 与 URL。Playwright 用独立测试资料目录及 Chromium。
2. 沿用 [V1.0.9 语料生成说明](METHOD109.md)。用 BASE 环境变量指向旧代码的 dsp.js 路径，分别运行 scripts/fast110.js、scripts/house110.js 和 scripts/rooms110.js。快速脚本参数为扩展集目录和输出 JSON 文件名，不传 BASE 时测新版。house110 参数为扩展集目录，rooms110 还需 MS-SNSD 测试目录。scripts/replay110.js 接收扩展集目录 current extended 或基础集目录 new。保留输入索引、目标和未确认事件，原始 PCM 和外部模型不入库。开发样本部分与模板拟合共用音源，不是独立盲测。
3. scripts/verdict110.js 对每一组做双向谱面核对。scripts/feedback.js 使用文件麦克风，把 RESULTS 设为 validation/v110。scripts/vertical108.js 用 Verovio 全部起音喂入模拟 Web MIDI，检查每个最终报告。scripts/lessonAudit110.js 指向 Vite 开发服务器，检查每课范围和每一个组的完整、缺音条件。K.545 音阶的五档时钟压力测试是谱面匹配测试，不是现场拾音。
4. 浏览器脚本沿用原文件名，包含 smoke108、concert108、vertical108、coach107、gallery109、scales109、visual109、environment109、interrupt109、permission、keys108、room108、imports、isolation、bus107、microphone108、upgrade108。校准回放先生成 scripts/sequence.js 的 WAV，设置 SEQUENCE=1。反馈与节奏测试需隔离高负载作业。更新记录和首屏重载另在正式站核对。
5. 三份谱本和转换细节见 [谱源](SOURCES110.md)。运行 python scripts/report110.py 生成报告。截图使用测试档案。无私人数据。

芯片性能、真实触控延迟、音频输出路由、扬声器串音、三角琴与立式琴的踏板余音、长时间练习与 iPad Safari 仍需实机测试。
