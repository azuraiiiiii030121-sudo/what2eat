# What2Eat MVP V8 — Doubao + AMap

What2Eat is a Chinese natural-language food discovery MVP.

## Core behavior
- Location permission is requested on entry. The detected **city** becomes the default search area.
- A query without a place name searches the current city.
- Queries containing an explicit place (for example `广西南宁的螺蛳粉`) override the current city.
- Queries containing `附近`, `离我近`, etc. search around the user's GPS position.
- Users can manually choose a city, district, business park, building, landmark, or address.
- Doubao/Volcengine Ark parses food, place, occasion, atmosphere, budget, people, and distance intent.
- AMap provides real POIs, coordinates, distance, rating/price fields when available, and map data.
- Search results do not use simulated restaurants.
- `螺蛳粉` and other explicit food terms are filtered strictly against POI name/type/tag.
- `去这里` lets the user choose Apple Maps, Google Maps, AMap, or Baidu Maps instead of forcing one map provider.
- Google Places image integration is intentionally disabled in this MVP to avoid a billing dependency.

## Vercel environment variables
Add these to **Production** (and Preview/Development if you want those environments to work):

- `AMAP_WEB_SERVICE_KEY`
- `NEXT_PUBLIC_AMAP_JS_KEY`
- `NEXT_PUBLIC_AMAP_SECURITY_CODE`
- `VOLCENGINE_API_KEY`
- `VOLCENGINE_MODEL` (prefer your Ark `ep-...` inference endpoint)

After changing Vercel environment variables, redeploy the project. Vercel documents that environment-variable changes take effect on a new deployment.

## Run locally

```bash
npm install
npm run build
npm run dev
```
