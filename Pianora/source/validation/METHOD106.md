# 象牙焕新 · 复测方法

同一份 [1.0.5 测试素材](METHOD105.md) 的本地副本和相同案例清单。只发布数值记录、代码与测试截图。训练用的是 Salamander 第 8 层及 Iowa mf。单键评估与开发共用部分音色及键样，因此是工程回归，不能替代异琴、异麦克风盲测。没有把用户录音、候选模型权重或测试 PCM 放进仓库。

1. 按上版方法准备 PCM 和 extended 目录。执行 `node scripts/train106.js "$PCM" > "$TMPDIR/mixtures.csv"`，再运行 `OMP_NUM_THREADS=3 python scripts/fit106.py "$TMPDIR/mixtures.csv"`。23,000 组确定性混音中的 20,100 组拟合，2,900 组检查分区阈值，结果见 [分区表](v106/fit.txt)，列依次为音区下界、阈值、TP、FP、FN、精确率、召回率。已有成品树，无需在用户设备训练。
2. `node scripts/replay106.js "$EXTENDED" current extended` 与 `node scripts/replay106.js "$PCM" new` 使用实际检测器和 512 帧数据块。然后运行 `node scripts/verdict106.js`、`node scripts/audit106.js "$EXTENDED" validation/v106/traces.json`。按案例 id 关联实际音高、[判定](v106/verdicts.json)与[声学证据](v106/traces.json)。候选数组为 MIDI 和证据分数，events 列为 MIDI、状态、置信度、输出帧时间和起音时间（秒）。后两者之差为算法等待，不含真实设备延时。屏幕反馈由浏览器另测。无参考 MIDI 时不推测真实按键。
3. `EIGHT=1 RESULTS=validation/v106 node scripts/continuous.js streams` 回放八首整曲。按上版候选模型方法将输出改到 v106。重新核对 [Basic Pitch](https://github.com/spotify/basic-pitch)、[TS](https://github.com/spotify/basic-pitch-ts)、[Magenta JS](https://github.com/magenta/magenta-js) 与 [ByteDance](https://github.com/bytedance/piano_transcription)。末项仓库已归档。TS 与 Magenta、Kong 各用同一 74 例，计入整段耗时。Kong 对照使用转换版音符头，未验证原仓库全部模型。对照模型按段解码，本次保留 Worker 中可持续接收数据的项目模型。
4. 在对应版本源码目录启动 Vite。用新版脚本执行 `node scripts/loudness106.js before http://127.0.0.1:8960/`，新版本把 before 换成 after，地址换为新端口。可用 ITEMS 按空格指定作品与 k1 至 k10 测试组分批运行，按 id 合并。读取原应用的时间线、力度及采样内核，渲染 44.1 kHz 浮点立体声，分块交给本机回环地址的 FFmpeg。脚本不调用麦克风。长曲单包传输超出浏览器协议长度，改为分块后测完《月光》。
5. 用静态服务器运行 dist，设置 URL 及 RESULTS。依次运行 scripts 下的 feedback.js、keys103.js、output.js、vertical.js、lesson.js、listener.js、imports.js、permission.js、adaptive.js、microphone.js 和 isolation.js，后两项先用 sequence.js 准备文件。gallery106.js 参数为 before 或 after 以及页面地址。bus106.js 检查主输出和播放栏。smoke106.js 检查更新、课数和资源。最后 `python scripts/report106.py`。
6. iPad Air 11 的扬声器、耳机、Safari 与独立 Web App、语音包、十指真实触摸、房间声反射及 30 分钟热稳定性均待实测。建议同一设备固定系统音量、摆位，对比单键、十键、全曲、系统语音和节拍器，并在 MIDI 参考模式下重测误收、拒绝和延时。
