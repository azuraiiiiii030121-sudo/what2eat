"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight, LocateFixed, MapPin, Search, Sparkles, Star, Clock, Banknote, Navigation } from "lucide-react";

const AMapView = dynamic(() => import("../components/AMap"), { ssr: false });

type Restaurant = { id:string|number; name:string; category:string; distance:string; rating:number|null; price:string; address:string; open:string; reason:string; top?:boolean; location?:string };
type Candidate = { name:string; address:string; location:string; type?:string };
type Parsed = { location:string; radius:number; keyword:string; searchKeywords:string[]; exactTerms:string[]; budget:string; budgetMax:number|null; occasion:string; atmosphere:string[]; people:number|null; sort:string; summary:string };

const examples = ["北京三里屯附近的川菜", "我想找一家适合过生日的漂亮店，人均300以内", "附近评分高的螺蛳粉"];

function parseDistance(value:string) { const n=parseFloat(value); return value.includes("公里")?n*1000:n; }
function buildReason(p:any, parsed:Parsed) {
  const bits:string[]=[];
  if (parsed.occasion) bits.push(`适合${parsed.occasion}`);
  if (parsed.budget === "low") bits.push("偏实惠");
  if (p.rating) bits.push(`高德评分 ${p.rating}`);
  return bits.length ? bits.join(" · ") : "根据你的搜索条件匹配";
}

