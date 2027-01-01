# 来源和许可

## 应用与测试材料

- [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3)，Alexander Holm，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。MP3 经过文件重命名、音高插值、混合与音量变换。第 8 力度层用于特征提取和训练。打包来源见 public/README.md。
- [University of Iowa Musical Instrument Samples](https://theremin.music.uiowa.edu/MIS.html)，Lawrence Fritts，Electronic Music Studios。该项目允许无使用限制地使用录音。仅在开发环境处理 Steinway & Sons Model B 独立按键，mf 用于模板与训练。未分发 Iowa 原录音。
- 内置谱本依据和教学编配列在 README.md。未添加外部整曲录音。meSpeak 2.0.2 只在隔离测试中生成一句语音，不随应用打包。
- [Verovio](https://github.com/rism-digital/verovio/tree/version-6.5.0) 6.5.0，LGPL-3.0，使用未修改的 npm 包。可通过安装替换依赖后重建。许可全文见 public/LGPL-3.txt 和 public/GPL-3.txt。Bravura 由 Verovio 提供，Cormorant Garamond 由 Fontsource 提供，SIL OFL 1.1。
- React、React DOM、fft.js、@tonejs/midi、fflate、idb-keyval、DOMPurify 等应用依赖按各自许可使用，版本随 package-lock.json 锁定。随构建分发的依赖声明见 public/NOTICE.txt。
- 识音树模型和频谱配置在本项目内产生。训练数据来源见上，脚本见 scripts/train.js、scripts/fit.py。

## 仅用于独立研究

[Spotify Basic Pitch](https://github.com/spotify/basic-pitch) 和 [TypeScript 包](https://github.com/spotify/basic-pitch-ts) 的代码为 Apache-2.0，模型随 Spotify 原包提供，未另行确认独立权重条款。[Magenta](https://github.com/magenta/magenta) 及 [Magenta.js](https://github.com/magenta/magenta-js) 为 Apache-2.0。官方 [checkpoint 页面](https://github.com/magenta/magenta-js/blob/master/music/checkpoints/README.md) 允许从官方服务加载，未据此推定 onsets_frames_uni 权重拥有与代码相同的再分发许可。

[ByteDance piano_transcription](https://github.com/bytedance/piano_transcription) 未查到根目录开源许可，[推理工具](https://github.com/qiuqiangkong/piano_transcription_inference) 为 MIT。模型归属为 Kong, Li, Song, Wan, Wang, Ma, *High-resolution Piano Transcription with Pedals by Regressing Onset and Offset Times*。[原始记录](https://zenodo.org/records/4034264) 在本环境返回 403。仅测试 [baroned 的公开 ONNX 转换](https://huggingface.co/baroned/musicnote-ondevice-models)，其模型卡将钢琴权重标作 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。转换保留音符头、省去踏板头，未验证原发布者的独立许可页面。评估脚本在此基础上自编峰值解码。上述外部模型权重和推理依赖均未放入产品。

另参考 [Matchmaker](https://github.com/pymatchmaker/matchmaker)（Apache-2.0）的在线对齐文档。当前跟谱实现由本项目编写，未复制其代码。

## V1.0.2 核对

本次无新增运行时依赖或外部乐曲。原有三份 MusicXML 与采样目录内容保持不变。欢迎页钢琴与教学示意由本项目 SVG 程序绘制，界面轻触、纸张和节拍声音由项目内程序生成。SpeechSynthesis 由浏览器和操作系统提供，不包含语音模型或录制的人声。Chromium 测试截图与输出数据随项目发布，测试录音、第三方候选模型及其临时依赖未打包。
