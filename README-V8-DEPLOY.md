# What2Eat V8 — 上传 GitHub / Vercel

## 1. 上传
把这个 ZIP 解压后，把里面**所有文件和文件夹**上传到 GitHub `what2eat` 仓库的 `main` 分支。

不要上传：
- `.env.local`
- 真实 API Key
- `node_modules`
- `.next`

## 2. Vercel
Vercel 项目 Root Directory 必须是包含 `package.json` 的目录。
Framework Preset 选择 **Next.js**（如果自动识别为 Next.js，不需要手动改）。

## 3. Environment Variables
建议 Production、Preview、Development 都添加：

```text
AMAP_WEB_SERVICE_KEY
NEXT_PUBLIC_AMAP_JS_KEY
NEXT_PUBLIC_AMAP_SECURITY_CODE
VOLCENGINE_API_KEY
VOLCENGINE_MODEL
```

`VOLCENGINE_MODEL` 建议填写火山方舟中你自己的 `ep-...` 推理接入点 ID。

Vercel 环境变量修改后需要重新部署才会生效。

## 4. 豆包
V8 使用火山方舟 Chat Completions：
`https://ark.cn-beijing.volces.com/api/v3/chat/completions`

API Key 只放在 Vercel 的服务器端环境变量中，不要写入前端代码。

## 5. 定位规则
- 进入页面并允许定位：识别当前城市。
- 不写地点：搜索当前城市。
- 写明确地点：覆盖当前城市。
- 写“附近 / 离我近”等：使用 GPS 附近。
- 手动选择地点：作为当前搜索地点。

## 6. 导航
点击餐厅的 **去这里**，What2Eat 会让用户选择：
- Apple 地图
- Google Maps
- 高德地图
- 百度地图

What2Eat 不强制使用某一个地图。

## 7. 图片
本版本暂时关闭 Google Places 图片 API，不需要 Google Billing。餐厅结果以高德真实 POI 为基础。

## 8. 本地检查

```bash
npm install
npm run build
```

Vercel 部署成功后，先测试：

1. `螺蛳粉`
2. `北京三里屯附近的川菜`
3. `我想找一家适合过生日的漂亮店，人均300以内`
4. `南宁的螺蛳粉`
5. `附近评分高的螺蛳粉`

如果豆包额度/API 正常，页面会显示：`✦ AI 已理解你的需求`。
