import { NextRequest, NextResponse } from "next/server";

const AMAP_BASE = "https://restapi.amap.com";

export async function GET(request: NextRequest) {
  const key = process.env.AMAP_WEB_SERVICE_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "Missing AMAP_WEB_SERVICE_KEY in .env.local" },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const location = searchParams.get("location")?.trim();
  const lat = searchParams.get("lat")?.trim();
  const lng = searchParams.get("lng")?.trim();
  const keyword = searchParams.get("keyword")?.trim() || "餐饮";
  const radius = Math.min(Math.max(Number(searchParams.get("radius") || 1000), 100), 50000);

  if (!location && !(lat && lng)) {
    return NextResponse.json({ error: "Missing location" }, { status: 400 });
  }

  try {
    // 1) Use browser GPS when supplied; otherwise geocode a human-readable place.
    let center = `${lng},${lat}`;
    let formattedLocation = location || "当前位置";
    if (!(lat && lng)) {
      const geocodeUrl = new URL(`${AMAP_BASE}/v3/geocode/geo`);
      geocodeUrl.searchParams.set("key", key);
      geocodeUrl.searchParams.set("address", location || "");
      const geocodeResponse = await fetch(geocodeUrl.toString(), { cache: "no-store" });
      const geocodeData = await geocodeResponse.json();
      if (geocodeData.status !== "1" || !geocodeData.geocodes?.length) {
        return NextResponse.json(
          { error: geocodeData.info || "找不到这个位置", stage: "geocode" },
          { status: 404 }
        );
      }
      center = geocodeData.geocodes[0].location as string;
      formattedLocation = geocodeData.geocodes[0].formatted_address || location || "搜索位置";
    }

    // 2) Search real POIs around that coordinate.
    const aroundUrl = new URL(`${AMAP_BASE}/v5/place/around`);
    aroundUrl.searchParams.set("key", key);
    aroundUrl.searchParams.set("location", center);
    aroundUrl.searchParams.set("keywords", keyword);
    aroundUrl.searchParams.set("radius", String(radius));
    aroundUrl.searchParams.set("page_size", "10");
    aroundUrl.searchParams.set("page_num", "1");
    aroundUrl.searchParams.set("show_fields", "business,photos");

    const aroundResponse = await fetch(aroundUrl.toString(), { cache: "no-store" });
    const aroundData = await aroundResponse.json();

    if (aroundData.status !== "1") {
      return NextResponse.json(
        { error: aroundData.info || "POI search failed", stage: "poi" },
        { status: 502 }
      );
    }

    const pois = (aroundData.pois || []).map((poi: any, index: number) => ({
      id: poi.id || `amap-${index}`,
      name: poi.name || "Unnamed place",
      category: poi.type || keyword,
      address: poi.address || poi.pname || "",
      location: poi.location || center,
      distance: poi.distance ? Number(poi.distance) : null,
      rating: poi.business?.rating ? Number(poi.business.rating) : null,
      price: poi.business?.cost ? Number(poi.business.cost) : null,
      tel: poi.business?.tel || "",
      open: poi.business?.opentime || "",
      city: poi.cityname || poi.city || "",
      photos: Array.isArray(poi.photos) ? poi.photos : [],
    }));

    return NextResponse.json({
      center,
      location: formattedLocation,
      pois,
    });
  } catch (error) {
    console.error("AMap search error", error);
    return NextResponse.json({ error: "Unable to contact AMap" }, { status: 500 });
  }
}
