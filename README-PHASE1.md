# What2Eat Phase 1 — Warm Editorial + Food Agent Foundation

## 本版
- 修复前端对非 JSON API 响应导致的 `Failed to fetch` / JSON 解析异常表现
- 普通搜索：豆包意图理解 + 高德 POI，默认不调用 Manus
- Today：午餐/晚餐快速推荐，避开已品鉴餐厅
- Food Personality：根据品鉴/想吃/收藏行为逐步变化
- 我的：品鉴过 / 想吃 / 收藏统计
- 使用 HttpOnly Cookie 保存 MVP 用户状态，不使用 localStorage
- 搜索框提示：可以说说你的想法：菜系 / 人均 / 距离 / 氛围 / 场景
- Warm Editorial 视觉：暖奶油 + 深咖黑 + 焦糖
- Manus API 仅预留，不影响普通搜索速度

## 环境变量
AMAP_WEB_SERVICE_KEY=
NEXT_PUBLIC_AMAP_JS_KEY=
NEXT_PUBLIC_AMAP_SECURITY_CODE=
VOLCENGINE_API_KEY=
VOLCENGINE_MODEL=
MANUS_API_KEY= # 可选，当前第一阶段不调用

## Vercel
环境变量需要在 Vercel Project Settings → Environment Variables 中配置，并重新部署后才生效。

## 本地
npm install
npm run build
npm run start


## Phase 1.1 search reliability
- Normal search does not depend on the Doubao endpoint being available; it falls back to a local intent parser.
- AMap POI searches run in parallel and are capped to three keywords to avoid Vercel function timeouts.
- Server-side AMap calls have short timeouts.
- `/api/health` reports whether the required server environment variables are present without exposing secrets.
- Required for search: `AMAP_WEB_SERVICE_KEY`. Doubao is optional.
