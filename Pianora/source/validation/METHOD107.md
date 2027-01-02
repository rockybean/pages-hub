# 因材施教 · 复测方法

[实测表](V107.md) · [38 项自动测试](v107/unit.txt) · [能力手账](v107/notebook.jpg) · [两次和弦不完整](v107/chord-advice.jpg) · [定拍偏差](v107/rhythm-advice.jpg)

从 V1.0.6 发布点 25292d3 和本版的 Pianora/source 分别安装锁定依赖、构建。在两个目录分别启动 Vite 用于离线渲染，并在 127.0.0.1 的 8973、8972 端口分别服务两份 dist。Node 24、Linux Chromium、FFmpeg、Python 3 和 NumPy。以下命令从本版源码目录执行。不要在浏览器测试期间覆盖静态目录。

1. 用 [原始方法](METHOD106.md) 准备同一批测试 PCM。执行 `node scripts/replay107.js "$EXTENDED" current extended` 和 `node scripts/replay107.js "$PCM" new`，再执行 `node scripts/verdict107.js`。基线数据保留于 v106，对照两版案例列表须完全相同。对两个静态地址分别以 URL 传参运行 `RESULTS=validation/v107 node scripts/feedback.js "$PCM"`，旧版结果重命名为 browser-old.json。33.6 秒连续输入仅测文件麦克风，不代表长期稳定性。开发曾尝试更宽的泛音过滤，六至八音 F1 下降，最终限定候选数量与弱音竞争条件。
2. `python scripts/samples107.py` 计算 90 个采样全长峰值、RMS、前半秒 RMS、有效 50 ms 帧 P95 与 P05 差值及单声道平均损耗。分别用 `node scripts/loudness107.js before "$OLD_VITE_URL"` 和 `node scripts/loudness107.js after "$VITE_URL"` 测量输出，地址以斜杠结尾。相同时间线与力度输入，分段调度和回传离线渲染的双声道数据。播放试听和主音量另用 bus107.js 验证。音量为 0 时无数字输出。
3. 运行 `npm test` 和 `npm run build`。导出 URL=http://127.0.0.1:8972/ 和 RESULTS=validation/v107。用 Node 执行 scripts 下的 coach107.js、upgrade107.js、smoke107.js、bus107.js、mastery.js、motion106.js 与上版设备、跟弹、导入和键盘回归脚本。历史脚本输出目录可重定向到临时目录。升级脚本在同一源和相同 Pages 路径下先运行旧版再切新版，实际按键并暂停产生报告，逐项比较报告和学习位置。自动化输入由测试浏览器生成，无真实用户录音。旧版历史的权限、缓存或手动清除不在测试范围。
4. scripts/visual107.js 与 scripts/gallery107.js 参数为 before 或 after 以及静态站 URL。前者覆盖琴房、课程、乐谱、设置与播放器等视口，后者检查卡片基线。初测有构建期间资源丢失、页面过渡尚未完成和设置入口选错的问题，改为固定构建、等待详情就绪并从琴房打开设置复测。最后执行 `python scripts/report107.py` 和正式构建，`python scripts/check105.py` 校验提交编号和发布文件。
5. 真机复核时请在同设备、同系统音量、相同摆位和相同音量设置下，比较启用麦克风前后、扬声器和耳机、Safari 和主屏幕应用。对声学测试另录同步 MIDI 参考。当前不能据此判定用户遇到的 iPad 低音量已经完全消失。
