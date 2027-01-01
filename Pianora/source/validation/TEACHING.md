# 指尖琴境 · 七阶段教学专项复核

基线为原仓库 f45e948，版本仍为 1.0.3。专项标识为 teaching-1。此次沿用既有五份 MusicXML、独立入门编配、Verovio 排版和 Salamander 音源。见[谱源、样本及依赖许可](../THIRD_PARTY.md)。没有新增曲目录音或推理权重。

## 教学方法调查

开发前查阅下列公开资料。仅参考教学组织和反馈方式，课程文字、练习顺序与动作图由本项目编写。琴序不对应考级分数，未获这些机构认证。

|资料|公开方法|琴序的选择|
|---|---|---|
|[ABRSM Practical Grades](https://www.abrsm.org/en-gb/about-practical-grades)|分级考察曲目、音阶与琶音、视奏和听觉|从聆听、看谱定位到专项动作，再回到完整曲目。分开看音高与节奏|
|[RCM Piano Syllabus 2022](https://rcmusic-production-strapi-media.s3.ca-central-1.amazonaws.com/piano_syllabus_2022_edition_9c6a49bb96.pdf)|曲目与技术要求并行，听觉任务包含节奏模仿和旋律回奏|先听一个乐句，找出起点和收束，放慢后再模仿|
|[Faber Piano Adventures](https://pianoadventures.com/piano-books/basic-piano-adventures/)|分层教授读谱、技巧与音乐性，从初期就关注演奏动作|用小组动作示意解释放松、换手、保持与重复，文字指法仅供选用|
|[Simply Piano 练习建议](https://piano-help.hellosimply.com/en/articles/2791126-best-practice-tips-for-simply-piano)|设定具体目标、分手放慢、重复困难的部分|一次练两至四组，出错先核对一个音或拆开和弦，再合起来|
|[flowkey](https://www.flowkey.com/en)|等待跟弹、选段循环、分手和变速|正确后推进，按起音组截取短段。部分和弦与低置信度不通过|
|[Skoove](https://www.skoove.com/en)|短步骤互动学习和即时反馈|同一课内随时听、看动作、弹奏和隐藏提示。报告指出最需要回听的小节|

## 对应乐谱与检查范围

以下均为项目演奏顺序小节号，反复已展开。每门课的左右手、范围、目标和练习方式见 [curriculum.js](../curriculum.js)。本次没有重新转录曲谱。

|曲目与依据|小节 / 右手起音 / 左手起音|课程与复核点|
|---|---|---|
|小星星，1878 主题教学编配|12 / 42 / 22|8 课。第 1–4 小节右手恰有六个白键。第 5–6 与 7–8 小节相同。左手第 2 小节换两次音。结尾双手落在不同八度的 C|
|欢乐颂，1864 终乐章主题教学编配|16 / 62 / 32|9 课。第 4 小节右手时值为 1.5、0.5、2 拍，第 10、11 小节第二拍细分。第 13 小节主题回归。第 16 小节收束|
|BWV 846，1866 版及公版转录|35 / 415 / 134|9 课。第 1 小节左手先弹两个音，右手从半拍后接。第 24–31 小节低音支点和末段音型变化分开教。第 35 小节落下末和弦|
|WoO 59，1888 年谱本及 CC0 转录|127 / 605 / 436|12 课。第 1–9 小节主题考核与全曲记录分离。明确弱起、连接、两处对比、快速段及最后回归。终止含 A1、A2、A4。另有 9 小节入门编配|
|BWV Anh.114，1894 年谱本及 CC0 转录|64 / 258 / 150|10 课。两段各 16 小节、各演奏两遍。第 41 小节按声部校正讲解，先 B3，再加入 D4，再弹 B3。第 64 小节右手和弦支撑左手三个落点|

- Python 独立读取 MusicXML，按 divisions、backup、forward、和弦、延音线和谱表定位。与 Verovio 的 MIDI 时间轴逐一比对 2,156 个起音，音高和手别一致。第 47 小节和第 50 小节的《致爱丽丝》装饰组合，以及《小步舞曲》第 8、24 小节，排版器会为倚音分配时间，五处偏移分别为 0.25、0.5、约 0.0583、1.5、1.5 个四分音符。测试明确列出这些差异。实际播放和跟弹使用同一份时间轴。装饰音处理是当前演奏选择，未验证为唯一奏法。
- 两首新增原曲还用既有 Mutopia 分手参考摘要核对起音组。音高、节拍、音域、音组、渲染 ID 及结尾核对不能替代逐符号校勘。未对五首的每一帧声音与画面做人工同步审核。指法与技巧说明尚待钢琴教师复核。
- 学习状态按课从真实报告计算。分段、分手与专项任务不冒充整课。找键课另允许关掉高亮和键名后完成六键定位。跟弹一次最多标为能够跟弹。独奏需全段无错、无遗漏和无待确认。最近两次不同会话的完整独奏都无错、无长停顿才标为掌握。此处衡量当前谱面的音符任务，不能推断手型、音乐表现或考级水平。固定拍通过另要求至少八成有效匹配在节奏容差内。原版报告保留在档案，不按旧课号发放新版掌握标记。

## 识别技术复查

查阅 [Spotify Basic Pitch](https://github.com/spotify/basic-pitch)、[TypeScript 实现](https://github.com/spotify/basic-pitch-ts)、[ByteDance Piano Transcription](https://github.com/bytedance/piano_transcription)、[Magenta Onsets and Frames](https://github.com/magenta/magenta/tree/main/magenta/models/onsets_frames_transcription) 与 [Magenta JS](https://github.com/magenta/magenta-js)。前者可做通用多音转录，另两者以钢琴为目标，分别关注精细起止与踏板、起音和持续帧联合判断。测试环境与权重边界见[隔离测试说明](../scripts/candidates/README.md)。

浏览器实际运行的是 AudioWorklet、Worker、投影与非负拟合、项目分类器和起音跟踪。三种开源模型在隔离环境运行，未进入网页实时处理。新加的 [consensus.js](../engine/consensus.js) 在没有旧音持续的起音窗，对中音区较弱候选交叉检查基频、短窗和邻近谐波，不接收曲谱目标。只对有音频证据的候选复核。现有弱音、高音、密集四音以上和弦、混响和真实手机麦克风仍可能漏判。屏幕和 MIDI 由直接事件进入匹配，不能用它们的成功率代替麦克风准确率。

## 复测

在 Pianora/source 执行以下命令。测试环境用 Linux Chromium。浏览器用文件输入、合成 MIDI 事件和浏览器触点，未连接真实麦克风、钢琴或 iPad。未复现用户原设备无声的确切原因。已针对音频上下文挂起、首次加载、静音、触点取消和后台切换增加处理。音量峰值只能证明浏览器内部有输出，不能证明外部扬声器实际响度。

```sh
npm ci
npm test
python scripts/auditTeaching.py
python scripts/editions/verify.py
npm audit --omit=dev
npm run build
python -m http.server 8935 --bind 127.0.0.1 --directory dist
```

另一个终端设置 URL 为上述地址。音频测试需按隔离测试说明准备测试数据。旧版同源升级验证使用独立目录服务基线的 Pianora/，通过 Playwright 在原地址拦截并替换为新产物。

```sh
export URL=http://127.0.0.1:8935/
for t in teachingFlow mastery lab keys103 path103 lesson gallery103 listener output vertical range imports e2e adaptive precise isolation diagnostic microphone feedback
do
  node scripts/$t.js || exit 1
done
PREV103=1 UPGRADE_FROM=http://127.0.0.1:8940/Pianora/ node scripts/e2e.js
node scripts/replayTeaching.js /tmp/cand/pcm
python scripts/reportTeaching.py
```

同集指标、原始输出与界面截图见[专项报告](https://rockybean.github.io/pages-hub/Pianora/report.html?build=teaching-1)及 [teaching](teaching)。计时受并发负载影响。没有做本版 30 分钟 iPad 真机长测。麦克风准确率仍需用未参与开发的实琴同步 MIDI 或人工标注录音复测。

## 回归范围与异常

- 17 个 Node 测试通过。浏览器脚本覆盖五曲演奏时间轴、课内动作、输入识别、录音回放、分手练习、视图、导入和旧版升级。不同阶段使用当时的生产构建。最终修改后的报告与动作交互另跑 mastery 和 teachingFlow。资源核验包括 8 份 SVG、6 份 MusicXML 和 90 个 MP3 文件。生产依赖 npm audit 未报告已知漏洞，隔离评测依赖不在应用内。
- Chromium 开发集中测试过 1180×820、820×1180、390×844、844×390、320×620 视口。CDP 十个触点均触发，六键找音练习实测到非零 Web Audio 峰值。模拟输入不代表硬件响应。
- 并行负载下有一轮 output 脚本没有捕获到 37 毫秒的界面触击声，原断言不变重跑后五首播放、静音、恢复及暂停通过。仍需检查高负载设备的首触体验。识别界面反馈另记录首次、复测及同机顺序对照，避免选报较快一次。
- 弱音、强音测试要求单个目标重击且第二次相对输入更强。踏板测试只有 MIDI 要求真实 CC64。快速和重复测试展示实测到的起音间隔，不把通过音高匹配描述为达到特定速度。
