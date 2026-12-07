import { garageLocalTime } from "@/lib/appointment-times";
import { notifyMechanics } from "@/lib/planning-notifications";

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (!secret || authorization !== "Bearer " + secret) {
    return Response.json({ error: "Accès refusé." }, { status: 401 });
  }
  const now = garageLocalTime();
  if (now.slice(11) < "07:00") return Response.json({ sent: 0, failed: 0 });
  const result = await notifyMechanics(now.slice(0, 10));
  return Response.json(result, { status: result.failed ? 502 : 200, headers: { "Cache-Control": "no-store" } });
}
