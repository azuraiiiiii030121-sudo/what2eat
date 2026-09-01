"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight, LocateFixed, MapPin, Search, Sparkles, Star, Clock, Banknote, Navigation, ExternalLink, X, Apple, Smartphone, MessageCircle, Send } from "lucide-react";

const AMapView = dynamic(() => import("../components/AMap"), { ssr: false });

type Review = { id:string; name:string; rating:number; text:string; createdAt:number };
type Restaurant = { id:string|number; name:string; category:string; distance:string; rating:number|null; price:string; address:string; open:string; reason:string; top?:boolean; location?:string; photoUrl?:string; attribution?:string };
type Candidate = { name:string; address:string; location:string; type?:string };
type Parsed = { location:string; locationMode:"city"|"nearby"|"explicit"; radius:number; keyword:string; searchKeywords:string[]; exactTerms:string[]; budget:string; budgetMax:number|null; occasion:string; atmosphere:string[]; people:number|null; sort:string; summary:string };

const examples = ["北京三里屯附近的川菜", "我想找一家适合过生日的漂亮店，人均300以内", "附近评分高的螺蛳粉"];
function parseDistance(value:string) { const n=parseFloat(value); return value.includes("公里")?n*1000:n; }
function buildReason(p:any, parsed:Parsed) {
  const bits:string[]=[];
  if (parsed.occasion) bits.push(`适合${parsed.occasion}`);
  if (parsed.atmosphere.length) bits.push(parsed.atmosphere.slice(0,2).join("、"));
  if (parsed.budgetMax) bits.push(`人均≤¥${parsed.budgetMax}`);
  if (p.rating) bits.push(`评分 ${p.rating}`);
  return bits.length ? bits.join(" · ") : "根据你的搜索条件匹配";
}
export default function Home() {
  const [query,setQuery]=useState("");
  const [location,setLocation]=useState("");
  const [locationName,setLocationName]=useState("");
  const [locationDetail,setLocationDetail]=useState("");
  const [currentCoords,setCurrentCoords]=useState("");
  const [currentCity,setCurrentCity]=useState("");
  const [currentCityCenter,setCurrentCityCenter]=useState("");
  const [manualCenter,setManualCenter]=useState("");
  const [manualLocationName,setManualLocationName]=useState("");
  const [candidates,setCandidates]=useState<Candidate[]>([]);
  const [locationLoading,setLocationLoading]=useState(false);
  const [locating,setLocating]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [searched,setSearched]=useState(false);
  const [parsed,setParsed]=useState<Parsed|null>(null);
  const [restaurants,setRestaurants]=useState<Restaurant[]>([]);
  const [mapCenter,setMapCenter]=useState<string|null>(null);
  const [aiUsed,setAiUsed]=useState(false);
  const [aiMessage,setAiMessage]=useState("");
  const [showLocationInput,setShowLocationInput]=useState(false);
  const [manualLocation,setManualLocation]=useState("");
  const [navTarget,setNavTarget]=useState<Restaurant|null>(null);
  const [reviewTarget,setReviewTarget]=useState<Restaurant|null>(null);
  const [reviewName,setReviewName]=useState("");
  const [reviewRating,setReviewRating]=useState(5);
  const [reviewText,setReviewText]=useState("");
  const [reviews,setReviews]=useState<Record<string,Review[]>>({});
  const [reviewSummary,setReviewSummary]=useState<Record<string,string>>({});
  const [reviewLoading,setReviewLoading]=useState<Record<string,boolean>>({});
  const [reviewError,setReviewError]=useState("");

  useEffect(()=>{
    try {
      const raw=localStorage.getItem("what2eat-reviews-v1");
      if(raw) setReviews(JSON.parse(raw));
    } catch {}
  },[]);

  function saveReviews(next:Record<string,Review[]>) {
    setReviews(next);
    try { localStorage.setItem("what2eat-reviews-v1",JSON.stringify(next)); } catch {}
  }

  async function summarizeReviews(r:Restaurant, list:Review[]) {
    if(!list.length) { setReviewSummary(prev=>({...prev,[String(r.id)]:"暂时还没有评价，成为第一个分享体验的人吧。"})); return; }
    setReviewLoading(prev=>({...prev,[String(r.id)]:true}));
    try {
      const resp=await fetch("/api/review-summary",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({restaurantName:r.name,reviews:list.map(x=>({rating:x.rating,text:x.text}))})});
      const data=await resp.json();
      if(!resp.ok) throw new Error(data.error||"评价总结失败");
      setReviewSummary(prev=>({...prev,[String(r.id)]:data.summary||"暂时无法生成评价总结。"}));
    } catch {
      setReviewSummary(prev=>({...prev,[String(r.id)]:"暂时无法生成 AI 总结，下面是大家的真实评价。"}));
    } finally { setReviewLoading(prev=>({...prev,[String(r.id)]:false})); }
  }

  function openReviews(r:Restaurant) {
    setReviewTarget(r); setReviewError(""); setReviewName(""); setReviewRating(5); setReviewText("");
    const list=reviews[String(r.id)]||[];
    if(!reviewSummary[String(r.id)]) summarizeReviews(r,list);
  }

  function submitReview() {
    if(!reviewTarget) return;
    const text=reviewText.trim();
    if(!text) { setReviewError("请先写一句你的体验。"); return; }
    if(text.length>240) { setReviewError("评价请控制在 240 字以内。"); return; }
    const key=String(reviewTarget.id);
    const item:Review={id:`${Date.now()}-${Math.random().toString(36).slice(2)}`,name:reviewName.trim()||"匿名用户",rating:reviewRating,text,createdAt:Date.now()};
    const nextList=[item,...(reviews[key]||[])].slice(0,30);
    const next={...reviews,[key]:nextList};
    saveReviews(next); setReviewText(""); setReviewName(""); setReviewRating(5); setReviewError("");
    summarizeReviews(reviewTarget,nextList);
  }

  async function resolveCity(coords:string, detailName?:string, detailAddress?:string) {
    try {
      const r=await fetch(`/api/reverse-geocode?location=${encodeURIComponent(coords)}`,{cache:"no-store"});
      const d=await r.json();
      const city=String(d.city||"");
      setCurrentCoords(coords); setCurrentCity(city); setLocationName(detailName||d.name||"我的当前位置"); setLocationDetail(detailAddress||d.address||d.formattedAddress||"");
      if (city) {
        const g=await fetch(`/api/geocode?address=${encodeURIComponent(city)}`,{cache:"no-store"});
        const gd=await g.json();
        const first=gd.candidates?.[0];
        if(first) setCurrentCityCenter(first.location);
      }
      return { city, name:detailName||d.name||"我的当前位置", detail:detailAddress||d.address||d.formattedAddress||"" };
    } catch { return {city:"",name:detailName||"我的当前位置",detail:detailAddress||""}; }
  }

  async function getMyLocation(auto=false){
    if(!navigator.geolocation){if(!auto)setError("你的浏览器不支持定位，请手动输入地点。");return;}
    setError(""); setLocating(true);
    navigator.geolocation.getCurrentPosition(async p=>{
      const coords=`${p.coords.longitude},${p.coords.latitude}`;
      await resolveCity(coords);
      setLocation(""); setManualCenter(""); setManualLocationName(""); setCandidates([]);
      setLocating(false);
    },()=>{setLocating(false);if(!auto)setError("无法获取当前位置，请允许浏览器定位权限，或手动选择地点。");},{enableHighAccuracy:true,timeout:10000,maximumAge:300000});
  }

  useEffect(()=>{ getMyLocation(true); },[]);

  async function findPlace(value:string){
    const text=value.trim(); if(!text)return;
    setLocationName(text); setCandidates([]); setLocationLoading(true); setError("");
    try{
      const r=await fetch(`/api/geocode?address=${encodeURIComponent(text)}`,{cache:"no-store"});
      const d=await r.json(); if(!r.ok)throw new Error(d.error||"地点搜索失败");
      setCandidates(d.candidates||[]);
      if(!(d.candidates||[]).length)setError("没有找到这个地点，可以换成城市、商圈、写字楼、地标或更完整的地址。");
    }catch(e){setError(e instanceof Error?e.message:"地点搜索失败");}
    finally{setLocationLoading(false);}
  }

  function choosePlace(c:Candidate){setManualCenter(c.location);setManualLocationName(c.name);setLocation(c.location);setLocationName(c.name);setLocationDetail(c.address);setCandidates([]);setManualLocation("");setShowLocationInput(false);setError("");}

  async function getBrowserLocation(): Promise<{coords:string;city:string;cityCenter:string;name:string;detail:string}> {
    return new Promise((resolve,reject)=>{
      if(!navigator.geolocation)return reject(new Error("你的浏览器不支持定位，请手动选择地点。"));
      navigator.geolocation.getCurrentPosition(async p=>{
        const coords=`${p.coords.longitude},${p.coords.latitude}`;
        const d=await resolveCity(coords);
        let cityCenter = "";
        if (d.city) {
          try { const g=await fetch(`/api/geocode?address=${encodeURIComponent(d.city)}`,{cache:"no-store"}); const gd=await g.json(); cityCenter=gd.candidates?.[0]?.location||""; } catch {}
        }
        resolve({coords,city:d.city,cityCenter,name:d.name,detail:d.detail});
      },()=>reject(new Error("无法获取当前位置，请允许浏览器定位权限，或手动选择地点。")),{enableHighAccuracy:true,timeout:10000,maximumAge:300000});
    });
  }

  function openNavigation(r: Restaurant) {
    if (!r.location) {
      window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.name + " " + r.address)}`, "_blank", "noopener,noreferrer");
      return;
    }
    setNavTarget(r);
  }

  function navigationUrl(kind: "apple" | "google" | "amap" | "baidu", r: Restaurant) {
    const [lng, lat] = (r.location || "").split(",");
    const label = encodeURIComponent(`${r.name} ${r.address}`);
    if (kind === "apple") return `https://maps.apple.com/?daddr=${encodeURIComponent(`${lat},${lng}`)}&q=${label}`;
    if (kind === "google") return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}&destination_place_id=&travelmode=driving`;
    if (kind === "baidu") return `https://api.map.baidu.com/marker?location=${encodeURIComponent(`${lat},${lng}`)}&title=${label}&content=${label}&output=html`;
    return `https://uri.amap.com/navigation?to=${encodeURIComponent(`${lng},${lat}`)}&name=${label}&mode=car&src=what2eat`;
  }

  function chooseNavigation(kind: "apple" | "google" | "amap" | "baidu") {
    if (!navTarget) return;
    window.open(navigationUrl(kind, navTarget), "_blank", "noopener,noreferrer");
    setNavTarget(null);
  }

  async function handleSearch(){
    if(!query.trim()){setError("告诉我你想吃什么，地点也可以直接写进一句话里。");return;}
    setError("");setLoading(true);setSearched(false);setAiMessage("");
    try{
      let coords=currentCoords, city=currentCity, cityCenter=currentCityCenter;
      if(!coords && !city){ const current=await getBrowserLocation(); coords=current.coords;city=current.city;cityCenter=current.cityCenter; }
      const aiR=await fetch("/api/ai-search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query,location:manualLocationName||"",currentCity:city})});
      const ai=await aiR.json(); if(!aiR.ok)throw new Error(ai.error||"搜索解析失败");
      const nextParsed:Parsed={location:ai.location||"",locationMode:ai.locationMode||"city",radius:Number(ai.radius)||1500,keyword:ai.keyword||"餐厅",searchKeywords:Array.isArray(ai.searchKeywords)?ai.searchKeywords:[ai.keyword||"餐厅"],exactTerms:Array.isArray(ai.exactTerms)?ai.exactTerms:[],budget:ai.budget||"any",budgetMax:ai.budgetMax==null?null:Number(ai.budgetMax),occasion:ai.occasion||"",atmosphere:Array.isArray(ai.atmosphere)?ai.atmosphere:[],people:ai.people==null?null:Number(ai.people),sort:ai.sort||"match",summary:ai.summary||"根据你的描述匹配餐厅"};
      let center="", displayLocation=manualLocationName||locationName||city;
      if(nextParsed.locationMode==="explicit" && nextParsed.location){
        const g=await fetch(`/api/geocode?address=${encodeURIComponent(nextParsed.location)}`,{cache:"no-store"});
        const gd=await g.json(); const first=gd.candidates?.[0];
        if(first){center=first.location;displayLocation=first.name;setLocation(first.location);setLocationName(first.name);setLocationDetail(first.address||"");}
      } else if(nextParsed.locationMode==="nearby") {
        center=coords;
        if(!center){const current=await getBrowserLocation();center=current.coords;displayLocation=current.name;}
        displayLocation=locationName||displayLocation||"当前位置";
      } else {
        center=manualCenter||location||cityCenter;
        if(!center && city){const g=await fetch(`/api/geocode?address=${encodeURIComponent(city)}`,{cache:"no-store"});const gd=await g.json();center=gd.candidates?.[0]?.location||"";}
        displayLocation=manualLocationName||city||locationName||"当前城市";
      }
      if(!center)throw new Error("还没有定位到城市。请允许定位，或先点“更换地点”选择城市。");
      const params=new URLSearchParams({keyword:nextParsed.keyword,keywords:nextParsed.searchKeywords.join(","),exactTerms:nextParsed.exactTerms.join(","),occasion:nextParsed.occasion,atmosphere:nextParsed.atmosphere.join(","),radius:String(nextParsed.radius),lng:center.split(",")[0],lat:center.split(",")[1],budgetMax:String(nextParsed.budgetMax||"")});
      const r=await fetch(`/api/search?${params}`,{cache:"no-store"}); const d=await r.json(); if(!r.ok)throw new Error(d.error||"高德搜索失败");
      let list:Restaurant[]=(d.pois||[]).map((p:any)=>({id:p.id,name:p.name,category:p.category||nextParsed.keyword,distance:p.distance==null?"—":p.distance>=1000?`${(p.distance/1000).toFixed(1)} 公里`:`${Math.round(p.distance)} 米`,rating:Number.isFinite(p.rating)?p.rating:null,price:p.price?`¥${Math.round(p.price)}/人`:"价格未知",address:p.address||"地址暂无",open:p.open||"营业时间暂无",reason:buildReason(p,nextParsed),location:p.location,photoUrl:p.photoUrl||""}));
      if(nextParsed.sort==="rating")list.sort((a,b)=>(b.rating??-1)-(a.rating??-1));
      if(nextParsed.sort==="distance")list.sort((a,b)=>parseDistance(a.distance)-parseDistance(b.distance));
      list=list.map((x,i)=>({...x,top:i===0}));
      setRestaurants(list);setParsed({...nextParsed,location:d.location||displayLocation||nextParsed.location});setMapCenter(d.center||center);setAiUsed(Boolean(ai.ai));setAiMessage(ai.ai?"AI 已理解你的需求":(ai.aiMessage||"AI 暂时不可用，已使用基础搜索"));setSearched(true);
    }catch(e){setError(e instanceof Error?e.message:"搜索失败，请稍后重试。");}
    finally{setLoading(false);}
  }

  return <main>
    <section className="hero-shell">
      <nav className="nav"><div className="brand-mark"><span className="brand-word">What<span>2</span>Eat</span><small>FOOD, DECIDED.</small></div><div className="language">中文</div></nav>
      <div className="hero">
        <div className="eyebrow"><span/> AI 美食发现</div>
        <div className="hero-kicker">今天吃什么？</div>
        <h1>不想纠结吃什么？<br/><em>交给 What2Eat。</em></h1>
        <p>不用想关键词，直接告诉我你的需求。地点、场景、菜系、预算、人数，都可以一句话说。</p>
        <div className="search-panel">
          <div className="smart-search"><Search size={21}/><input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleSearch()} placeholder="例如：北京三里屯附近的川菜"/><button onClick={handleSearch} disabled={loading}>{loading?"寻找中…":"找吃的"}<ArrowUpRight size={17}/></button></div>
          <div className="search-hint">随便说说你的需求：地名 · 场景 · 菜系 · 人均 · 人数</div>
          <div className="place-bar">
            <button className="place-current" onClick={()=>getMyLocation(false)} disabled={locating}><LocateFixed size={16}/><span>{locating?"正在定位…":locationName?locationName:(currentCity?currentCity:"使用我的位置")}</span></button>
            {locationDetail&&<small>{locationDetail}</small>}
            <button className="place-change" onClick={()=>setShowLocationInput(v=>!v)}>{showLocationInput?"收起":"更换地点"}</button>
            {showLocationInput&&<div className="location-picker"><div className="picker-input"><MapPin size={15}/><input autoFocus value={manualLocation} onChange={e=>setManualLocation(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();findPlace(manualLocation)}}} placeholder="输入城市、商圈、写字楼、地标…"/><button onClick={()=>findPlace(manualLocation)} disabled={locationLoading}>{locationLoading?"查找中…":"查找"}</button></div>{candidates.length>0&&<div className="location-candidates">{candidates.map((c,i)=><button key={`${c.location}-${i}`} onClick={()=>choosePlace(c)}><MapPin size={15}/><span><strong>{c.name}</strong><small>{c.address}</small></span></button>)}</div>}</div>}
          </div>
          {error&&<div className="error-state">{error}</div>}
          {aiMessage&&searched&&<div className={`ai-status ${aiUsed?"ok":"warn"}`}>{aiUsed?"✦":"⚠"} {aiMessage}</div>}
          <div className="examples"><span>试试</span>{examples.map(x=><button key={x} onClick={()=>{setQuery(x);setError("")}}>{x}</button>)}</div>
        </div>
      </div>
    </section>
    <section className="feature-strip"><div><Sparkles/><strong>一句话就够</strong><span>地名、场景、口味、预算都可以直接说。</span></div><div><Navigation/><strong>想去哪里都行</strong><span>当前城市只是默认值，明确写地点就自动切换。</span></div><div><Star/><strong>真实餐厅</strong><span>基于高德真实 POI，不用模拟数据。</span></div></section>
    {searched&&parsed&&<section className="results"><div className="results-head"><div><div className="eyebrow dark"><span/>{aiUsed?"AI + 高德真实结果":"高德真实结果"}</div><h2>{parsed.location} <em>{parsed.locationMode==="nearby"?"附近":""}</em></h2><p>{parsed.summary} · {parsed.radius>=1000?`${parsed.radius/1000} 公里`:parsed.radius+" 米"}{parsed.occasion?` · ${parsed.occasion}`:""}{parsed.budgetMax?` · 人均 ¥${parsed.budgetMax} 以内`:""}</p></div></div><div className="result-grid"><div className="map-card"><AMapView center={mapCenter} pois={restaurants.filter(r=>r.location).map(r=>({id:r.id,name:r.name,location:r.location!}))} radius={parsed.radius}/><div className="map-legend"><MapPin size={13}/> 搜索范围</div></div><div className="restaurant-list">{restaurants.length?restaurants.map((r,i)=><article className={`restaurant-card ${r.top?"top":""}`} key={r.id}><div className="rank">{i+1}</div><div><div className="restaurant-title"><div><div className="category">{r.category}</div><h3>{r.name}</h3></div>{r.top&&<span className="best">最匹配</span>}</div><div className="meta">{r.rating&&<span><Star size={13}/> {r.rating}</span>}<span><Navigation size={13}/> {r.distance}</span><span><Banknote size={13}/> {r.price}</span></div><div className="address"><MapPin size={13}/> {r.address}</div><div className="reason"><Sparkles size={13}/> {r.reason}</div><div className="open"><Clock size={12}/> {r.open}</div><div className="review-preview"><div className="review-preview-head"><span><MessageCircle size={13}/> 大家怎么说</span><strong>{(reviews[String(r.id)]||[]).length} 条评价</strong></div>{reviewLoading[String(r.id)]?<p>豆包正在整理大家的评价…</p>:<p>{reviewSummary[String(r.id)]||((reviews[String(r.id)]||[]).length?reviewSummary[String(r.id)]:"还没有评价，欢迎留下你的体验。")}</p>}<button onClick={()=>openReviews(r)} className="review-link">查看评价 · 留下你的评价 <ArrowUpRight size={13}/></button></div><div className="card-actions"><button onClick={()=>openNavigation(r)} className="navigate-btn"><Navigation size={14}/> 去这里</button><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.name + " " + r.address)}`} target="_blank" rel="noreferrer" className="detail-btn"><ExternalLink size={13}/> 查看地图</a></div></div></article>):<div className="empty-results">没有找到明确匹配“{parsed.keyword}”的餐厅。我们不会用不相关的餐厅凑数；可以扩大搜索范围、换个地点，或换一个更完整的关键词。</div>}</div></div></section>}
    {reviewTarget&&<div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="餐厅评价"><div className="review-modal"><button className="modal-close" onClick={()=>setReviewTarget(null)} aria-label="关闭"><X size={18}/></button><div className="modal-icon"><MessageCircle size={20}/></div><h3>大家怎么说</h3><p>{reviewTarget.name}</p><div className="ai-review-box"><div className="review-section-title"><Sparkles size={15}/> AI 评价总结</div><p>{reviewLoading[String(reviewTarget.id)]?"豆包正在整理大家的评价…":reviewSummary[String(reviewTarget.id)]||"暂时还没有评价。"}</p></div><div className="review-list">{(reviews[String(reviewTarget.id)]||[]).length?reviews[String(reviewTarget.id)].slice(0,8).map(v=><div className="review-item" key={v.id}><div className="review-item-top"><strong>{v.name}</strong><span>{"★".repeat(v.rating)}{"☆".repeat(5-v.rating)}</span></div><p>{v.text}</p></div>):<div className="review-empty">还没有评价，来留下第一条吧。</div>}</div><div className="write-review"><div className="review-section-title"><MessageCircle size={15}/> 留下你的评价</div><div className="rating-picker" aria-label="评分">{[1,2,3,4,5].map(n=><button key={n} className={n<=reviewRating?"active":""} onClick={()=>setReviewRating(n)} aria-label={`${n} 星`}>★</button>)}</div><input value={reviewName} onChange={e=>setReviewName(e.target.value)} placeholder="你的昵称（可选）" maxLength={30}/><textarea value={reviewText} onChange={e=>setReviewText(e.target.value)} placeholder="说说你的真实体验、推荐的菜，或者值得注意的地方…" maxLength={240}/>{reviewError&&<div className="review-error">{reviewError}</div>}<button className="submit-review" onClick={submitReview}><Send size={14}/> 发布评价</button><small>评价保存在当前浏览器中；接入真实评论数据库后可扩展为所有用户共享。</small></div></div></div>}
    {navTarget&&<div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="选择地图"><div className="nav-modal"><button className="modal-close" onClick={()=>setNavTarget(null)} aria-label="关闭"><X size={18}/></button><div className="modal-icon"><Navigation size={20}/></div><h3>选择你的地图</h3><p>{navTarget.name}</p><div className="nav-options"><button onClick={()=>chooseNavigation("apple")}><Apple size={19}/><span><strong>Apple 地图</strong><small>iPhone / iPad</small></span></button><button onClick={()=>chooseNavigation("google")}><span className="map-letter">G</span><span><strong>Google Maps</strong><small>手机或网页</small></span></button><button onClick={()=>chooseNavigation("amap")}><span className="map-letter">高</span><span><strong>高德地图</strong><small>手机或网页</small></span></button><button onClick={()=>chooseNavigation("baidu")}><span className="map-letter">度</span><span><strong>百度地图</strong><small>手机或网页</small></span></button></div><div className="nav-modal-note"><Smartphone size={14}/> 选择后会打开对应地图；What2Eat 不会强制你使用某一种地图。</div></div></div>}
  </main>;
}
