import { NextResponse } from "next/server";
export const dynamic="force-dynamic";
export async function GET(){return NextResponse.json({ok:true,amap:!!process.env.AMAP_WEB_SERVICE_KEY,doubao:!!process.env.VOLCENGINE_API_KEY,manus:!!process.env.MANUS_API_KEY});}
