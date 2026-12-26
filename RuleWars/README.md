# 规则战争 · Rule Wars V1.9

第一章节「规则觉醒」共有十个竞技场区域，开放第 1–100 关。先执行 npm run build，再执行 npm start 并访问 http://localhost:3000。生产使用持久化 D1。

- 每关有固定战前预算、部件库存和规则槽。确认开战后锁定配置，使用 WASD、方向键或触屏摇杆移动，武器自动攻击。
- 外观商店的宝箱消耗 300 金币，每款外观基础概率 1%。一个重复结果提供一枚碎片，五枚可兑换未拥有的外观。金币、外观与战前资源独立。金币也可在个人资料中以 1000 金币购买改名卡。
- 第 31 关起新增脉冲连发方块和脉冲阻断积木。原有 100 款武器外观继续可用。背包支持筛选、排序、预览和分别装配。
- 游戏在开箱动画前保存余额、结果和收藏。旧存档、历史记录和音量使用原存档键。设置可以启用减少动态效果。
- make_cosmetics.py 使用 Pillow 生成外观贴图、缩略图、展示台和宝箱动画层。

- 商店支持批量购买，工坊支持连续安装与拆除、结构平移和 30 步历史。获胜蓝图会在应用前核对本关预算、库存和规则上限。
- 第 1 关首胜保留 120 金币。其余首胜奖励为旧值的 60%，四舍五入至 5 的倍数；重玩胜利最多 12 金币。存档余额与宝箱定价沿用原数据。
- 宝箱使用左右各十张独立锁扣帧与十六张箱盖帧，完整演出约 3.4 秒，支持跳过及减少动态效果。
- 云端 UID 支持跨设备登录、持久化资产和世界聊天。原浏览器存档可通过同源 /legacy/ 使用。架构与验证见 CLOUD-V1.7.md。

## 回归测试

启动服务器后，用 Node.js 和安装了 Playwright 的 Python 环境执行：

    node tests/v15_workshop.mjs
    node tests/v17_cloud.mjs
    python tests/v17_browser.py
    python tests/v17_offline.py
    node tests/v14_model.mjs
    python tests/v14_battle.py
    python tests/v14_balance.py
    python tests/v13_rules.py

可设置 RULE_WARS_TEST_URL 指定浏览器测试地址，或用 RULE_WARS_MATCHES 和 RULE_WARS_LEVELS 调整难度模拟样本。平衡记录见 BALANCE-V1.4.md。触屏模拟使用 Chromium。实体 iPad 和人工难度验收另行进行。

## V1.8.3 语言目录

`locale-codes.js` 声明支持的 20 个语言地区，每种语言在 `locales/` 中有独立目录文件。`i18n.js` 使用稳定的功能键处理新文案，并用简体中文源目录兼容旧界面的文本和无障碍标签。原始存档 ID、积木 ID、输入值及玩家内容继续使用原有值。添加可见文案或公告模板时请同步更新所有语言目录并运行 `node tests/v183_locale.mjs`。

登录账号的语言保存在云端设置中。登出后的语言来自此设备的设置或浏览器偏好。官方公告支持选用内置模板，也可在「官方公告」分语言录入正文。未录入的语言显示默认公告。

## V1.9 多语言开发

新文案使用稳定翻译键。界面或演出可通过 `localizedSpan(key)` 建立独立文字节点，语言切换时会原地更新。只需要字符串的界面使用 `localizedText(key, params)`。新后端错误可以通过 `messageKey` 和 `params` 交给前端渲染。新键在 20 个语言包同步递交。

自动模式保留在账号或设备的语言偏好中。优先读取手动选择。自动模式依次匹配浏览器首选语言、由服务器根据粗略国家或地区返回的语言提示、英语。服务器接口仅返回支持的语言代码。旧存档中的固定语言代码继续视为手动选择。

`npm run build` 检查各语言包的键、有效文本和新键参数。它还从代码和关卡数据收集需要检查的键。增加第 31 关及之后的关卡时，关卡数据需声明 `localization.enemies` 的敌人 ID。Boss 还需在 `localization.phases` 中按出场顺序声明阶段和各阶段的技能 ID。发布 V1.9 或更高版本时，构建要求第一章 100 关齐全。可以提前运行 `npm run check:i18n:v1.9` 检查发布条件。

运行 `node tests/v19_languages.mjs` 测试检测顺序和目录校验。启动隔离数据库的本地服务后，运行 `python tests/v19_language_browser.py` 测试实际界面、两个独立浏览器环境和本地化错误。

第 31–100 关的分区美术、地形、阵型、商品库存及攻击程序位于 `chapter-one.js`。新增战场采用七个区域主题，每区十关。第 35、45、55、65、75、85、95 关为精英，第 40、50、60、70、80、90、100 关为三阶段 Boss。第 100 关的章节结尾在服务端确认击败核心后显示。

新增区域、敌人、战术和技能的源译文位于 `tools/chapter-one/`。修改词表后运行 `node tools/compose-chapter-locales.mjs`，然后运行 `npm run check:i18n:v1.9`。构建检查 20 个语言目录以及关卡清单中的 734 个必需键。

`node tests/v19_release.mjs` 检查关卡数据和合法构筑。将 `RW_URL` 指向本地服务并将 `RW_DB` 指向隔离 SQLite 后，还会验证第 31 和 100 关从挑战到云端结算的完整流程。可以用 `node tests/chapter-scenarios.mjs --run 31 100` 重跑固定种子的战斗样本。触屏检查使用 `tests/v19_chapter_browser.py` 和 Chromium 的 iPad 触屏模拟。
