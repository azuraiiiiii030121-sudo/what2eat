import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";

type Intent = {
  location: string;
  locationMode: "city" | "nearby" | "explicit";
  radius: number;
  keyword: string;
  searchKeywords: string[];
  exactTerms: string[];
  budget: string;
  budgetMax: number | null;
  occasion: string;
  atmosphere: string[];
  people: number | null;
  sort: "match" | "rating" | "distance";
  summary: string;
};

const fallbackKeywords = ["螺蛳粉","桂林米粉","米粉","米线","过桥米线","酸辣粉","肠粉","煲仔饭","烧鹅","叉烧","云吞面","兰州拉面","拉面","刀削面","炸酱面","麻辣烫","冒菜","串串","麻辣香锅","烤鱼","烤肉","烧烤","火锅","川菜","粤菜","湘菜","东北菜","本帮菜","新疆菜","云南菜","贵州菜","西北菜","日料","寿司","刺身","居酒屋","韩餐","韩式烤肉","西餐","牛排","披萨","汉堡","意大利菜","法餐","泰餐","越南菜","东南亚菜","海鲜","咖啡","奶茶","甜品","蛋糕","冰淇淋","面馆","小吃","早餐","素食"];

function normalize(text: string) { return String(text || "").toLowerCase().replace(/\s+/g, ""); }
function inferLocation(query: string, supplied: string) {
  if (supplied) return supplied;
  const beforeNearby = query.match(/^(.+?)(?:附近|周边|周围|一带)(?:的|有|想吃|吃)?/);
  if (beforeNearby?.[1]) return beforeNearby[1].replace(/^(在|去|到)/, "").trim();
  const patterns = [/(?:在|去|到)([^，。,.；;]+?)(?:吃|找|搜|附近|周边)/,/^([^，。,.；;]+?)(?:的)?(?:川菜|火锅|日料|寿司|烧烤|粤菜|湘菜|西餐|韩餐|面馆|咖啡|甜品|海鲜|牛排|披萨)/];
  for (const pattern of patterns) { const m = query.match(pattern); if (m?.[1]) return m[1].trim(); }
  return "";
}
function fallbackParse(query: string, suppliedLocation: string): Intent {
  const radiusMatch = query.match(/(\d+(?:\.\d+)?)\s*(公里|km|千米|米|m)\b/i);
  let radius = 1500;
  if (radiusMatch) radius = /公里|km|千米/i.test(radiusMatch[2]) ? Math.min(Number(radiusMatch[1]) * 1000, 50000) : Math.min(Number(radiusMatch[1]), 50000);
  const keyword = fallbackKeywords.find(k => query.includes(k)) || "餐厅";
  const budgetMax = query.match(/(?:人均|预算|每人)\s*(?:不超过|不高于|以内|最多)?\s*[¥￥]?\s*(\d+)/)?.[1];
  const occasion = /生日/.test(query) ? "生日" : /约会|情侣|第一次约会/.test(query) ? "约会" : /家庭|带孩子|亲子/.test(query) ? "家庭用餐" : /朋友|聚餐/.test(query) ? "朋友聚餐" : "";
  const atmosphere = ["漂亮","拍照","氛围感","浪漫","安静","高级","有仪式感","景观","露台","花园"].filter(x => query.includes(x));
  return { location: inferLocation(query, suppliedLocation), locationMode: inferLocation(query, suppliedLocation) ? "explicit" : (/附近|离我近|离我最近|我附近/.test(query) ? "nearby" : "city"), radius, keyword, searchKeywords: keyword === "餐厅" ? ["餐厅"] : [keyword], exactTerms: keyword === "餐厅" ? [] : [keyword], budget: /便宜|平价|实惠|低预算|性价比/.test(query) ? "low" : /高档|贵一点|高级|奢华/.test(query) ? "high" : "any", budgetMax: budgetMax ? Number(budgetMax) : null, occasion, atmosphere, people: null, sort: /评分|高分|口碑/.test(query) ? "rating" : /最近|附近|距离/.test(query) ? "distance" : "match", summary: "根据你的描述匹配附近餐厅" };
}
function safeIntent(raw: any, fallback: Intent): Intent {
  const keyword = String(raw?.keyword || fallback.keyword || "餐厅").trim();
  const exactTerms = Array.isArray(raw?.exactTerms) ? raw.exactTerms.map(String).filter(Boolean).slice(0, 4) : fallback.exactTerms;
  const searchKeywords = Array.isArray(raw?.searchKeywords) ? raw.searchKeywords.map(String).filter(Boolean).slice(0, 4) : fallback.searchKeywords;
  return { ...fallback, location: String(raw?.location || fallback.location || "").trim(), locationMode: ["city","nearby","explicit"].includes(raw?.locationMode) ? raw.locationMode : fallback.locationMode, radius: Math.min(Math.max(Number(raw?.radius) || fallback.radius, 300), 50000), keyword, searchKeywords: searchKeywords.length ? searchKeywords : [keyword], exactTerms, budget: ["any","low","high"].includes(raw?.budget) ? raw.budget : fallback.budget, budgetMax: raw?.budgetMax == null || raw?.budgetMax === "" ? fallback.budgetMax : Number(raw.budgetMax) || null, occasion: String(raw?.occasion || fallback.occasion || "").trim(), atmosphere: Array.isArray(raw?.atmosphere) ? raw.atmosphere.map(String).filter(Boolean).slice(0, 5) : fallback.atmosphere, people: raw?.people == null ? fallback.people : Number(raw.people) || null, sort: ["match","rating","distance"].includes(raw?.sort) ? raw.sort : fallback.sort, summary: String(raw?.summary || fallback.summary || "根据你的描述匹配附近餐厅").trim() };
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const query = String(body.query || "").trim();
  const suppliedLocation = String(body.location || "").trim();
  const currentCity = String(body.currentCity || "").trim();
  if (!query) return NextResponse.json({ error: "告诉我你想吃什么，地点也可以直接写进一句话里。" }, { status: 400 });

  const fallback = fallbackParse(query, suppliedLocation);
  const apiKey = process.env.VOLCENGINE_API_KEY;
  if (!apiKey) return NextResponse.json({ ...fallback, ai: false, aiMessage: "未配置 VOLCENGINE_API_KEY，当前使用基础解析。" });

  // Simple searches do not need an LLM. This keeps common searches fast and saves credits.
  const complexSignals = /附近|周边|离我|公里|km|米|人均|预算|便宜|平价|性价比|适合|生日|约会|聚餐|氛围|漂亮|拍照|安静|高级|评分|高分|口碑|推荐|几个人|人以内/.test(query);
  const isPlainKeyword = !complexSignals && query.length <= 12 && (fallbackKeywords.includes(query) || !/[，。,.；;]/.test(query));
  if (isPlainKeyword) return NextResponse.json({ ...fallback, ai: false, aiMessage: "已直接搜索，无需 AI 解析。" });

  try {
    const model = process.env.VOLCENGINE_MODEL || "doubao-seed-2.1-pro";
    const systemText = `把用户的中文找餐需求转换为严格 JSON。只理解意图，不编造餐厅事实。识别地点、菜系/食物、距离、预算、场景、氛围、人数、排序。明确地点用 explicit；只说附近/离我近用 nearby；否则 city。keyword 是核心食物/菜系；exactTerms 只放明确食物；searchKeywords 最多4个短关键词。只返回 JSON。字段：location,locationMode,radius,keyword,searchKeywords,exactTerms,budget,budgetMax,occasion,atmosphere,people,sort,summary。`;
    const userText = JSON.stringify({ q: query, city: currentCity || null, location: suppliedLocation || null });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    try {
      const response = await fetch("https://ark.cn-beijing.volces.com/api/v3/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` }, body: JSON.stringify({ model, messages: [{ role: "system", content: systemText }, { role: "user", content: userText }], max_tokens: 260, temperature: 0.05 }), signal: controller.signal, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || `豆包请求失败（${response.status}）`);
      const outputText = String(data?.choices?.[0]?.message?.content || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(outputText);
      return NextResponse.json({ ...safeIntent(parsed, fallback), ai: true, model, provider: "volcengine" });
    } finally { clearTimeout(timeout); }
  } catch (error) {
    console.error("AI search fallback:", error);
    return NextResponse.json({ ...fallback, ai: false, aiMessage: "AI 响应较慢，已使用快速基础解析。" });
  }
}
