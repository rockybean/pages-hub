# 琴序 Pianora

**V1.0.1 精准识音 · 预发布。** 以已部署的 0.2.0 为基线，尚待真实钢琴和 iPad 验收。优先用支持 Web MIDI 的 Chrome 配合实体数码钢琴，或通过 HTTPS 在设备浏览器中用麦克风试验。首次必须完成设备配置。校准失败不会生成配置或练习成绩。

## 本地运行

需要 Node.js 22.12 或更新版本，PCM 测试还依赖 FFmpeg。运行 `npm ci`、`npm run dev`，在本机打开 Vite 输出的 localhost 地址。生产构建用 `npm run build`，将 dist 目录部署在同源 HTTPS 根路径或子目录，地址以斜线结尾。直接打开 HTML 文件无法启动音频工作线程。

- 选择琴种后按提示授权。麦克风测底噪时先保持安静，再依次弹奏提示音。踏板步骤中，麦克风只确认新音，MIDI 则检查 CC64。校准和录音不会发送到服务端。
- 进入琴房后从曲库或专业课程打开乐谱。书本按钮中可选章节、范围和录音，进入练习后按暂停生成报告。示范时关闭判定。反复出错的小节可在曲目下进入半速复习。
- 重新打开页面后需重新连接设备。设备 ID 改变或浏览器重置授权时，在设置中重新选择输入。设备断开、切后台会停止采集。在原位置重新连接再开始。
- 设备配置和当前位置写入 localStorage，乐谱、演奏记录及主动保存的录音写入 IndexedDB。导出 JSON 包含校准信息、报告和音符事件，不含录音文件。删除单次报告会删除相应录音。

## 验证与限制

[在线应用](https://rockybean.github.io/pages-hub/Pianora/) · [对照报告](https://rockybean.github.io/pages-hub/Pianora/report.html) · [旧引擎检查](validation/AUDIT.md) · [浏览器与平板验证](validation/BROWSER.md) · [许可证](THIRD_PARTY.md) · [复测方法](scripts/candidates/README.md)

- 进入“设置 → 钢琴识别诊断”查看当前设备的输入、偏移和推理耗时。麦克风较远时先看底噪和音量。快速校准使用五组起音，精密校准再检查力度、重复音、踏板及逐键扫描。轻量模式减少状态刷新并跳过末次错开和弦复核，切换后请重新连接。
- [新旧识别记录](validation/v101) 含 1,099 条 PCM 用例的逐条预测、浏览器性能跟踪及三种外部候选的同源子集结果。使用 Python 3.12、NumPy 2.3.5、SciPy 1.17、scikit-learn 1.8。运行 `python scripts/release_report.py` 由这些记录生成报告。历史复测说明见 validation/V2.md。validation/REPORT.md 与 validation/v4.txt 保留旧版基线。演奏事件、练习时长、判断、进度均来自运行时。scripts 目录的测试输入只在独立的自动化进程中使用，不会被产品加载。

- `npm test` 检查乐谱、时间轴、音组判断、静音、局部跟谱。Python 3 运行 `scripts/scores.py` 可以重建三份 MusicXML。重建两套模板参阅 validation/V2.md，另需 NumPy 和 FFmpeg。
- 开发服务器启动后，用 Node 分别运行 scripts/e2e.js、scripts/vertical.js、scripts/imports.js、scripts/microphone.js。自适应与示范隔离可用 scripts/adaptive.js、scripts/isolation.js 检查。另有 scripts/precise.js、scripts/diagnostic.js、scripts/feedback.js 分别检查模拟 MIDI 精密校准、文件输入诊断及 UI 延迟。诊断依赖 sequence.js 生成的本机 WAV，计时依赖 corpus.py 生成的临时音频。浏览器测试使用 /usr/bin/chromium。可以用 URL 环境变量指定预览地址。麦克风序列测试需先运行 `node scripts/sequence.js`，然后运行 `SEQUENCE=1 node scripts/microphone.js`。
- 识别属于实验阶段。自适应模式在有限窗口内重新对齐，长距离跳转、连续漏音与密集复调仍可能失位。固定速度以四拍预备和四分音符 BPM 为基准，未处理全部弱起和变拍场景。循环练习暂停时可查看阶段报告。
- 内置三份教学谱只有下列版本，尚未经过独立教师审谱或指法终审。其余 27 首未上线。导入限分部式 MusicXML。复杂反复、交叉谱表、多乐器的分手、踏板和速度变化仍需核对。MIDI 用轨道或中央 C 推测分手，四拍一组。PDF 交给浏览器内置阅读器，不含 OMR。
- 评分以音组为单位。固定速度下节奏只统计已匹配音组，窗口为 12/BPM 秒，限制在 60–180 ms。长停顿仅提示。尚无可靠的按键时值、触键音色或踏板评价。录音回放关联小节，尚无逐音回放光标。
- 识别配置需要真机复测。没有完成 iPad 系列实机、蓝牙断开、长时间散热、自动滚谱流畅度或设备到屏幕的延迟验收。

## 资料与版本

- 《小星星》依据法国公版曲调，版本参照 [Mozarts Werke, XXI/6, Breitkopf & Härtel, 1878](https://imslp.org/wiki/12_Variations_on_%22Ah,_vous_dirai-je_maman%22,_K.265%2F300e_(Mozart,_Wolfgang_Amadeus)) 的主题，重排节拍与左手。12 小节，非整套变奏曲。
- 《欢乐颂》据 [Ludwig van Beethovens Werke, I/9, Breitkopf & Härtel, 1864, B.9](https://imslp.org/wiki/Symphony_No.9,_Op.125_(Beethoven,_Ludwig_van)) 终乐章主题制作 16 小节 C 大调钢琴教学版，配原创低音。
- 《C 大调前奏曲》BWV 846 参照 [Bach-Gesellschaft, XIV, 1866](https://imslp.org/wiki/Das_wohltemperierte_Klavier_I,_BWV_846-869_(Bach,_Johann_Sebastian))，音型和声部依据 [Mutopia 2011/09/12-5](https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/BachJS/BWV846/wtk1-prelude1/wtk1-prelude1.ly) 的 CC0 转录。35 小节，末和弦采用同时起音，力度与示范为教学处理。未复刻历史印本的全部演奏记号。
- 钢琴采样使用 Alexander Holm 的 [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3)，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，通过 @audio-samples/piano-mp3-velocity4、8、14 的 1.0.5 版获得。文件名中的升号改为 s。中等力度录音用于提取频谱模板。示范采用邻近采样移调、分层力度、释放包络。公开归属见 public/README.md。
- [Verovio 6.5.0](https://github.com/rism-digital/verovio/tree/version-6.5.0) 按 LGPL-3.0 使用，经 npm 独立引入，无源代码修改，使用自带 Bravura 字体。Cormorant Garamond 来自 Fontsource，按 SIL OFL 许可使用。中文采用系统字体。
