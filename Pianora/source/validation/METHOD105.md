# 循序渐进 · 方法与复测

## 识音决策

[本次测量和限制](V105.md) · [逐条数据](v105) · [许可与权重说明](../THIRD_PARTY.md)

V1.0.4 代码保存在 56ea03b。原系统在 AudioWorklet 聚合 512 个原生采样，由专用 Worker 跟踪底噪、瞬态，预览短窗，在约 105 ms 经谐波分解、树分类、残差和起音复核后输出逐键结果。后续窗口检查延迟进入。正式路径没有使用 Basic Pitch、Kong 或 Magenta。原系统可能在强音上的泛音以及密集和弦的低能量分量之间作出错误取舍。

V1.0.5 的 3.1 引擎保留原来的重复起音、相位残差、轻量路径和独立状态。新增 132 棵树的多音复核，联合分析击弦和延续帧，提取前八分音能量与频偏、分数倍频和两套模板的拟合误差。已有强起音不足两个，或旧音未衰减且缺乏间隔证据时保留原分析，避免把持续共鸣补进新和弦。特别检查新增音与低音的倍频关系。训练只用 Salamander 8 和 Iowa mf 的开发单音，15,100 个确定性混音用于拟合，另 2,100 组用于置信度检查。分类输出是证据分数，不能当作演奏准确率。打分前由匹配层独立计算已确认、待确认、漏音和多余音。时窗使用当前曲目、速度与用户容差，不向声学推理传递谱面。

本次查阅 [Spotify Python](https://github.com/spotify/basic-pitch)、[TypeScript](https://github.com/spotify/basic-pitch-ts)、[ByteDance 钢琴转录](https://github.com/bytedance/piano_transcription) 和 [Magenta JS](https://github.com/magenta/magenta-js)。实际对照使用 Web TS、Magenta Onsets and Frames 和 Kong 的第三方 ONNX 音符头。三者在隔离环境整例处理，首轮预热不计。CPU、浏览器及解码器有差异。没有把离线推理伪装为实时识别，也未将外部权重、测试录音加入部署包。选择当前方案基于同一组 74 例、真实滑窗处理能力及现有实时路径的兼容性。比较结果只适用于这些配置。

## 复现

在 Pianora/source 运行。样本准备与离线候选见 [隔离测试说明](../scripts/candidates/README.md)。旧版放在单独的工作树，安装 lockfile 指定依赖。验证用音频保存在临时目录。运行需要 Node 22.12+、本地 Chromium、FFmpeg、Python NumPy、SciPy、scikit-learn 和 mido。

```sh
npm ci
npm test
node scripts/editions105/verify.js
node scripts/train105.js /tmp/cand/pcm > /tmp/pianora-training.csv
OMP_NUM_THREADS=3 python scripts/fit105.py /tmp/pianora-training.csv
python scripts/complex105.py /tmp/cand/pcm /tmp/corpus105
BASE=/tmp/prior/Pianora/source/dsp.js node scripts/replay105.js /tmp/corpus105 before extended
node scripts/replay105.js /tmp/corpus105 current extended
node scripts/replay105.js /tmp/cand/pcm new
node scripts/candidates/run.cjs validation/v105
python scripts/kong.py /tmp/cand validation/v105
EIGHT=1 RESULTS=validation/v105 node scripts/continuous.js streams
npm run build
```

用本机 HTTP 服务指向 dist，设置 URL 环境变量。运行 node scripts/sequence.js 生成校准用的合成练习音频。以 SEQUENCE=1 运行 scripts/microphone.js。首次并行负载下浏览器文件源校准在中音组未收到足够有效起音，正确停留，未自动通过。相同音频 SHA-256 74d058252d01dab00bb759d6350ecb129af910294ff68fb88a43ea4041bca082 单独复测通过五组、录音回放和权限拒绝。第一次漏检的原因尚未定位。用 RESULTS=validation/v105 运行 scripts/feedback.js，再用 python scripts/report105.py 更新报告。浏览器回归另有 smoke105、vertical、keys103、lesson、imports 和 output 脚本。版本检测在本地分别拦截同版、新版和网络失败，正式站读取实际 version.json。

## 乐谱

依据[署名表](../THIRD_PARTY.md)中的三个固定转录。在临时目录 /tmp/v105 保留 moonlight1-a4.ly 和 25EF-02.ly，第三个重命名为 farmer.ly。复制 scripts/editions105 的 prepare.py 和 dump，运行 python prepare.py，再用 LilyPond 2.24.4 对各 *-out.ly 执行 lilypond -dno-print-pages -dno-point-and-click，标准输出分别存为 moon.log、arab.log、farm.log，同时生成 MIDI。回到项目执行 python scripts/editions105/convert.py 和 node scripts/editions105/verify.js。以每四分音符 24 格对齐，检查谱表、键号、起点、总拍数、小节数和反复次序。同一时间的重叠同键保留声部成员资格，触发一个采样。原五首保留原始 XML 和课程编号。曲目验收使用教学版的演奏顺序。历史版本的全部印刷细节、动态标记与每一个指法未经教师逐项认证。

验证目录下的截图来自开发构建，构建号是当时的 Git 基线。部署包单独从所提交的源码构建，网页设置与 version.json 使用同一源码提交号。Pages 合并提交包括该源码和生成的静态资源。
