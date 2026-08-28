import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const keyword = searchParams.get("keyword") || "餐厅";
  const radius = Math.min(Number(searchParams.get("radius")) || 1000, 50000);
  const lng = searchParams.get("lng");
  const lat = searchParams.get("lat");
  const location = searchParams.get("location");
  const key = process.env.AMAP_WEB_SERVICE_KEY;

  if (!key) return NextResponse.json({ error: "未配置高德 Web 服务 Key。" }, { status: 500 });

  let center = "";
  if (lng && lat) center = `${lng},${lat}`;
  else if (location) {
    const geo = await fetch(`https://restapi.amap.com/v3/geocode/geo?${new URLSearchParams({ key, address: location })}`, { cache: "no-store" });
    const geoData = await geo.json();
    center = geoData?.geocodes?.[0]?.location || "";
  }
  if (!center) return NextResponse.json({ error: "请提供有效地点或经纬度。" }, { status: 400 });

  const params = new URLSearchParams({ key, keywords: keyword, location: center, radius: String(radius), offset: "20", page: "1", extensions: "all", sortrule: "distance" });
  const response = await fetch(`https://restapi.amap.com/v3/place/around?${params}`, { cache: "no-store" });
  const data = await response.json();
  if (data.status !== "1") return NextResponse.json({ error: data.info || "高德搜索失败" }, { status: 502 });

  const pois = (data.pois || []).map((p: any) => ({
    id: p.id,
    name: p.name,
    category: p.type || keyword,
    distance: Number(p.distance) || null,
    rating: p.biz_ext?.rating ? Number(p.biz_ext.rating) : null,
    price: p.biz_ext?.cost ? Number(p.biz_ext.cost) : null,
    address: p.address || p.pname + p.cityname + p.adname,
    open: p.biz_ext?.open_time || "营业时间暂无",
    location: p.location,
  }));
  return NextResponse.json({ pois, center, location: location || center });
}
