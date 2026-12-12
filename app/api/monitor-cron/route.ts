import { NextResponse } from "next/server";
import { sendMonitorAlert } from "@/lib/monitor";
import { sendResearchTelegram } from "@/lib/research-alert";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await sendMonitorAlert("scheduled");
    const research = await sendResearchTelegram();
    console.log("Liquidity pool scheduled alert sent", result);
    console.log("Candlestick research report delivered", research);
    return NextResponse.json({ ok: true, ...result, research });
  } catch (error) {
    console.error("Liquidity pool scheduled alert failed", error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Monitor failed" },
      { status: 502 },
    );
  }
}