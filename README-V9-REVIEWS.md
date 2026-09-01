# What2Eat V9 — 豆包 + 评价功能

本版本基于 V8 Doubao Final 增加餐厅评价模块，并修正部署说明。

## 新增
- 餐厅卡片显示「大家怎么说」
- 豆包 AI 根据真实评价生成 2 句话以内的口碑总结
- 「查看评价 · 留下你的评价」
- 1~5 星评分
- 昵称（可选）
- 文字评价，最多 240 字
- 评价保存在当前浏览器 localStorage，不需要额外数据库
- 评价提交后自动重新调用豆包生成总结
- 没有评价时不编造内容

## API
- `/api/ai-search`：自然语言搜索，使用 Volcengine / 豆包
- `/api/review-summary`：使用同一套 `VOLCENGINE_API_KEY` 和 `VOLCENGINE_MODEL` 对真实评价进行总结

## 环境变量
Production 必须配置：
- `VOLCENGINE_API_KEY`
- `VOLCENGINE_MODEL`

## 部署
Vercel 如果连接 GitHub，请把本版本文件同步到 `main` 后再部署最新 commit。仅 Redeploy 旧 commit 不会更新代码。
