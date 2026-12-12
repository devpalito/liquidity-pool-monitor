import { handleSchedule } from "@vercel/schedules";
import { sendMonitorAlert } from "../lib/monitor";

export const POST = handleSchedule(async (metadata) => {
  const result = await sendMonitorAlert("scheduled");
  console.log("Liquidity pool scheduled alert sent", {
    schedule: metadata.name,
    scheduledAt: metadata.scheduledAt,
    ...result,
  });
});