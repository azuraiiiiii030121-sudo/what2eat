# What2Eat MVP

中文 AI 美食地图 MVP：自然语言需求解析 + 高德真实 POI + 高德地图。

## Vercel 环境变量
- `AMAP_WEB_SERVICE_KEY`：高德 Web 服务 Key，Secret
- `NEXT_PUBLIC_AMAP_JS_KEY`：高德 Web 端 JS API Key，Config
- `NEXT_PUBLIC_AMAP_SECURITY_CODE`：高德 JS API 安全码，Config
- `OPENAI_API_KEY`：可选，Secret；没有它也可以使用内置中文需求解析
- `OPENAI_MODEL`：可选，默认 `gpt-4o-mini`

不要把真实 Key 提交到 GitHub。

## Build baseline
- Next.js 15.5.24 (Maintenance LTS line)
- React 19.2.8
- Node.js 18.18+ required

## What2Eat V6 AI

Set `OPENAI_API_KEY` in Vercel (Preview + Production). The app uses OpenAI to turn natural-language food requests into structured intent (place, food/cuisine, occasion, atmosphere, budget, people, radius), then uses AMap for real POI results. If the OpenAI key is unavailable, the app falls back to basic local parsing.
