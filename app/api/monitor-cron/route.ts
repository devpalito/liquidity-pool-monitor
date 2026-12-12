import { NextResponse } from "next/server";
import { sendMonitorAlert } from "@/lib/monitor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await sendMonitorAlert("scheduled");
    console.log("Liquidity pool scheduled alert sent", result);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("Liquidity pool scheduled alert failed", error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Monitor failed" },
      { status: 502 },
    );
  }
}