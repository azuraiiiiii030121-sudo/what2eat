# What2Eat MVP

This version upgrades the original AI Food Map prototype to a Chinese What2Eat MVP.

## Included
- Chinese UI
- AMap JS map
- Real AMap POI restaurant results (mock catalog removed)
- Browser geolocation via “使用我的位置”
- Natural-language query parsing
- Optional OpenAI-powered query parsing
- Distance / rating sorting
- No AI or AMap secrets are hard-coded in the source

## Vercel environment variables
Required:
- `AMAP_WEB_SERVICE_KEY`
- `NEXT_PUBLIC_AMAP_JS_KEY`
- `NEXT_PUBLIC_AMAP_SECURITY_CODE`

Optional for live AI parsing:
- `OPENAI_API_KEY` (Secret)
- `OPENAI_MODEL` (Config, default `gpt-4o-mini`)

After changing environment variables, redeploy the project.
