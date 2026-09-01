import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Review = { rating?: number; text?: string };
type CleanedReview = { rating: number; text: string };

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const restaurantName = String(body.restaurantName || "这家餐厅").trim();
  const reviews = Array.isArray(body.reviews) ? body.reviews : [];
  const cleaned: CleanedReview[] = reviews
    .map((r: Review): CleanedReview => ({
      rating: Math.min(Math.max(Number(r?.rating) || 0, 0), 5),
      text: String(r?.text || "").trim().slice(0, 240),
    }))
    .filter((r: CleanedReview) => r.text.length > 0)
    .slice(0, 30);

  if (!cleaned.length) return NextResponse.json({ summary: "暂时还没有评价，成为第一个分享体验的人吧。", ai: false });

  const apiKey = process.env.VOLCENGINE_API_KEY;
  if (!apiKey) return NextResponse.json({ summary: "暂时无法生成 AI 总结，下面是大家的真实评价。", ai: false });

  try {
    const model = process.env.VOLCENGINE_MODEL || "doubao-seed-2.1-pro";
    const reviewText = cleaned
      .map((r: CleanedReview, i: number) => `${i + 1}. ${r.rating}/5：${r.text}`)
      .join("\n");
    const response = await fetch("https://ark.cn-beijing.volces.com/api/v3/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "你是 What2Eat 的餐厅口碑总结助手。只能根据用户提供的真实评价总结，绝不补充或编造不存在的事实。用自然、克制的中文写 2 句话，概括大家最常提到的优点和可能的不足。不要说‘根据数据显示’，不要使用 Markdown，不要超过 80 个汉字。" },
          { role: "user", content: `餐厅：${restaurantName}\n真实评价：\n${reviewText}` }
        ],
        max_tokens: 160,
        temperature: 0.2
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || `豆包请求失败（${response.status}）`);
    const summary = String(data?.choices?.[0]?.message?.content || "").trim().replace(/^```[\s\S]*?\n|```$/g, "").trim();
    if (!summary) throw new Error("豆包没有返回评价总结");
    return NextResponse.json({ summary: summary.slice(0, 180), ai: true, provider: "volcengine", model });
  } catch (error) {
    console.error("Review summary fallback:", error);
    return NextResponse.json({ summary: "暂时无法生成 AI 总结，下面是大家的真实评价。", ai: false, aiMessage: "评价总结暂时不可用" });
  }
}
