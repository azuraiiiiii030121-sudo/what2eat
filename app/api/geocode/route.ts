import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const address = new URL(request.url).searchParams.get("address")?.trim() || "";
  const key = process.env.AMAP_WEB_SERVICE_KEY;
  if (!key) return NextResponse.json({ error: "未配置高德 Web 服务 Key。" }, { status: 500 });
  if (!address) return NextResponse.json({ candidates: [] });

  const params = new URLSearchParams({
    key,
    address,
    output: "JSON",
  });

  const response = await fetch(`https://restapi.amap.com/v3/geocode/geo?${params.toString()}`, { cache: "no-store" });
  const data = await response.json();

  if (data.status !== "1") {
    return NextResponse.json({ error: data.info || "高德地点搜索失败" }, { status: 502 });
  }

  const candidates = (data.geocodes || []).slice(0, 6).map((g: any) => ({
    name: g.formatted_address || address,
    address: [g.province, g.city, g.district].filter(Boolean).join(" "),
    location: g.location,
  }));

  return NextResponse.json({ candidates });
}
