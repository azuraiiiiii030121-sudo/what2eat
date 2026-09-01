import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
export const dynamic="force-dynamic";
const COOKIE="what2eat-profile-v1";
type Profile={saved:string[];want:string[];tasted:string[];tastes:Record<string,number>};
const empty:Profile={saved:[],want:[],tasted:[],tastes:{}};
function normalize(v:any):Profile{return{saved:Array.isArray(v?.saved)?v.saved.slice(0,200):[],want:Array.isArray(v?.want)?v.want.slice(0,200):[],tasted:Array.isArray(v?.tasted)?v.tasted.slice(0,500):[],tastes:v?.tastes&&typeof v.tastes==="object"?v.tastes:{}}}
export async function GET(){const c=await cookies();const raw=c.get(COOKIE)?.value;if(!raw)return NextResponse.json(empty);try{return NextResponse.json(normalize(JSON.parse(decodeURIComponent(raw))))}catch{return NextResponse.json(empty)}}
export async function POST(req:NextRequest){const body=normalize(await req.json().catch(()=>({})));const res=NextResponse.json(body);res.cookies.set(COOKIE,encodeURIComponent(JSON.stringify(body)),{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",maxAge:60*60*24*365});return res}
