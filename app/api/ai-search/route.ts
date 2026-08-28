import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Result = { location: string; radius: number; keyword: string; budget: string; occasion: string; sort: string; ai: boolean };

function parseQuery(query: string, suppliedLocation: string): Result {
  let radius = 1000;
  const km = query.match(/(\d+(?:\.\d+)?)\s*(?:公里|km|千米)/i);
  const m = query.match(/(\d+)\s*(?:米|m)\b/i);
  if (km) radius = Math.min(Number(km[1]) * 1000, 50000);
  else if (m) radius = Math.min(Number(m[1]), 50000);
  const keywords = ["川菜","火锅","日料","寿司","烧烤","粤菜","湘菜","东北菜","西餐","韩餐","面馆","咖啡","甜品","海鲜","牛排","披萨","泰餐","东南亚菜"];
  const keyword = keywords.find(k => query.includes(k)) || "餐厅";
  const budget = /便宜|平价|实惠|低预算|性价比/.test(query) ? "low" : /高档|贵一点|高级|奢华/.test(query) ? "high" : "any";
  const occasion = /约会|情侣/.test(query) ? "约会" : /家庭|带孩子|亲子/.test(query) ? "家庭用餐" : /朋友|聚餐/.test(query) ? "朋友聚餐" : "";
  const sort = /评分|高分|口碑/.test(query) ? "rating" : /最近|附近|距离/.test(query) ? "distance" : "match";
  return { location: suppliedLocation, radius, keyword, budget, occasion, sort, ai: false };
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const query = String(body.query || "").trim();
  const suppliedLocation = String(body.location || "").trim();
  if (!query) return NextResponse.json({ error: "请输入想吃什么。" }, { status: 400 });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json(parseQuery(query, suppliedLocation));

  try {
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, temperature: 0, response_format: { type: "json_object" }, messages: [
        { role: "system", content: "你是餐厅搜索条件解析器。只返回JSON：location(字符串), radius(数字米), keyword(中文菜系或餐厅), budget(any/low/high), occasion(中文或空字符串), sort(match/rating/distance)。不要编造地点；若用户未提供地点，location返回空字符串。" },
        { role: "user", content: JSON.stringify({ query, location: suppliedLocation }) }
      ] })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || "AI 请求失败");
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}");
    return NextResponse.json({ ...parseQuery(query, suppliedLocation), ...parsed, ai: true });
  } catch {
    return NextResponse.json(parseQuery(query, suppliedLocation));
  }
}
