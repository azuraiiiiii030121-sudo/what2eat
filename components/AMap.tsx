"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    AMap: any;
    _AMapSecurityConfig?: { securityJsCode?: string };
  }
}

type MapPOI = {
  id: string | number;
  name: string;
  location: string;
};

type AMapProps = {
  center: string | null;
  pois: MapPOI[];
  radius: number;
};

function loadAMap() {
  return new Promise<any>((resolve, reject) => {
    if (window.AMap) return resolve(window.AMap);

    const existing = document.getElementById("amap-js-sdk");
    if (existing) {
      existing.addEventListener("load", () => resolve(window.AMap), { once: true });
      existing.addEventListener("error", () => reject(new Error("AMap JS API failed to load")), { once: true });
      return;
    }

    const key = process.env.NEXT_PUBLIC_AMAP_JS_KEY;
    const securityJsCode = process.env.NEXT_PUBLIC_AMAP_SECURITY_CODE;
    if (!key) {
      reject(new Error("Missing NEXT_PUBLIC_AMAP_JS_KEY in .env.local"));
      return;
    }

    // Development-friendly loading. For production, AMap recommends keeping
    // the JS security code on the server and forwarding it through a proxy.
    if (securityJsCode) {
      window._AMapSecurityConfig = { securityJsCode };
    }

    const script = document.createElement("script");
    script.id = "amap-js-sdk";
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(key)}`;
    script.async = true;
    script.onload = () => resolve(window.AMap);
    script.onerror = () => reject(new Error("AMap JS API failed to load"));
    document.head.appendChild(script);
  });
}

export default function AMapView({ center, pois, radius }: AMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const circleRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current || !center) return;

    let cancelled = false;

    loadAMap()
      .then((AMap) => {
        if (cancelled || !containerRef.current) return;

        const [lng, lat] = center.split(",").map(Number);
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;

        if (!mapRef.current) {
          mapRef.current = new AMap.Map(containerRef.current, {
            zoom: 15,
            center: [lng, lat],
            resizeEnable: true,
          });
        } else {
          mapRef.current.setCenter([lng, lat]);
        }

        markersRef.current.forEach((marker) => marker.setMap(null));
        markersRef.current = [];
        if (circleRef.current) circleRef.current.setMap(null);

        const centerMarker = new AMap.Marker({
          position: [lng, lat],
          title: "搜索位置",
        });
        centerMarker.setMap(mapRef.current);
        markersRef.current.push(centerMarker);

        circleRef.current = new AMap.Circle({
          center: [lng, lat],
          radius,
          strokeOpacity: 0.5,
          strokeWeight: 2,
          fillOpacity: 0.08,
        });
        circleRef.current.setMap(mapRef.current);

        pois.forEach((poi) => {
          const [poiLng, poiLat] = poi.location.split(",").map(Number);
          if (!Number.isFinite(poiLng) || !Number.isFinite(poiLat)) return;

          const marker = new AMap.Marker({
            position: [poiLng, poiLat],
            title: poi.name,
          });
          marker.setMap(mapRef.current);
          marker.on("click", () => {
            const info = new AMap.InfoWindow({
              content: `<div style="padding:8px 10px;font-weight:600">${escapeHtml(poi.name)}</div>`,
              offset: new AMap.Pixel(0, -30),
            });
            info.open(mapRef.current, [poiLng, poiLat]);
          });
          markersRef.current.push(marker);
        });

        if (pois.length) {
          mapRef.current.setFitView([...markersRef.current]);
        }
      })
      .catch((error) => console.error(error));

    return () => {
      cancelled = true;
    };
  }, [center, pois, radius]);

  return <div ref={containerRef} className="amap-container" aria-label="高德地图" />;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  }[char] || char));
}
