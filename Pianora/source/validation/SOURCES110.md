# 三份教学谱的来源与核对

音符、八度、左右谱表和反复取自下列作品的公开谱源。原作品均已进入公版。音乐文件不含商业录音。时间线依照反复后的实际演奏次序编号。演奏速度、练习边界、声部权重和中文课程为本项目教学选择。

* 《天真烂漫》采用 19 世纪 Collection Litolff 版，具体年不详。[Bas Wassink / Mutopia 214](https://github.com/MutopiaProject/MutopiaProject/blob/0aa3694357e5ff0b18b5de7ba5e8d1506d1f6731/ftp/BurgmullerJFF/O100/25EF-05/25EF-05.ly)，CC0。前 8 小节反复采用不同结尾。后 8 小节再奏一次。共 32 小节，96 拍，414 起音。第 1 小节的三次四指起句、第 3 小节的拇指位置依照谱源。
* 《梦幻曲》采用 Leichte Stucke，1900。[Ying-Chun Liu / Mutopia 504](https://github.com/MutopiaProject/MutopiaProject/blob/0aa3694357e5ff0b18b5de7ba5e8d1506d1f6731/ftp/SchumannR/O15/SchumannOp15No07/SchumannOp15No07.ly)，CC0。弱起为第 1 格，随后八小节再奏，余下十六小节连续演奏，共 33 格、129 拍、456 起音。viola 是旋律，bassvoice 为低声部，其他为内声部。按谱源提取明确标注的单指编号。低音 F3 装饰音连到同音主音处按一次起音处理。
* 莫扎特 K.545 第一乐章参照 [Breitkopf & Härtel，Alte Mozart-Ausgabe，Serie XX，1878，六页](https://github.com/craigsapp/mozart-piano-sonatas/blob/0f1f49d914494f8461709b2a2642153bb240c6da/reference-edition/sonata16-1.pdf)。[Alejandro Sierra / Mutopia 998，2013](https://github.com/MutopiaProject/MutopiaProject/blob/0aa3694357e5ff0b18b5de7ba5e8d1506d1f6731/ftp/MozartWA/KV545/K545-1/K545-1.ly) 的转录仅标 IMSLP，不能据此认定其逐音源于 AMA。转录头部许可为 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，旧页脚保留 2013 年 [BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 说明。保留署名，教学改编的 sonata.musicxml 按 BY-SA 4.0 提供，改动包括重新制谱、反复展开、择录开头与换指处的指法。原谱 1–28、29–73 各奏两遍，共 146 小节、584 拍、2576 起音。再现原第 42 小节对应展开后第 70 与 115 小节。课程按展开位置定位。

## 验证边界

在临时目录放入上述三份 ly 源文件，运行 scripts/editions110/prepare.py（LilyPond 2.24），再从源码目录运行 python scripts/editions110/convert.py 临时目录 和 node scripts/editions110/verify.js。以 LilyPond 输出与 Verovio 对 MusicXML 的回读逐谱表、逐音高比较每次触发。完全相同的同谱表同音起点合并。每四分音符 24 格。三曲均无额外或遗漏起音，《天真烂漫》时差为零。《梦幻曲》12 个起点相差最多 3 格，K.545 有 52 个起点相差最多 9 格，涉及倚音、后置装饰与主音分配。比较两种渲染路径不能证明源文件无误。

教学版没有复刻每条连奏弧、踏板、装饰、表情与指法。颤音按主音和明确写出的装饰音匹配，不强制颤音次数。踏板、音色和换指只作教学建议。未经过钢琴教师逐课审定。
