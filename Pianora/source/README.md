# 琴序 Pianora

**V1.0.3 指尖琴境 · 预发布验证版**　[进入琴房](https://rockybean.github.io/pages-hub/Pianora/) · [新旧测试与截图](https://rockybean.github.io/pages-hub/Pianora/report.html) · [许可](THIRD_PARTY.md) · [更新记录](CHANGELOG.md)

在 pages-hub 的 f45e948 上继续开发。保留乐谱、旧报告和浏览器存储。现有 5 首作品、48 个曲目章节、10 类技巧任务，另附《致爱丽丝》9 小节入门编配。其余 25 首为教学规划。

**第一次弹奏**　进入“开始学习钢琴”，选择“用屏幕钢琴学第一句”。听完示例，按“尝试弹奏”和“开始跟弹”。跟着亮起的键弹，重复音要松开再按，多键一起亮时要同时按下。完成后可以听本段并关闭提示。顶部可切换实体钢琴，保留当前组的位置。实体模式下屏幕琴键仅作指引。

**键盘与乐谱**　点“乐谱与琴键”切换专注视图。可从微型键盘移动音区，在“更多”选择智能、自选、88 键或切换提示阶段、节拍与循环。屏幕键盘支持多指、滑奏、延音和可选电脑按键。屏幕键盘练习不要求授权，MIDI 与麦克风使用真实输入。采样首次使用需下载，推荐先在网络良好时打开。

## 七阶段学习 · teaching-1

从曲目详情选择任意课。点击“本课目标”在听懂、找到琴键、学习动作、分段练习、加入节奏、减少辅助、独立完成之间切换。第一次学琴建议先选《小星星》的“找到六个白键”。动作可以暂停逐步看，也可以先试两组，再把下一段连起来。单次带提示跟弹不授予掌握。旧课记录保留在演奏档案，按范围和手别恢复学习位置。

在设置中选择“音符识别测试”，可连接实体钢琴分项检查。屏幕钢琴若被浏览器暂停，点击“轻触开启琴声”。部分设备首次按键要等采样解码。指法未由钢琴教师终审，实琴及 iPad 仍待实机验证。详见[教学研究、核谱和验证方法](validation/TEACHING.md)与[专项结果](validation/teaching)。

## 三种使用方式

- **聆听**　从欢迎页或琴房进入图书馆。用曲名或作曲家搜索，点封面查看版本。点击聆听即可播放，不申请麦克风或启动识别线程。播放器可切换封面、键盘和乐谱、拖动进度、编辑队列、播放收藏、切换顺序、列表循环、单曲循环或随机。切换到其他浏览页面时保留迷你播放器。切后台保守暂停并保存位置，恢复时轻触播放。
- **学习**　可选琴型后暂缓连接。曲目详情提供分段教学，专业课程按读谱、节拍、手指独立、连断奏、协调、琶音、和弦、声部、踏板和表现分类。打开目标后可听本段、查看手指编号与动作示意、尝试演奏，再查看结果或进入下一课。无确认错音、无遗漏、无待确认、从头匹配所有指定音组才能通过。节拍任务另要求至少 80% 合格，MIDI 踏板任务需有踩下与松开事件。力度、指法、触键动作和乐句表达须自行听辨。
- **练习**　从自由练习打开乐谱或本地文件。可在书本菜单选小节和录音，或长按谱面拖动选区。声部、跟弹模式、速度与循环可在底部修改。用无谱分析观察音域、时长和最近输入，无标准乐谱时不评分。演奏报告列出实际问题小节，可进入半速循环，速度面板可加入相邻小节并恢复原速。

## 设备与隐私

- 在 HTTPS 或 localhost 使用。麦克风先取约两秒实际音频估计底噪，快速校准要求五组各两次起音，每个双音或三音需完整。跳过只生成基础配置，补测可直接点报告中的项目。精密校准还检查相对力度、连击、踏板和 88 键扫描。未校准也可尝试基础识别。
- 设置可调整显示、音量、音高、延迟和识别参数。查看“钢琴识别诊断”检查输入时标、丢块、置信度与偏移。优先用支持 Web MIDI 的浏览器连接数码钢琴。麦克风练习用视觉节拍，打开 MIDI 输入才在跟弹时播放节拍。界面声音由 Web Audio 在本地生成，麦克风连接期间静音。语音指导可选，使用设备提供的中文 SpeechSynthesis 语音，系统可能依赖联网服务，仅朗读应用内教学文字。朗读和聆听期间暂停麦克风判定。
- 琴房和图书馆不常开麦克风。切后台或离开输入页面会断开，回到原小节后重新开始。localStorage 保存界面、收藏、播放位置和钢琴配置，IndexedDB 保存报告、用户乐谱和明确启用的录音。导出 JSON 不含录音。可在单次报告删除关联记录及音频。没有上传个人录音或分析数据的接口。

## 开发与复测

Node.js 22.12 以上，在本目录执行 `npm ci`、`npm run dev`。生产构建运行 `npm run build`，将 dist 内容发布到同源 HTTPS 目录，地址以斜线结尾。页面通过相对地址在 Pages 子路径运行。切勿把 node_modules 或本机录音复制到发布目录。

- `npm test` 检查原始识别、环形缓存、跟谱、分区、跳过和重复时间戳等。测试脚本需要 FFmpeg、Chromium 和 Playwright。浏览器回归及重现步骤见 [V1.0.3 验证记录](validation/V103.md)。
- [逐条数据](validation/v103) 与 [v1.0.2 基线](validation/v102) 使用同一 1,099 例开发集。候选依赖和权重仅在独立的临时测试环境使用。用 `python scripts/reportTeaching.py` 从专项数据生成 public/report.html，上一版保留在 [历史报告](https://rockybean.github.io/pages-hub/Pianora/report-103-initial.html)。
- **适用边界**　实机钢琴、iPad Air 11、真实踏板和长时间稳定性仍待验证。自适应只在局部重定位，连续漏音或大幅跳段可能失位。麦克风无法判定实际按键持有时间或踏板深度。固定节拍模式按内置曲目预备三拍或四拍，未支持全部弱起和变拍。MusicXML 要求分部式，复杂反复、交叉谱表或多乐器的分手和踏板须另行核对。导入 MIDI 只按轨道或中央 C 推断分手，每四拍一组。PDF 仅供阅读。指法为教学建议，尚无教师终审。
## 资料与版本

- 《致爱丽丝》WoO 59 采用 Breitkopf & Härtel 1888 年版的 CC0 转录，按演奏顺序展开为 127 个教学小节，弱起单列。另有标明为入门片段的独立九小节练习，采用简化的长音低音。
- 佩措尔德《G 大调小步舞曲》BWV Anh.114 据 Bach-Gesellschaft 43.2（1894）CC0 转录，两个 16 小节乐段各重复一次，按演奏顺序编号 1–64。表情、速度和部分演奏处理为教学设计。装饰符号不额外展开为强制击键。两谱详细依据见 [第三方说明](THIRD_PARTY.md)。

- 《小星星》依据法国公版曲调，版本参照 [Mozarts Werke, XXI/6, Breitkopf & Härtel, 1878](https://imslp.org/wiki/12_Variations_on_%22Ah,_vous_dirai-je_maman%22,_K.265%2F300e_(Mozart,_Wolfgang_Amadeus)) 的主题，重排节拍与左手。12 小节，非整套变奏曲。
- 《欢乐颂》据 [Ludwig van Beethovens Werke, I/9, Breitkopf & Härtel, 1864, B.9](https://imslp.org/wiki/Symphony_No.9,_Op.125_(Beethoven,_Ludwig_van)) 终乐章主题制作 16 小节 C 大调钢琴教学版，配原创低音。
- 《C 大调前奏曲》BWV 846 参照 [Bach-Gesellschaft, XIV, 1866](https://imslp.org/wiki/Das_wohltemperierte_Klavier_I,_BWV_846-869_(Bach,_Johann_Sebastian))，音型和声部依据 [Mutopia 2011/09/12-5](https://github.com/MutopiaProject/MutopiaProject/blob/master/ftp/BachJS/BWV846/wtk1-prelude1/wtk1-prelude1.ly) 的 CC0 转录。35 小节，末和弦采用同时起音，力度与示范为教学处理。未复刻历史印本的全部演奏记号。
- 钢琴采样使用 Alexander Holm 的 [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3)，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，通过 @audio-samples/piano-mp3-velocity4、8、14 的 1.0.5 版获得。文件名中的升号改为 s。中等力度录音用于提取频谱模板。示范采用邻近采样移调、分层力度、释放包络。公开归属见 public/README.md。
- [Verovio 6.5.0](https://github.com/rism-digital/verovio/tree/version-6.5.0) 按 LGPL-3.0 使用，经 npm 独立引入，无源代码修改，使用自带 Bravura 字体。Cormorant Garamond 来自 Fontsource，按 SIL OFL 许可使用。中文采用系统字体。
