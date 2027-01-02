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

## V1.0.3 新增谱源与核验范围

两个转录均标明 Public Domain / CC0，保留原文件和署名于 scripts/editions。按演奏顺序重排，转换为 MusicXML 并加入教学说明、力度、速度和手别处理。无新增运行时依赖、第三方曲目录音或音色库。

- 贝多芬 WoO 59。[St. Samelis，Mutopia 2015/08/18-931](https://github.com/MutopiaProject/MutopiaProject/blob/0aa3694357e5ff0b18b5de7ba5e8d1506d1f6731/ftp/BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59.ly) 标明 Breitkopf & Härtel 1888。[参考 MIDI](https://www.mutopiaproject.org/ftp/BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59.mid) 的 SHA-256 为 `1c12c21c7bbf4cf163896732672648a69d497636059837abd153c71abe50215a`。
- 佩措尔德 BWV Anh.114。[Allen Garvin，Mutopia 2017/01/19-75](https://github.com/MutopiaProject/MutopiaProject/blob/0aa3694357e5ff0b18b5de7ba5e8d1506d1f6731/ftp/BachJS/BWVAnh114/anna-magdalena-04/anna-magdalena-04.ly)，[Bach-Gesellschaft 43.2，Paul Waldersee，1894，第 26 页](https://imslp.org/wiki/Bach-bwv-anh-114_%28Bach%2C_Johann_Sebastian%29)。历史目录按 Bach 编号，应用列作曲家 Petzold。[参考 MIDI](https://www.mutopiaproject.org/ftp/BachJS/BWVAnh114/anna-magdalena-04/anna-magdalena-04.mid) 的 SHA-256 为 `fd87a6673e18104047842a1c858d2c9d8eb9ad845d7a8fa46e3664b17642cb75`。
- 参考 MIDI 只用于验证两手的起音音高组序列，未打包。两首均保留全曲，未逐符号复刻历史排版。五张封面由 scripts/covers.py 绘制。[CC0 条款](https://creativecommons.org/publicdomain/zero/1.0/)。

## V1.0.5 谱源、改动与许可

三首曲目均由历史公版谱的开放转录重排。保留以下署名、来源和共享条件。乐谱及其派生数据按各自许可提供，软件其余部分的许可独立。

* 舒曼 Op.68 No.10，Le gai laboureur。Peters，参照 [Leipzig，1887，版号 7000](https://imslp.org/wiki/Album_f%C3%BCr_die_Jugend,_Op.68_(Schumann,_Robert))。转录文件的出版社字段为 Peters，未列版号。[Philippe Hézaine © 2007，Mutopia 659](https://github.com/MutopiaProject/MutopiaProject/blob/0aa3694357e5ff0b18b5de7ba5e8d1506d1f6731/ftp/SchumannR/O68/schumann-op68-10-gai-laboureur/schumann-op68-10-gai-laboureur.ly)。依文件头的 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 分享 farmer 教学谱与派生数据，原页脚另有 [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) 声明。起拍单列。
* 布格缪勒 Op.100 No.2，Collection Litolff，19 世纪。[Bas Wassink，Mutopia 203](https://github.com/MutopiaProject/MutopiaProject/blob/0aa3694357e5ff0b18b5de7ba5e8d1506d1f6731/ftp/BurgmullerJFF/O100/25EF-02/25EF-02.ly)。[CC0](https://creativecommons.org/publicdomain/zero/1.0/)。arabesque 依两组反复与不同结尾展开。
* 贝多芬 Op.27 No.2 第一乐章，Berners 1908，A. Winterberger 校订。[Stewart Holmes © 2007，Mutopia 276](https://github.com/MutopiaProject/MutopiaProject/blob/0aa3694357e5ff0b18b5de7ba5e8d1506d1f6731/ftp/BeethovenLv/O27/moonlight/moonlight-lys/moonlight1-a4.ly)。moonlight 教学谱及派生数据依 [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) 共享。分离持续音型、旋律和低音。

琴序转换为 MusicXML，重排谱表、符尾、休止、连结及声部，重新设计速度、力度与教学段落。未逐项重刻旧版的所有表情、连奏、指法与踏板标记。原转录者和出版者未为本项目背书。无商业演奏录音。另有琴序原创基础训练和 SVG 插画。多音复核树采用上述 Salamander 第 8 力度层和 Iowa mf 单键提取特征训练，不含录音。

## V1.0.6 识音与输出

沿用上版八首谱本、Salamander 多力度 MP3 和既有训练样本许可。无新增第三方音频、乐谱、运行时包或外部模型。temporal.json 由本项目基于上述两套单音的开发层拟合。Basic Pitch TS、Magenta O&F 和第三方 Kong ONNX 仅在隔离环境比较，未分发权重。见 [复测说明](validation/METHOD106.md)。
