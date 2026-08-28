import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Candidate = { name: string; address: string; location: string; type?: string };

function scoreCandidate(c: Candidate, q: string) {
  const name = c.name.toLowerCase();
  const query = q.toLowerCase();
  let score = 0;
  if (name === query) score += 100;
  if (name.includes(query)) score += 50;
  if (query.includes(name) && name.length > 1) score += 35;
  if (c.type?.includes("商务住宅") || c.type?.includes("地名地址")) score += 8;
  return score;
}

export async function GET(request: NextRequest) {
  const address = new URL(request.url).searchParams.get("address")?.trim() || "";
  const key = process.env.AMAP_WEB_SERVICE_KEY;
  if (!key) return NextResponse.json({ error: "未配置高德 Web 服务 Key。" }, { status: 500 });
  if (!address) return NextResponse.json({ candidates: [] });

  // First use AMap POI text search. It is much better than plain geocoding
  // for landmarks, buildings, stations and named places such as "华为站".
  const textParams = new URLSearchParams({
    key,
    keywords: address,
    offset: "10",
    page: "1",
    extensions: "all",
  });
  const textResponse = await fetch(`https://restapi.amap.com/v3/place/text?${textParams}`, { cache: "no-store" });
  const textData = await textResponse.json();
  const pois: Candidate[] = (textData.pois || []).map((p: any) => ({
    name: p.name || address,
    address: [p.pname, p.cityname, p.adname, p.address].filter(Boolean).join(" "),
    location: p.location || "",
    type: p.type || "",
  })).filter((c: Candidate) => c.location);

  // Plain geocoding is the fallback for addresses that are not POIs.
  const geoParams = new URLSearchParams({ key, address, output: "JSON" });
  const geoResponse = await fetch(`https://restapi.amap.com/v3/geocode/geo?${geoParams}`, { cache: "no-store" });
  const geoData = await geoResponse.json();
  const geos: Candidate[] = (geoData.geocodes || []).map((g: any) => ({
    name: g.formatted_address || address,
    address: [g.province, g.city, g.district, g.township, g.street, g.number].filter(Boolean).join(" "),
    location: g.location || "",
    type: "地址",
  })).filter((c: Candidate) => c.location);

  const merged = [...pois, ...geos];
  const unique = new Map<string, Candidate>();
  for (const candidate of merged) {
    const key2 = `${candidate.name}|${candidate.location}`;
    if (!unique.has(key2)) unique.set(key2, candidate);
  }

  const candidates = Array.from(unique.values())
    .sort((a, b) => scoreCandidate(b, address) - scoreCandidate(a, address))
    .slice(0, 8);

  return NextResponse.json({ candidates });
}
