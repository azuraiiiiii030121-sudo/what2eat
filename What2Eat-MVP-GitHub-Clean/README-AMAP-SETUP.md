# AI Food Map + AMap setup

This version replaces the mock restaurant/map layer with AMap.

## 1. Create `.env.local`

Copy `.env.local.example` to `.env.local` and fill in:

- `AMAP_WEB_SERVICE_KEY`: your AMap Web Service key
- `NEXT_PUBLIC_AMAP_JS_KEY`: your AMap Web端(JS API) key
- `NEXT_PUBLIC_AMAP_SECURITY_CODE`: the security code (securityJsCode) for the Web端(JS API) key

Do not commit `.env.local` to Git. It is already ignored by `.gitignore`.

## 2. Run

Install Node.js 18.17+ if needed, then in this project folder run:

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## 3. Test with a China location first

Because AMap POI coverage varies by region, start with a mainland China query such as:

`北京站附近500米的拉面`

or

`上海虹桥站附近1公里的餐厅`

The first implementation uses AMap Web Service geocoding + POI around search and AMap JS API 2.0 for the map.

## Security note

AMap's official JS API documentation recommends keeping the JS security code on the server and forwarding requests through a proxy in production. This MVP uses the simpler explicit security-code configuration for local development. Before production deployment, move to the recommended proxy/server configuration.
