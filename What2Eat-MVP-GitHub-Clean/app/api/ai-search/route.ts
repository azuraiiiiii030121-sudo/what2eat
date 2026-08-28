import { NextRequest, NextResponse } from "next/server";

const SYSTEM_PROMPT = `You are What2Eat's food-search parser. Convert a user's natural-language food request into strict JSON only.
Schema: {"keyword": string, "radius": number, "budget":"low"|"medium"|"high"|"any", "occasion":"string", "sort":"match"|"distance"|"rating", "location":"string"}
Rules: keyword should be a concise restaurant/food keyword suitable for AMap POI search. radius is meters between 100 and 5000. Infer Chinese or English naturally. If no distance is given use 1000. If no budget is given use any. If the user gives a place such as "北京三里屯" or "上海静安寺附近", return that place in location. If no place is given, return an empty location. If the user says "near me", return an empty location. Do not invent a location.`;

function fallbackParse(query: string) {
  const q = query.toLowerCase().replace(/，/g, ",");
  const compact = q.replace(/\s+/g, "");
  const m = compact.match(/(\d+(?:\.\d+)?)(公里|千米|km|kilometers?|米|m|meters?)/i);
  let radius = 1000;
  if (m) radius = Math.min(5000, Math.max(100, /公里|千米|km|kilometers?/i.test(m[2]) ? Number(m[1]) * 1000 : Number(m[1])));
  let keyword = "餐厅";
  const map: Array<[RegExp, string]> = [
    [/火锅|hotpot/, "火锅"], [/川菜|四川菜|sichuan/, "川菜"], [/粤菜|广东菜|cantonese/, "粤菜"], [/日料|日本料理|japanese|sushi|寿司/, "日本料理"], [/拉面|ramen/, "拉面"], [/烧烤|bbq|barbecue/, "烧烤"], [/咖啡|coffee/, "咖啡"], [/汉堡|burger/, "汉堡"], [/披萨|pizza|italian/, "西餐"], [/甜品|dessert/, "甜品"], [/奶茶|bubbletea|boba/, "奶茶"], [/餐厅|restaurant|food/, "餐厅"],
  ];
  for (const [pattern, value] of map) if (pattern.test(q)) { keyword = value; break; }
  const budget = /便宜|平价|实惠|省钱|cheap|budget|affordable/.test(q) ? "low" : /贵|高档|高级|fine dining|luxury/.test(q) ? "high" : "any";
  const occasion = /约会|浪漫|date|romantic/.test(q) ? "约会" : /家庭|family|孩子|小孩/.test(q) ? "家庭聚餐" : /朋友|friends/.test(q) ? "朋友聚餐" : "";
  const sort = /最近|nearby|nearest|距离/.test(q) ? "distance" : /评分|高分|best|top/.test(q) ? "rating" : "match";
  let location = "";
  const near = query.match(/(.+?)(?:附近|周边|near|around|close to)/i);
  if (near?.[1]?.trim()) location = near[1].trim();
  return { keyword, radius, budget, occasion, sort, location };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const query = String(body?.query || "").trim();
    if (!query) return NextResponse.json({ error: "请输入你想吃什么或想去哪里。" }, { status: 400 });

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ ...fallbackParse(query), ai: false, note: "未配置 OPENAI_API_KEY，已使用本地智能解析。" });
    }

    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: query },
        ],
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("AI parser failed", await response.text());
      return NextResponse.json({ ...fallbackParse(query), ai: false, note: "AI 暂时不可用，已切换到本地解析。" });
    }
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error("AI returned no content");
    const parsed = JSON.parse(content);
    const radius = Math.min(5000, Math.max(100, Number(parsed.radius) || 1000));
    return NextResponse.json({
      keyword: String(parsed.keyword || "餐厅"),
      radius,
      budget: ["low", "medium", "high", "any"].includes(parsed.budget) ? parsed.budget : "any",
      occasion: String(parsed.occasion || ""),
      sort: ["match", "distance", "rating"].includes(parsed.sort) ? parsed.sort : "match",
      location: String(parsed.location || ""),
      ai: true,
    });
  } catch (error) {
    console.error("AI search parser error", error);
    return NextResponse.json({ error: "智能解析失败，请稍后重试。" }, { status: 500 });
  }
}
