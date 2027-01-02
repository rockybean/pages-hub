# 象牙之美 · 复测方法

[完整结果](V109.md) · [房间混合试验逐例输出](v109/rooms.json) · [严格判定](v109/verdicts.json) · [浏览器记录](v109/checks.txt)

## 建立对照

原站 v1.0.8 的提交为 aa4df03。将两份构建产物分别用本地静态服务器提供。测试在 Linux Chromium 独立测试配置中进行。设置 URL 和 BEFORE 指向新版与旧版的根地址，末尾带斜线。设置 RESULTS 为 validation/v109。浏览器麦克风使用本地测试文件，MIDI 练习使用模拟输入。未获取用户录音或乐谱。

1. 运行 npm ci、npm test、npm run build 和 python scripts/check108.py。后者验证构建编号、MusicXML、SVG、静态资产和 90 个 MP3 的解码。
2. 调用 node scripts/environment109.js after "$URL" "$WAV"。WAV 为含轻微非零连续背景声的测试输入。before 使用旧站。interrupt109.js 传同一 WAV，检查设备变化、超时、静音和后台。sequence.js 从已有授权钢琴单键采样构造独立音频，随后以 SEQUENCE=1 跑 microphone108.js。此测试会经过 Chromium 的输入重采样和分块，可能受起始相位影响。
3. 运行 gallery109.js 和 visual109.js，分别传 before 和旧站、after 和新站。scales109.js 按五档解析 SVG。smoke108、upgrade108、concert108、vertical108、coach107、keys108、room108、imports、isolation、permission、bus107 分别检查导航、升级、播放、跟弹、推荐、输入及琴房工作流。录音和导入为代表性流程，未对每首作品、每个输入设备和每个教学步骤做笛卡尔积测试。截图记录静态关键帧，不等同于设备动态流畅度测试。
4. 在 Vite 开发服务上以 effects108.js 传入服务地址验证声音，loudness108.js after 传同一地址重新测量数字输出。曲谱和琴键仍由原音源渲染。Web Speech 语音依赖系统，录音路由和扬声器音量需在真实设备复测。

## 信号与模型

- 延用[数据制备](METHOD106.md)与[早期对照](METHOD108.md)。replay109.js 参数为扩展 PCM 目录、current、extended。第二次传沿用 PCM 目录及 new。执行 verdict109.js 后以 report109.py 汇总。feedback.js 用相同浏览器文件麦克风测回调延迟。模型输出不依赖乐谱。
- train109.js 传沿用 PCM 目录生成训练 CSV，fit109.py 读取该表生成 engine/unison.json。只用 Salamander v8 与 Iowa mf 两个开发层，随机种子固定。主测集与训练有同源样本，包含重复测量。这些数据用于开发回归，不代表独立用户准确率。其他项目只作对照，详见 [V108 模型记录](v108/models.jsonl)。
- 噪声来自 [MS-SNSD noise_test](https://github.com/microsoft/MS-SNSD/tree/fe61c4ba0d9ac8dd7e23d719cc79f8947e1dc742/noise_test)，Microsoft，MIT。使用 AirConditioner、Neighbor、Babble、ShuttingDoor 的 _1.wav，放在临时目录并去除 _1 后缀。只保留检测事件。BASE 为旧版 dsp.js 的绝对路径，node scripts/rooms109.js 传入扩展 PCM 目录、噪声目录。相同原始混音可缓存旧版输出。负例只统计已确认音符。
- 环境模型只在有相同输入设备的校准配置时启用。原有 1642 与 1099 组复测未附加房间配置。含房间配置的结果单独公布。测试未覆盖所有真实家庭环境或独立风噪。新增启动保护最多影响前五个工作块，负例结果是在该集合上诊断后复测。
