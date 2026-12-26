# 《规则战争》V2.0.7-rc.2

这是从 V2.0.7-rc.1 返工后的候选构建。本轮重点是玩家第一次进入游戏时实际见到的界面、旧聊天记录兼容和可真实触发的战斗演出。发行验收与候选构建分开记录。

## 构建与专门测试

```sh
npm run build
npm run check:i18n:v1.9
node tests/v207_audio.mjs
node tests/v203_logic.mjs
node tests/v205_honors.mjs
python tools/audit207.py audit-output
```

游戏资源使用项目的原有 Worker 发布流程。没有新增存档迁移。tools/refit-art.py 可重绘本轮新增的界面与战斗 PNG。tools/score-master.mjs 可从 scores.js 以 48 kHz 导出整套曲目与核心音效。

测试脚本 v207_refit_chat.py、v207_refit_fit.py、v207_refit_views.py、v207_refit_perf.py 以 V2.0.7-rc.1 和候选版的 Worker 构建为输入，默认参照构建位于 /tmp/208/rc1/server/index.js。测试在自己的 SQLite 数据库中创建用户。v207_refit_fx.py 用同样的隔离账户录制稀有开箱和真实护盾破裂。本轮没有向生产游戏发送测试消息或测试奖励。
