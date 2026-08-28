# What2Eat MVP

中文 AI 美食地图 MVP。

## 功能
- 中文 What2Eat 界面
- 高德地图 JS API
- 高德 Web 服务 POI 搜索
- 使用浏览器当前位置搜索附近餐厅
- 自然语言餐饮需求解析
- 可选 OpenAI AI 理解用户需求

## GitHub 上传
直接上传本项目根目录中的全部文件和文件夹，不要上传 ZIP 内的外层包装目录。

## Vercel 环境变量
AMAP_WEB_SERVICE_KEY = 高德 Web 服务 Key（Secret）
NEXT_PUBLIC_AMAP_JS_KEY = 高德 Web 端 JS API Key（Config）
NEXT_PUBLIC_AMAP_SECURITY_CODE = 高德 JS API 安全密钥（Config）

可选：
OPENAI_API_KEY = OpenAI API Key（Secret）
OPENAI_MODEL = gpt-4o-mini

不要把真实 API Key 写进代码或提交到 GitHub。
