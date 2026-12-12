import { NextResponse } from "next/server";
import { sendMonitorAlert } from "@/lib/monitor";

export async function GET(request: Request) {
  const expected = process.env.MONITOR_TEST_KEY;
  const supplied = new URL(request.url).searchParams.get("key");
  if (!expected || !supplied || supplied !== expected) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await sendMonitorAlert("test");
    return NextResponse.json({ ok: true, telegram: "delivered", ...result });
  } catch (error) {
    console.error("Telegram test failed", error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Test failed" },
      { status: 502 },
    );
  }
}