export default function Home() {
  const [query,setQuery]=useState("");
  const [location,setLocation]=useState("");
  const [locationName,setLocationName]=useState("");
  const [locationDetail,setLocationDetail]=useState("");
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
  const [showLocationInput,setShowLocationInput]=useState(false);
  const [manualLocation,setManualLocation]=useState("");

  async function getMyLocation(){
    setError("");
    if(!navigator.geolocation){setError("你的浏览器不支持定位，请手动输入地点。");return;}
    setLocating(true);
    navigator.geolocation.getCurrentPosition(async p=>{
      const coords=`${p.coords.longitude},${p.coords.latitude}`;
      setLocation(coords); setCandidates([]);
      try{
        const r=await fetch(`/api/reverse-geocode?location=${encodeURIComponent(coords)}`,{cache:"no-store"});
        const d=await r.json();
        setLocationName(d.name||"我的当前位置");
        setLocationDetail(d.address||d.formattedAddress||"");
      }catch{setLocationName("我的当前位置");setLocationDetail("");}
      finally{setLocating(false);}
    },()=>{setLocating(false);setError("无法获取当前位置，请允许浏览器定位权限，或手动选择地点。")},{enableHighAccuracy:true,timeout:10000,maximumAge:300000});
  }

  async function findPlace(value:string){
    const text=value.trim(); if(!text)return;
    setLocationName(text); setCandidates([]); setLocationLoading(true); setError("");
    try{
      const r=await fetch(`/api/geocode?address=${encodeURIComponent(text)}`,{cache:"no-store"});
      const d=await r.json(); if(!r.ok)throw new Error(d.error||"地点搜索失败");
      setCandidates(d.candidates||[]);
      if(!(d.candidates||[]).length)setError("没有找到这个地点，可以换成城市、商圈、写字楼、地标或更完整的地址。 ");
    }catch(e){setError(e instanceof Error?e.message:"地点搜索失败");}
    finally{setLocationLoading(false);}
  }

  function choosePlace(c:Candidate){setLocation(c.location);setLocationName(c.name);setLocationDetail(c.address);setCandidates([]);setManualLocation("");setShowLocationInput(false);setError("");}

  function getBrowserLocation(): Promise<{coords:string;name:string;detail:string}> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("你的浏览器不支持定位，请手动选择地点。"));
      navigator.geolocation.getCurrentPosition(async p => {
        const coords = `${p.coords.longitude},${p.coords.latitude}`;
        try {
          const r = await fetch(`/api/reverse-geocode?location=${encodeURIComponent(coords)}`, {cache:"no-store"});
          const d = await r.json();
          resolve({coords, name:d.name||"我的当前位置", detail:d.address||d.formattedAddress||""});
        } catch { resolve({coords,name:"我的当前位置",detail:""}); }
      }, () => reject(new Error("无法获取当前位置，请允许浏览器定位权限，或手动选择地点。")), {enableHighAccuracy:true, timeout:10000, maximumAge:300000});
    });
  }

  async function handleSearch(){
    if(!query.trim()){setError("告诉我你想吃什么，地点也可以直接写进一句话里。");return;}
    setError("");setLoading(true);setSearched(false);
    try{
      const aiR=await fetch("/api/ai-search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query,location})});
      const ai=await aiR.json(); if(!aiR.ok)throw new Error(ai.error||"搜索解析失败");
      const nextParsed:Parsed={
        location:ai.location||"",radius:Number(ai.radius)||1500,keyword:ai.keyword||"餐厅",searchKeywords:Array.isArray(ai.searchKeywords)?ai.searchKeywords:[ai.keyword||"餐厅"],
        exactTerms:Array.isArray(ai.exactTerms)?ai.exactTerms:[],budget:ai.budget||"any",budgetMax:ai.budgetMax==null?null:Number(ai.budgetMax),occasion:ai.occasion||"",atmosphere:Array.isArray(ai.atmosphere)?ai.atmosphere:[],people:ai.people==null?null:Number(ai.people),sort:ai.sort||"match",summary:ai.summary||"根据你的描述匹配附近餐厅"
      };
      let center=location; let displayLocation=locationName;
      if(!center && nextParsed.location){
        const g=await fetch(`/api/geocode?address=${encodeURIComponent(nextParsed.location)}`,{cache:"no-store"});
        const gd=await g.json(); const first=gd.candidates?.[0];
        if(first){center=first.location;displayLocation=first.name;setLocation(first.location);setLocationName(first.name);setLocationDetail(first.address||"");}
      }
      // “附近/我附近” without a manually selected place uses the browser's current location.
      if(!center && !nextParsed.location){
        const current=await getBrowserLocation(); center=current.coords; displayLocation=current.name; setLocation(center); setLocationName(current.name); setLocationDetail(current.detail);
      }
      if(!center) throw new Error("没有识别到搜索地点。请把城市、商圈或地标直接写进一句话，例如：北京三里屯附近的川菜。");
      const params=new URLSearchParams({keyword:nextParsed.keyword,keywords:nextParsed.searchKeywords.join(","),exactTerms:nextParsed.exactTerms.join(","),occasion:nextParsed.occasion,atmosphere:nextParsed.atmosphere.join(","),radius:String(nextParsed.radius),lng:center.split(",")[0],lat:center.split(",")[1]});
      const r=await fetch(`/api/search?${params}`,{cache:"no-store"}); const d=await r.json(); if(!r.ok)throw new Error(d.error||"高德搜索失败");
      let list:Restaurant[]=(d.pois||[]).map((p:any)=>({id:p.id,name:p.name,category:p.category||nextParsed.keyword,distance:p.distance==null?"—":p.distance>=1000?`${(p.distance/1000).toFixed(1)} 公里`:`${Math.round(p.distance)} 米`,rating:Number.isFinite(p.rating)?p.rating:null,price:p.price?`¥${Math.round(p.price)}/人`:"价格未知",address:p.address||"地址暂无",open:p.open||"营业时间暂无",reason:buildReason(p,nextParsed),location:p.location}));
      if(nextParsed.sort==="rating")list.sort((a,b)=>(b.rating??-1)-(a.rating??-1));
      if(nextParsed.sort==="distance")list.sort((a,b)=>parseDistance(a.distance)-parseDistance(b.distance));
      setRestaurants(list.map((x,i)=>({...x,top:i===0})));setParsed({...nextParsed,location:d.location||displayLocation||nextParsed.location});setMapCenter(d.center||center);setAiUsed(Boolean(ai.ai));setSearched(true);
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
        <p>告诉我你想吃什么、在哪里吃，甚至只说一句话。我们帮你找到真实的附近餐厅。</p>
        <div className="search-panel">
          <div className="smart-search"><Search size={21}/><input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleSearch()} placeholder="例如：北京三里屯附近的川菜"/><button onClick={handleSearch} disabled={loading}>{loading?"寻找中…":"找吃的"}<ArrowUpRight size={17}/></button></div>
          <div className="place-bar">
            <button className="place-current" onClick={getMyLocation} disabled={locating}><LocateFixed size={16}/><span>{locating?"正在定位…":locationName?locationName:"使用我的位置"}</span></button>
            {locationDetail&&<small>{locationDetail}</small>}
            <button className="place-change" onClick={()=>setShowLocationInput(v=>!v)}>{showLocationInput?"收起":"更换地点"}</button>
            {showLocationInput&&<div className="location-picker">
              <div className="picker-input"><MapPin size={15}/><input autoFocus value={manualLocation} onChange={e=>setManualLocation(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();findPlace(manualLocation)}}} placeholder="输入城市、商圈、写字楼、地标…"/><button onClick={()=>findPlace(manualLocation)} disabled={locationLoading}>{locationLoading?"查找中…":"查找"}</button></div>
              {candidates.length>0&&<div className="location-candidates">{candidates.map((c,i)=><button key={`${c.location}-${i}`} onClick={()=>choosePlace(c)}><MapPin size={15}/><span><strong>{c.name}</strong><small>{c.address}</small></span></button>)}</div>}
            </div>}
          </div>
          {error&&<div className="error-state">{error}</div>}
          <div className="examples"><span>试试</span>{examples.map(x=><button key={x} onClick={()=>{setQuery(x);setError("")}}>{x}</button>)}</div>
        </div>
      </div>
    </section>
    <section className="feature-strip"><div><Sparkles/><strong>一句话就够</strong><span>城市、商圈、地标、口味都可以直接说。</span></div><div><Navigation/><strong>想去哪里都行</strong><span>当前位置只是默认值，随时切换到别的地方。</span></div><div><Star/><strong>真实餐厅</strong><span>基于高德实时 POI，不用看模拟数据。</span></div></section>
    {searched&&parsed&&<section className="results"><div className="results-head"><div><div className="eyebrow dark"><span/>{aiUsed?"AI + 高德真实结果":"高德真实结果"}</div><h2>{parsed.location} <em>附近</em></h2><p>{parsed.summary} · {parsed.radius>=1000?`${parsed.radius/1000} 公里`:parsed.radius+" 米"}{parsed.occasion?` · ${parsed.occasion}`:""}{parsed.budgetMax?` · 人均 ¥${parsed.budgetMax} 以内`:""}</p></div></div><div className="result-grid"><div className="map-card"><AMapView center={mapCenter} pois={restaurants.filter(r=>r.location).map(r=>({id:r.id,name:r.name,location:r.location!}))} radius={parsed.radius}/><div className="map-legend"><MapPin size={13}/> 搜索范围</div></div><div className="restaurant-list">{restaurants.length?restaurants.map((r,i)=><article className={`restaurant-card ${r.top?"top":""}`} key={r.id}><div className="rank">{i+1}</div><div><div className="restaurant-title"><div><div className="category">{r.category}</div><h3>{r.name}</h3></div>{r.top&&<span className="best">最匹配</span>}</div><div className="meta">{r.rating&&<span><Star size={13}/> {r.rating}</span>}<span><Navigation size={13}/> {r.distance}</span><span><Banknote size={13}/> {r.price}</span></div><div className="address"><MapPin size={13}/> {r.address}</div><div className="reason"><Sparkles size={13}/> {r.reason}</div><div className="open"><Clock size={12}/> {r.open}</div></div></article>):<div className="empty-results">没有找到明确匹配“{parsed.keyword}”的餐厅。我们不会用不相关的餐厅凑数；可以扩大搜索范围、换个地点，或换一个更完整的关键词。</div>}</div></div></section>}
  </main>;
}
