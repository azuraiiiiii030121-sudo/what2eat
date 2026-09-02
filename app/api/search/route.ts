import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 8;

function normalize(text: string) { return String(text || "").toLowerCase().replace(/\s+/g, ""); }
function keywordIsGeneric(keyword: string) { return ["餐厅", "美食", "吃饭", "餐饮", "店", "好吃的"].includes(keyword.trim()); }

const aliases: Record<string, string[]> = {
  "螺蛳粉": ["螺蛳粉", "螺丝粉"], "日料": ["日本料理", "日本菜"], "韩餐": ["韩国料理", "韩国菜"],
  "川菜": ["四川菜", "川菜"], "粤菜": ["广东菜", "粤菜"], "湘菜": ["湖南菜", "湘菜"],
  "西餐": ["外国餐厅", "西餐"], "海鲜": ["海鲜"], "火锅": ["火锅"], "烧烤": ["烧烤"],
  "寿司": ["寿司"], "拉面": ["拉面"], "咖啡": ["咖啡"], "甜品": ["甜品", "糕点"]
};

function matchesExact(p: any, term: string) {
  const t = normalize(term);
  const fields = [p.name, p.type, p.tag].map(normalize);
  if (fields.some(f => f.includes(t))) return true;
  return (aliases[term] || []).some(a => fields.some(f => f.includes(normalize(a))));
}

function relevanceScore(p: any, keyword: string, exactTerms: string[], occasion: string, atmosphere: string[]) {
  const name = normalize(p.name), type = normalize(p.type), tag = normalize(p.tag), address = normalize(p.address);
  let score = 0;
  if (!keywordIsGeneric(keyword)) {
    const k = normalize(keyword);
    if (name === k) score += 120;
    else if (name.includes(k)) score += 90;
    if (type.includes(k)) score += 65;
    if (tag.includes(k)) score += 55;
    (aliases[keyword] || []).forEach(a => { const x = normalize(a); if (name.includes(x) || type.includes(x)) score += 55; });
  }
  for (const term of exactTerms) if (matchesExact(p, term)) score += 120;
  const contextWords = [occasion, ...atmosphere].filter(Boolean).flatMap(x => x.split(/[、，, ]+/));
  for (const word of contextWords) {
    const w = normalize(word);
    if (w && (name.includes(w) || type.includes(w) || tag.includes(w) || address.includes(w))) score += 18;
  }
  if (keywordIsGeneric(keyword)) score += 8;
  if (p.biz_ext?.rating) score += Math.min(Number(p.biz_ext.rating) || 0, 5) * 2;
  if (p.type?.includes("餐饮")) score += 4;
  return score;
}

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const keyword = sp.get("keyword") || "餐厅";
    const exactTerms = (sp.get("exactTerms") || "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 5);
    const occasion = sp.get("occasion") || "";
    const atmosphere = (sp.get("atmosphere") || "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 6);
    const baseKeywords = (sp.get("keywords") || keyword).split(",").map(x => x.trim()).filter(Boolean);
    const sceneKeywords = [
      ...(occasion ? [`${occasion}餐厅`] : []),
      ...(atmosphere.some(x => ["拍照","漂亮","出片"].includes(x)) ? ["特色餐厅"] : []),
      ...(atmosphere.includes("浪漫") ? ["西餐厅"] : []),
    ];
    // Keep the serverless request fast. Three parallel POI searches are enough for MVP matching.
    const keywords = Array.from(new Set([...baseKeywords, ...sceneKeywords])).slice(0, 3);
    const radius = Math.min(Number(sp.get("radius")) || 1500, 50000);
    const budgetMax = Number(sp.get("budgetMax")) || null;
    const lng = sp.get("lng"); const lat = sp.get("lat"); const location = sp.get("location") || "";
    const key = process.env.AMAP_WEB_SERVICE_KEY;
    if (!key) return NextResponse.json({ error: "未配置高德 Web 服务 Key（AMAP_WEB_SERVICE_KEY）。请在 Vercel 环境变量中检查。" }, { status: 500 });

    let center = lng && lat ? `${lng},${lat}` : "";
    if (!center && location) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2800);
      try {
        const geo = await fetch(`https://restapi.amap.com/v3/geocode/geo?${new URLSearchParams({ key, address: location })}`, { cache: "no-store", signal: controller.signal });
        const geoData = await geo.json();
        center = geoData?.geocodes?.[0]?.location || "";
      } finally { clearTimeout(timer); }
    }
    if (!center) return NextResponse.json({ error: "请提供有效地点或经纬度。" }, { status: 400 });

    const fetchPoi = async (kw: string) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2800);
      try {
        const params = new URLSearchParams({ key, keywords: kw, location: center, radius: String(radius), offset: "30", page: "1", extensions: "all", sortrule: "distance" });
        const response = await fetch(`https://restapi.amap.com/v3/place/around?${params}`, { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        return data?.status === "1" && Array.isArray(data.pois) ? data.pois : [];
      } catch (e) {
        console.error(`AMap POI search failed for ${kw}:`, e);
        return [];
      } finally { clearTimeout(timer); }
    };

    const batches = await Promise.all(keywords.map(fetchPoi));
    const all = new Map<string, any>();
    for (const batch of batches) for (const p of batch) if (p?.id && !all.has(p.id)) all.set(p.id, p);

    let rawPois = Array.from(all.values());
    if (exactTerms.length) rawPois = rawPois.filter(p => exactTerms.some(term => matchesExact(p, term)));
    if (budgetMax) rawPois = rawPois.filter(p => { const cost = Number(p.biz_ext?.cost); return !cost || cost <= budgetMax; });

    const sorted = rawPois.sort((a, b) => {
      const relevance = relevanceScore(b, keyword, exactTerms, occasion, atmosphere) - relevanceScore(a, keyword, exactTerms, occasion, atmosphere);
      if (relevance !== 0) return relevance;
      return (Number(a.distance) || Infinity) - (Number(b.distance) || Infinity);
    }).slice(0, 20);

    const pois = sorted.map(p => ({
      id: p.id, name: p.name, category: p.type || keyword, distance: Number(p.distance) || null,
      photoUrl: Array.isArray(p.photos) && p.photos[0]?.url ? p.photos[0].url : "",
      rating: p.biz_ext?.rating ? Number(p.biz_ext.rating) : null, price: p.biz_ext?.cost ? Number(p.biz_ext.cost) : null,
      address: p.address || [p.pname,p.cityname,p.adname].filter(Boolean).join(""), open: p.biz_ext?.open_time || "营业时间暂无", location: p.location,
      matched: exactTerms.length ? exactTerms.filter(t => matchesExact(p,t)) : []
    }));

    return NextResponse.json({ pois, center, location: location || center, matchedKeyword: keyword, exactMatch: Boolean(exactTerms.length), searchKeywords: keywords });
  } catch (error) {
    console.error("AMap search error", error);
    return NextResponse.json({ error: "高德餐厅搜索暂时失败，请检查 AMAP_WEB_SERVICE_KEY 或稍后重试。" }, { status: 502 });
  }
}
