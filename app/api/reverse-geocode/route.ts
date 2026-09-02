import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 8;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const location = searchParams.get("location")?.trim() || "";
  const key = process.env.AMAP_WEB_SERVICE_KEY;

  if (!key) return NextResponse.json({ error: "未配置高德 Web 服务 Key。" }, { status: 500 });
  if (!location) return NextResponse.json({ error: "缺少定位坐标。" }, { status: 400 });

  const params = new URLSearchParams({ key, location, output: "JSON", extensions: "all" });
  const response = await fetch(`https://restapi.amap.com/v3/geocode/regeo?${params.toString()}`, { cache: "no-store" });
  const data = await response.json();

  if (data.status !== "1") return NextResponse.json({ error: data.info || "高德地址解析失败" }, { status: 502 });

  const regeo = data.regeocode || {};
  const component = regeo.addressComponent || {};
  const building = component.building?.name || "";
  const street = component.streetNumber?.street || "";
  const number = component.streetNumber?.number || "";
  const city = component.city || component.province || component.district || "";
  const district = [component.province, component.city, component.district].filter(Boolean).join("");
  const nearbyPoi = Array.isArray(regeo.pois) && regeo.pois.length ? regeo.pois[0] : null;
  const primaryName = building || nearbyPoi?.name || regeo.formatted_address || "当前位置";
  const detail = [district, street && `${street}${number}`].filter(Boolean).join(" ");

  return NextResponse.json({
    name: primaryName,
    city,
    province: component.province || "",
    district: component.district || "",
    address: detail || regeo.formatted_address || "",
    formattedAddress: regeo.formatted_address || "",
    building,
    poi: nearbyPoi?.name || "",
    location,
  });
}
