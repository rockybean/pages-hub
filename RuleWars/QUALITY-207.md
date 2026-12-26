# 《规则战争》V2.0.7-rc.1

此构建保持候选状态。当前版本以 package.json 为准。完整的本轮测试记录见交付的 rw207-report.md 和 rw207-qa.zip。

## 构建

进入含 package.json 的源码目录，使用 Node 24 和 npm 运行以下命令。首次构建需要从 npm 下载 esbuild 0.28.2。

```sh
npm run check:i18n:v1.9
npm run build
node tests/v203_logic.mjs
node tests/v204_lab.mjs
node tests/v205_honors.mjs
node tests/v207_audio.mjs
python tools/audit207.py audit-output
```

构建产物为 dist/server/index.js。旧存档导入所需的历史静态文件保存在 worker/legacy-v16，构建时无需访问旧 Git 仓库。drizzle 中为数据库迁移。开发和验收请使用独立的测试库，不要将生产账户或数据库拷贝进测试目录。

## 语言与界面复验

每种语言使用 locales 下的独立 JSON。新增界面优先使用 localizedText 和 localizedSpan，动态值通过完整模板的具名参数传入。用户内容使用独立文本节点或 localizedUserText。旧版界面仍以简体中文词条作索引，修改旧键的源文时须核对调用点。tools/check-locales.mjs 检查键、参数、乱码替代字符和明显的回退句。工具无法判断文本语义。tools/lex207.py 用于同步本轮特定术语，避免后续手工校订时反向覆盖。

tests/offline207.py 和 tests/offline207.mjs 将浏览器请求送到进程内 Worker，隔离测试账户与线上站点。浏览器脚本依赖 Python Playwright、Chromium 和适合各语种的字体。v207_matrix.py 与 v207_admin_views.py 还依赖专用非生产管理账户夹具和 RW_SEED 等环境设置，不随源码提供数据库。iPad 模拟使用 Chromium 的设备参数，不能代替 Apple WebKit 或扬声器测试。v207_hour.py 使用实际墙钟的一小时。v206_soak.mjs 推进固定逻辑时间，结果应分开解读。
