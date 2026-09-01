import { NextRequest, NextResponse } from "next/server";
export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
  const body=await req.json().catch(()=>({}));
  if(!process.env.MANUS_API_KEY) return NextResponse.json({ok:false,fallback:true,message:"Manus 尚未配置，已使用 What2Eat 快速模式。",query:body.query||""});
  return NextResponse.json({ok:false,fallback:true,message:"Manus Agent 接口已预留；当前第一阶段默认不调用 Manus，以保证搜索速度。",query:body.query||""});
}
