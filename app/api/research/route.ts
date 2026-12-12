import { NextResponse } from "next/server";
import { buildResearch } from "@/lib/research";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET() {
  try {
    const research = await buildResearch();
    return NextResponse.json({ok:true,...research},{headers:{"Cache-Control":"s-maxage=300, stale-while-revalidate=600"}});
  } catch(error) {
    console.error("Research build failed",error);
    return NextResponse.json({ok:false,error:"Research provider unavailable. No positions or ranges were generated."},{status:502});
  }
}
