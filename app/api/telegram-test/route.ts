import { NextResponse } from "next/server";
import { sendMonitorAlert } from "@/lib/monitor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await sendMonitorAlert("test");
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("Telegram chart/report test failed", error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Telegram test failed" },
      { status: 502 },
    );
  }
}
