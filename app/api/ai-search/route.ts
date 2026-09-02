import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 8;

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

const fallbackKeywords = [
  "螺蛳粉","桂林米粉","米粉","米线","过桥米线","酸辣粉","肠粉","煲仔饭","烧鹅","叉烧","云吞面",
  "兰州拉面","拉面","刀削面","炸酱面","麻辣烫","冒菜","串串","麻辣香锅","烤鱼","烤肉","烧烤",
  "火锅","川菜","粤菜","湘菜","东北菜","本帮菜","新疆菜","云南菜","贵州菜","西北菜","日料",
  "寿司","刺身","居酒屋","韩餐","韩式烤肉","西餐","牛排","披萨","汉堡","意大利菜","法餐",
  "泰餐","越南菜","东南亚菜","海鲜","咖啡","奶茶","甜品","蛋糕","冰淇淋","面馆","小吃","早餐","素食"
];

function normalize(text: string) { return String(text || "").toLowerCase().replace(/\s+/g, ""); }

function inferLocation(query: string, supplied: string) {
  if (supplied) return supplied;
  const beforeNearby = query.match(/^(.+?)(?:附近|周边|周围|一带)(?:的|有|想吃|吃)?/);
  if (beforeNearby?.[1]) return beforeNearby[1].replace(/^(在|去|到)/, "").trim();
  const patterns = [
    /(?:在|去|到)([^，。,.；;]+?)(?:吃|找|搜|附近|周边)/,
    /^([^，。,.；;]+?)(?:的)?(?:川菜|火锅|日料|寿司|烧烤|粤菜|湘菜|西餐|韩餐|面馆|咖啡|甜品|海鲜|牛排|披萨)/,
  ];
  for (const pattern of patterns) {
    const m = query.match(pattern);
    if (m?.[1]) return m[1].trim();
  }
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
  return {
    location: inferLocation(query, suppliedLocation),
    locationMode: inferLocation(query, suppliedLocation) ? "explicit" : (/附近|离我近|离我近一点|离我最近|我附近/.test(query) ? "nearby" : "city"),
    radius, keyword,
    searchKeywords: keyword === "餐厅" ? ["餐厅"] : [keyword],
    exactTerms: keyword === "餐厅" ? [] : [keyword],
    budget: /便宜|平价|实惠|低预算|性价比/.test(query) ? "low" : /高档|贵一点|高级|奢华/.test(query) ? "high" : "any",
    budgetMax: budgetMax ? Number(budgetMax) : null,
    occasion, atmosphere, people: null,
    sort: /评分|高分|口碑/.test(query) ? "rating" : /最近|附近|距离/.test(query) ? "distance" : "match",
    summary: "根据你的描述匹配附近餐厅"
  };
}

function safeIntent(raw: any, fallback: Intent): Intent {
  const keyword = String(raw?.keyword || fallback.keyword || "餐厅").trim();
  const exactTerms = Array.isArray(raw?.exactTerms) ? raw.exactTerms.map(String).filter(Boolean).slice(0, 5) : fallback.exactTerms;
  const searchKeywords = Array.isArray(raw?.searchKeywords) ? raw.searchKeywords.map(String).filter(Boolean).slice(0, 5) : fallback.searchKeywords;
  return {
    ...fallback,
    location: String(raw?.location || fallback.location || "").trim(),
    locationMode: ["city","nearby","explicit"].includes(raw?.locationMode) ? raw.locationMode : fallback.locationMode,
    radius: Math.min(Math.max(Number(raw?.radius) || fallback.radius, 300), 50000),
    keyword,
    searchKeywords: searchKeywords.length ? searchKeywords : [keyword],
    exactTerms,
    budget: ["any","low","high"].includes(raw?.budget) ? raw.budget : fallback.budget,
    budgetMax: raw?.budgetMax == null || raw?.budgetMax === "" ? fallback.budgetMax : Number(raw.budgetMax) || null,
    occasion: String(raw?.occasion || fallback.occasion || "").trim(),
    atmosphere: Array.isArray(raw?.atmosphere) ? raw.atmosphere.map(String).filter(Boolean).slice(0, 6) : fallback.atmosphere,
    people: raw?.people == null ? fallback.people : Number(raw.people) || null,
    sort: ["match","rating","distance"].includes(raw?.sort) ? raw.sort : fallback.sort,
    summary: String(raw?.summary || fallback.summary || "根据你的描述匹配附近餐厅").trim()
  };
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

  try {
    const model = process.env.VOLCENGINE_MODEL || "doubao-seed-2.1-pro";
    const systemText = `你是 What2Eat 的自然语言美食意图理解器。你不是餐厅数据库，也不能编造餐厅事实。把用户的一句话转换成严格 JSON 搜索意图。
规则：
1. 理解自然语言，识别地点、城市、菜系/食物、场景、氛围、预算、人数、距离偏好。
2. 如果用户明确写地点，如“广西南宁的螺蛳粉”“北京三里屯附近的川菜”，location 写明确地点，locationMode=explicit。
3. 如果用户没有写地点，默认使用当前城市，location 留空，locationMode=city。
4. 如果用户明确说“附近”“离我近”“离我近一点”等，location 留空，locationMode=nearby。
5. keyword 是最核心的菜系/食物；未指定则为“餐厅”。
6. exactTerms 只放明确要求的食物/菜系；“螺蛳粉”必须严格匹配，不能用“米粉”代替。
7. searchKeywords 是给高德 POI 搜索的最多5个短关键词。具体食物优先原词；场景型需求可用“餐厅”“生日餐厅”“景观餐厅”等。
8. “适合过生日的漂亮店”“适合约会”“有氛围感”是场景/氛围，不要强行变成菜系。
9. 只返回 JSON，不要 Markdown，不要解释。
JSON 字段：location, locationMode(city|nearby|explicit), radius(number), keyword, searchKeywords(string[]), exactTerms(string[]), budget(any|low|high), budgetMax(number|null), occasion(string), atmosphere(string[]), people(number|null), sort(match|rating|distance), summary(string)。`;
    const userText = JSON.stringify({ query, currentLocation: suppliedLocation || null, currentCity: currentCity || null }, null, 2);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    const response = await fetch("https://ark.cn-beijing.volces.com/api/v3/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemText },
          { role: "user", content: `用户搜索：\n${userText}` }
        ],
        max_tokens: 700,
        temperature: 0.1
      }),
      signal: controller.signal
    });
    clearTimeout(timeout);
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || `豆包请求失败（${response.status}）`);
    const outputText = String(data?.choices?.[0]?.message?.content || "").trim();
    const cleaned = outputText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    return NextResponse.json({ ...safeIntent(parsed, fallback), ai: true, model, provider: "volcengine" });

  } catch (error) {
    console.error("AI search fallback:", error);
    return NextResponse.json({ ...fallback, ai: false, aiMessage: "AI 暂时不可用，已切换到基础搜索。" });
  }
}
