# What2Eat Phase 1

核心：Today 每日午餐/晚餐、美食人格、AI 自然语言搜索、收藏/想吃/品鉴过。

## 环境变量
- AMAP_WEB_SERVICE_KEY：高德 Web 服务 Key（必须）
- VOLCENGINE_API_KEY：豆包/火山方舟 API Key（可选）
- VOLCENGINE_MODEL：火山方舟 Endpoint/模型标识（可选）
- MANUS_API_KEY：仅预留，Phase 1 不调用

## 运行
npm install
npm run dev

用户状态通过 HttpOnly Cookie 保存，不使用 localStorage。
普通搜索不经过 Manus，避免搜索速度变慢；Manus 留给后续复杂 Agent 任务。
