"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Search, Sparkles, MapPin, Star, Navigation, Clock, Banknote, ArrowUpRight, LocateFixed } from "lucide-react";

const AMapView = dynamic(() => import("../components/AMap"), { ssr: false });

type Restaurant = {
  id: string | number;
  name: string;
  category: string;
  distance: string;
  rating: number | null;
  price: string;
  address: string;
  open: string;
  reason: string;
  top?: boolean;
  location?: string;
};

type ParsedQuery = {
  location: string;
  radius: number;
  keyword: string;
  budget: string;
  occasion: string;
  sort: string;
};

const examples = [
  "我想吃便宜的川菜，2公里内",
  "附近适合约会的日料，预算不要太高",
  "帮我找评分高的火锅，1公里内",
];

export default function Home() {
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [locationName, setLocationName] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationCandidates, setLocationCandidates] = useState<{name:string; address:string; location:string}[]>([]);
  const [currentLocationDetail, setCurrentLocationDetail] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [parsed, setParsed] = useState<ParsedQuery | null>(null);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [mapCenter, setMapCenter] = useState<string | null>(null);
  const [aiUsed, setAiUsed] = useState(false);

  async function getMyLocation() {
    setError("");
    if (!navigator.geolocation) {
      setError("你的浏览器不支持定位，请手动输入地点。");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const coords = `${longitude},${latitude}`;
        setLocation(coords);
        setLocationCandidates([]);
        try {
          const response = await fetch(`/api/reverse-geocode?location=${encodeURIComponent(coords)}`, { cache: "no-store" });
          const data = await response.json();
          if (response.ok) {
            setLocationName(data.name || data.formattedAddress || "我的当前位置");
            setCurrentLocationDetail(data.address || data.formattedAddress || "");
          } else {
            setLocationName("我的当前位置");
          }
        } catch {
          setLocationName("我的当前位置");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setError("无法获取当前位置，请允许浏览器定位权限，或手动输入地点。");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }

  async function searchLocationText(value: string) {
    const text = value.trim();
    setLocationName(text);
    setLocationCandidates([]);
    if (!text) return;
    setLocationLoading(true);
    try {
      const response = await fetch(`/api/geocode?address=${encodeURIComponent(text)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "地点搜索失败");
      setLocationCandidates(data.candidates || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "地点搜索失败");
    } finally {
      setLocationLoading(false);
    }
  }

  function chooseLocation(candidate: {name:string; address:string; location:string}) {
    setLocation(candidate.location);
    setLocationName(candidate.name || candidate.address);
    setCurrentLocationDetail(candidate.address || "");
    setLocationCandidates([]);
    setError("");
  }

  async function handleSearch() {
    setError("");
    if (!query.trim()) {
      setError("请告诉我你想吃什么。");
      return;
    }
    setLoading(true);
    setSearched(false);
    try {
      const aiResponse = await fetch("/api/ai-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, location }),
      });
      const aiData = await aiResponse.json();
      if (!aiResponse.ok) throw new Error(aiData.error || "智能解析失败");

      const nextLocation = location || aiData.location || "";
      if (!nextLocation) {
        throw new Error("请先输入地点，或点击“使用我的位置”。例如：北京三里屯附近的川菜。");
      }

      const nextParsed: ParsedQuery = {
        location: nextLocation,
        radius: Number(aiData.radius) || 1000,
        keyword: aiData.keyword || "餐厅",
        budget: aiData.budget || "any",
        occasion: aiData.occasion || "",
        sort: aiData.sort || "match",
      };

      const params = new URLSearchParams({ keyword: nextParsed.keyword, radius: String(nextParsed.radius) });
      if (/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(nextLocation)) {
        const [lng, lat] = nextLocation.split(",");
        params.set("lng", lng);
        params.set("lat", lat);
      } else {
        params.set("location", nextLocation);
      }

      const response = await fetch(`/api/search?${params.toString()}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "高德搜索失败");

      let liveRestaurants: Restaurant[] = (data.pois || []).map((poi: any) => ({
        id: poi.id,
        name: poi.name,
        category: poi.category || nextParsed.keyword,
        distance: poi.distance == null ? "—" : poi.distance >= 1000 ? `${(poi.distance / 1000).toFixed(1)} 公里` : `${Math.round(poi.distance)} 米`,
        rating: Number.isFinite(poi.rating) ? poi.rating : null,
        price: poi.price ? `¥${Math.round(poi.price)}/人` : "价格未知",
        address: poi.address || "地址暂无",
        open: poi.open || "营业时间暂无",
        reason: buildReason(poi, nextParsed),
        location: poi.location,
      }));

      if (nextParsed.sort === "rating") liveRestaurants.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
      if (nextParsed.sort === "distance") liveRestaurants.sort((a, b) => parseDistance(a.distance) - parseDistance(b.distance));
      liveRestaurants = liveRestaurants.map((item, index) => ({ ...item, top: index === 0 }));

      setParsed({ ...nextParsed, location: data.location || nextLocation });
      setRestaurants(liveRestaurants);
      setMapCenter(data.center || null);
      setAiUsed(Boolean(aiData.ai));
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "搜索失败，请稍后重试。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <section className="hero-shell">
        <nav className="nav">
          <div className="brand"><Sparkles size={20} /> What2Eat</div>
          <div className="language">中文</div>
        </nav>

        <div className="hero">
          <div className="eyebrow"><span /> AI 智能找餐厅</div>
          <h1>想吃什么，<br /><em>What2Eat 来找。</em></h1>
          <p>告诉我你的口味、预算和场景，也可以指定城市、商圈或写字楼。我们帮你找到真实的餐厅。</p>

          <div className="search-panel">
            <div className="location-row">
              <MapPin size={18} />
              <input
                value={locationName || location}
                onChange={(e) => {
                  const value = e.target.value;
                  setLocationName(value);
                  setCurrentLocationDetail("");
                  setLocation(value);
                  setLocationCandidates([]);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    searchLocationText(locationName || location);
                  }
                }}
                placeholder="输入城市、商圈或地址，例如：上海静安寺"
                aria-label="搜索地点"
              />
              <button className="location-button" onClick={() => searchLocationText(locationName || location)} disabled={locationLoading || locating}>
                <Search size={16} /> {locationLoading ? "查找中…" : "查找地点"}
              </button>
              <button className="location-button current" onClick={getMyLocation} disabled={locating}>
                <LocateFixed size={16} /> {locating ? "定位中…" : "我的位置"}
              </button>
              {locationCandidates.length > 0 && (
                <div className="location-candidates">
                  {locationCandidates.map((candidate, index) => (
                    <button key={`${candidate.location}-${index}`} onClick={() => chooseLocation(candidate)}>
                      <MapPin size={15} />
                      <span><strong>{candidate.name}</strong><small>{candidate.address}</small></span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {currentLocationDetail && locationName && locationName !== "我的当前位置" && (
              <div className="location-detail"><span>{currentLocationDetail}</span></div>
            )}
            <div className="search-row">
              <Search size={22} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="例如：附近2公里内，便宜又适合约会的川菜" aria-label="餐厅需求" />
              <button className="search-button" onClick={handleSearch} disabled={loading}>
                {loading ? "AI 搜索中…" : "开始搜索"} <ArrowUpRight size={17} />
              </button>
            </div>
            {error && <div className="error-state">{error}</div>}
            <div className="examples"><span>试试：</span>{examples.map((example) => <button key={example} onClick={() => setQuery(example)}>{example}</button>)}</div>
          </div>
        </div>
      </section>

      {searched && parsed && (
        <section className="results">
          <div className="results-head">
            <div>
              <div className="eyebrow dark"><span /> {aiUsed ? "AI + 高德真实结果" : "高德真实结果"}</div>
              <h2>{parsed.location} 附近的<em>{parsed.keyword}</em></h2>
              <p>{parsed.radius >= 1000 ? `${parsed.radius / 1000} 公里` : `${parsed.radius} 米`}范围 · {parsed.budget === "low" ? "平价优先" : parsed.budget === "high" ? "高档优先" : "预算不限"}{parsed.occasion ? ` · ${parsed.occasion}` : ""}</p>
            </div>
          </div>

          {restaurants.length === 0 ? (
            <div className="empty-results"><MapPin size={22} /> 没有找到符合条件的真实餐厅。可以扩大搜索范围或换一个关键词。</div>
          ) : (
            <div className="result-grid">
              <div className="map-card">
                {mapCenter && <AMapView center={mapCenter} radius={parsed.radius} pois={restaurants.map((r) => ({ id: r.id, name: r.name, location: r.location || "" }))} />}
                <div className="map-legend"><MapPin size={15} /> 高德地图 · 真实 POI</div>
              </div>
              <div className="restaurant-list">
                {restaurants.map((restaurant, index) => (
                  <article className={`restaurant-card ${restaurant.top ? "top" : ""}`} key={restaurant.id}>
                    <div className="rank">{index + 1}</div>
                    <div className="restaurant-main">
                      <div className="restaurant-title"><div><div className="category">{restaurant.category}</div><h3>{restaurant.name}</h3></div>{restaurant.top && <span className="best">最适合</span>}</div>
                      <div className="meta"><span><Navigation size={14} /> {restaurant.distance}</span><span><Star size={14} /> {restaurant.rating ?? "暂无评分"}</span><span><Banknote size={14} /> {restaurant.price}</span></div>
                      <p className="address"><MapPin size={14} /> {restaurant.address}</p>
                      <p className="reason"><Sparkles size={15} /> {restaurant.reason}</p>
                      <div className="open"><Clock size={14} /> {restaurant.open}</div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {!searched && !loading && (
        <section className="feature-strip">
          <div><MapPin /><strong>真实附近餐厅</strong><span>通过高德 POI 获取，不再使用模拟数据</span></div>
          <div><Sparkles /><strong>自然语言 AI</strong><span>直接说预算、口味、距离和用餐场景</span></div>
          <div><Navigation /><strong>我的位置</strong><span>允许定位后，可直接搜索你附近的餐厅</span></div>
        </section>
      )}
    </main>
  );
}

function parseDistance(value: string) {
  const n = Number.parseFloat(value);
  return value.includes("公里") ? n * 1000 : n;
}

function buildReason(poi: any, parsed: ParsedQuery) {
  const bits = [parsed.keyword];
  if (parsed.budget === "low") bits.push("预算友好");
  if (parsed.occasion) bits.push(parsed.occasion);
  if (parsed.sort === "rating" && poi.business?.rating) bits.push("评分较高");
  return `高德真实 POI 匹配：${bits.join(" · ")}。`;
}
